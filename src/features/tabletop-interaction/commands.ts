import "server-only";
import {enterHazards} from "@/features/tabletop-environment/danger";
import {occupants,present} from "@/features/tabletop-environment/hazard-policy";
import {detectHazards} from "@/features/tabletop-environment/handling";
import {discover,detect} from "@/features/tabletop-environment/detection";
import {observe} from "@/features/tabletop-environment/memory";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {ensure,authorize,notify,roster,one,type Context,type Tx} from "@/features/tabletop-session/authority";
import {issueCalledCheckInTransaction} from "@/features/tabletop-operations/called-check-service";
import {handOverMoneyInTransaction} from "@/features/tabletop-operations/shop-commerce-service";
import {inWords} from "@/features/tabletop-session/refusal";
import { ownerOf, room, loadPin } from "@/features/tabletop-map/records";
import {changeBoard,playable,selected} from "@/features/tabletop-map/binding";
import {same,type Spot} from "@/features/tabletop-map/model";
import {guardRuling,held,onHold} from "@/features/tabletop-multiplayer/holds";
import {access,configureAccess,interactions,logEvent,save} from "./records";
import {beside,defaultEntrance,reaches,verbs} from "./access";
import {asksFirst,cells,covers,handling,includes,type Scene,type Target,type Audience,type Intent,type Command} from "./model";
import {coinage,inCoins,manage,trade,noVisitors} from "./market";
import {keep,reply,talk,validatePerson} from "./people";
import {catalog,deposit,pack,take} from "./inventory";

export function findTarget(data:Scene,a:{id:string;version:number}){
  const t=data.targets.find(t=>t.id===a.id);
  ensure(t&&t.version===a.version);
  return t;
}
function empty(t:Target,positions:Record<string,Spot>){
  return !Object.values(positions).some(p=>p.map===t.where?.map&&covers(t,p));
}
async function configure(tx:Tx,c:Context,data:Scene,a:Extract<Command,{op:"configure"}>){
  const {prior,readers,...values}=a;
  const old=prior&&findTarget(data,prior);
  ensure(!old||old.type===a.type,"Keep the original object type.");
  ensure(old||data.targets.length<300,"This Scene is full.");
  const board=await room(tx,c);
  ensure(!!board===!!a.where,"Choose a position on the current map.");
  const party=await roster(tx,c,c.scene);
  const audience=readers.map(id=>{
    const p=party.find(m=>!m.npc&&m.id===id);ensure(p);return {id,owner:p.owner};
  });
  const t:Target={...values,id:old?.id??randomUUID(),version:(old?.version??0)+1,readers:audience,inspected:[],learned:[],lots:old?.lots??[]};
  if(t.visibility==="selected")ensure(audience.length,"Choose at least one Character.");
  if(t.visibility==="private"||t.visibility==="public")t.readers=[];
  ensure(!t.locked||!t.open,"Close before locking.");
  ensure(!t.key||(await catalog(tx,c)).some(i=>i.id===t.key),"Choose a Campaign key.");
  ensure(!t.discoverAt||t.visibility==="discoverable"&&data.targets.some(p=>p.id===t.discoverAt&&p.id!==t.id&&
    p.where?.map===t.where?.map&&["search","furniture","chest","container"].includes(p.type)),"Choose a searchable object on this map.");
  ensure(!!t.edge===(t.type==="entrance")&&(!t.edge||!data.targets.some(other=>other.id!==t.id&&other.where?.map===t.where?.map&&other.edge===t.edge)),
    "Choose an unused Atlas entrance.");
  let field:Awaited<ReturnType<typeof selected>>|undefined;
  if(a.where&&board){
    field=await selected(tx,c,a.where);
    const {area,pin,source}=field;
    const footprint=cells(t);
    ensure(footprint.every(p=>area.inside(p)),"Keep the object on the map.");
    if(t.type==="entrance"){
      ensure(t.width===1&&t.height===1&&pin.data.edges.some(e=>e.id===t.edge&&same(e.from,a.where!)),"Choose the actual entrance.");
    }else if(t.type==="door"){
      ensure(!data.targets.some(d=>d.id!==t.id&&d.type==="door"&&d.where?.map===t.where?.map&&footprint.some(p=>covers(d,p))),
        "Doors cannot overlap.");
      ensure(!old||same(old.where!,a.where)&&old.where!.map===a.where.map&&old.width===t.width&&old.height===t.height,
        "Remove the previous door before moving it.");
      const open=new Map(footprint.map(p=>[p.y*area.width+p.x,true]));
      const {terrain}=await import("@/features/tabletop-map/terrain");
      const test=terrain(source,pin.data,open);
      ensure(footprint.every(p=>test.cell(p).clear),"Choose a doorway or clear ground. A wall cannot be opened.");
      ensure(t.open||empty(t,board.data.locations),"A Character occupies this door.");
    }else ensure(footprint.every(p=>!area.cell(p).barrier),"Choose a location without a wall.");
  }else ensure(t.type==="person","Open a map before placing this object.");
  await validatePerson(tx,c,t,data,old,field);
  if(old){
    if(data.secrets?.some(s=>s.target===old.id)){
      ensure(t.visibility==="discoverable"&&!t.discoverAt&&t.where?.map===old.where?.map,"Unlink the discovery before changing its visibility or map.");
      t.readers=old.readers;
    }
    if(old.merchant){await noVisitors(tx,c,old);t.merchant=old.merchant;}
    data.targets[data.targets.indexOf(old)]=t;
  }else data.targets.push(t);
  await logEvent(tx,c,old?"Updated "+t.name:"Introduced "+t.name,t.visibility);
  return t;
}
async function current(tx:Tx,c:Context,step:number,pin:number,data:Scene){
  ensure(c.player);
  const actor={id:c.player,owner:c.user};
  const board=await room(tx,c);
  const pos=board?.data.locations[c.player];
  ensure(!board?step===0&&pin===0:pos&&pos.owner===c.user&&pos.step===step,"Position changed. Choose again.");
  const field=pos?await selected(tx,c,{map:pos.map,pin},data):undefined;
  return {actor,board,pos,field};
}
function grant(list:Audience[],p:Audience){if(!includes(list,p))list.push(p);}
async function resolveTarget(tx:Tx,c:Context,data:Scene,a:Intent){
  const state=await current(tx,c,a.step,a.pin,data);
  const pin=state.field?.pin;
  const edge=pin?.data.edges.find(e=>e.id===a.id);
  if(pin&&edge&&a.action==="Enter"&&pin.revision===a.version&&!data.targets.some(t=>t.where?.map===pin.data.map&&t.edge===edge.id))
    return {...state,t:defaultEntrance(pin,edge)};
  return {...state,t:findTarget(data,a)};
}
/** Does one thing with an object that is close enough, and says what to write down. Talking, trading and leaving have their own ways. */
export async function carryOut(tx:Tx,c:Context,data:Scene,t:Target,actor:Audience,a:Pick<Intent,"action"|"cargo"|"lot"|"amount"|"inventory">,clear:()=>boolean){
  const learn=()=>{grant(t.inspected,actor);grant(t.learned,actor);};
  switch(a.action){
    case "Examine":grant(t.inspected,actor);return;
    case "Read":learn();return;
    case "Use":learn();break;
    case "Search":
      learn();
      for(const hidden of data.targets)if(hidden.visibility==="discoverable"&&hidden.discoverAt===t.id&&!includes(hidden.readers,actor)){
        grant(hidden.readers,actor);await logEvent(tx,c,"Discovery",hidden.name);
      }
      break;
    case "Close":case "Deactivate":
      ensure(t.type!=="door"||clear(),"A Character occupies this door.");
      t.open=false;t.version++;break;
    case "Open":case "Activate":t.open=true;t.version++;break;
    case "Lock":case "Unlock":t.locked=a.action==="Lock";t.version++;break;
    case "Place":{
      ensure(a.cargo);
      const placed=await deposit(tx,c,t,a.cargo);t.version++;
      return {caption:"Placed items",body:placed+" · "+t.name};
    }
    case "Take":{
      const taken=await take(tx,c,t,a);t.version++;
      if(!t.lots.length&&t.type==="ground"&&!t.deposit)data.targets=data.targets.filter(other=>other!==t);
      return {caption:"Picked up items",body:taken+" · "+t.name};
    }
    default:ensure(false);
  }
  return {caption:t.name,body:a.action};
}
async function perform(tx:Tx,c:Context,data:Scene,a:Intent,approve:boolean){
  const {actor,pos,field,board,t}=await resolveTarget(tx,c,data,a);
  ensure(reaches(t,actor,pos,field?.area,pos&&field?.vision(pos,actor))&&(!t.where||t.where.pin===a.pin));
  const key=!!t.key&&(await pack(tx,actor.id)).choices.some(i=>i.item===t.key);
  ensure(verbs(t,key).includes(a.action));
  const prior=data.requests.find(r=>includes([r.actor],actor));
  if(!approve){
    ensure(!prior,"Your earlier request still needs a ruling.");
    const {mode}=await access(tx,c);
    if(asksFirst(t,mode,a.action,actor)){
      data.requests.push({id:randomUUID(),actor,intent:a,manual:handling(t.control,mode)==="manual"});
      return "Waiting for the G.O.D.";
    }
  }
  switch(a.action){
    case "Trade":await trade(tx,c,t,actor);break;
    case "Talk":await talk(tx,c,t,actor,a);break;
    case "Enter":{
      const edge=field?.pin.data.edges.find(e=>e.id===t.edge);
      ensure(pos&&edge);
      const dest=await loadPin(tx,c.campaign,edge.destination);ensure(dest?.data.active);
      await changeBoard(tx,c,{op:"cross",step:a.step,map:pos.map,pin:a.pin,from:pos,edge:edge.id,targetPin:dest.revision},t.id,data);
      break;
    }
    default:{
      const said=await carryOut(tx,c,data,t,actor,a,()=>!!board&&empty(t,board.data.locations));
      if(said)await logEvent(tx,c,said.caption,said.body);
    }
  }
  return "Done.";
}
/** What was dropped lies here. */
export const pile=(where?:Target["where"]):Target=>({type:"ground",id:randomUUID(),version:1,name:"Dropped items",where,
  description:"",contents:"",notes:"",visibility:"public",control:"default",open:true,locked:false,take:true,deposit:false,
  width:1,height:1,automatic:false,readers:[],inspected:[],learned:[],lots:[]});
/** From one pair of hands into another. Each context names who acts for that person. */
export async function handOver(tx:Tx,from:Context,to:Context,cargo:NonNullable<Intent["cargo"]>){
  ensure(to.player);
  const hands=pile();
  await deposit(tx,from,hands,cargo);
  return take(tx,to,hands,{lot:hands.lots[0].id,amount:cargo.amount,inventory:(await pack(tx,to.player)).version});
}
/** People who stand together hand each other things and money without asking anyone. */
async function give(tx:Tx,c:Context,data:Scene,a:Extract<Command,{op:"give"}>){
  const {actor,board,pos,field}=await current(tx,c,a.step,a.pin,data);
  const cast=await roster(tx,c,c.scene),me=cast.find(m=>m.id===actor.id),to=cast.find(m=>m.id===a.to&&m.id!==actor.id);
  ensure(me&&to,"They are no longer here. Choose again.");
  const portrayed=data.targets.find(t=>t.person?.npc===to.id&&reaches(t,actor,pos,field?.area,pos&&field?.vision(pos,actor)));
  ensure(to.npc?portrayed:!board||pos&&field&&beside(pos,board.data.locations[to.id],field.area),"Move next to them first.");
  ensure(!!a.cargo!==!!a.credits,"Choose one thing or an amount of money.");
  // An NPC is called what the players see them as.
  const name=portrayed?.name??to.name;
  const what=await inWords(async()=>{
    if(a.cargo)return handOver(tx,c,{...c,player:to.id,user:to.npc?await ownerOf(tx,c.campaign):to.owner},a.cargo);
    await handOverMoneyInTransaction(tx,{campaignId:c.campaign,fromCharacterId:actor.id,toCharacterId:to.id,amountCredits:a.credits!,
      reason:me.name+" gave it to "+name,submissionKey:randomUUID()},c.user);
    return inCoins(await coinage(tx,c.campaign),a.credits!);
  });
  await logEvent(tx,c,"Gave",what+" · to "+name);
  await logEvent(tx,c,"Received",what+" · from "+me.name,to.id);
  await notify(tx,c,[actor.id,to.id]);
  return name+" has it now: "+what+".";
}
async function drop(tx:Tx,c:Context,data:Scene,a:Intent,approve:boolean){
  ensure(a.cargo&&c.player);
  if(!approve){
    const {actor,pos}=await current(tx,c,a.step,a.pin,data);
    ensure(pos&&!data.requests.some(r=>includes([r.actor],actor)),"Resolve the current request first.");
    const {mode}=await access(tx,c);
    if(mode!=="automatic"){
      data.requests.push({id:randomUUID(),actor,intent:a,drop:true,manual:mode==="manual"});
      return "Waiting for the G.O.D.";
    }
  }
  const {pos}=await current(tx,c,a.step,a.pin,data);
  ensure(pos&&data.targets.length<300);
  const t=pile({x:pos.x,y:pos.y,map:pos.map,pin:a.pin});
  const placed=await deposit(tx,c,t,a.cargo);data.targets.push(t);
  await logEvent(tx,c,"Placed items",placed+" · "+t.name);
  return "Placed on the ground.";
}
async function resolve(tx:Tx,c:Context,data:Scene,a:Extract<Command,{op:"check"|"rule"}>){
  const r=data.requests.find(p=>p.id===a.request);
  ensure(r&&c.session&&c.scene);
  const {actor,intent}=r;
  if(a.op==="rule"&&a.result!=="allow"){
    ensure(a.result==="deny"||a.note,"Describe the ruling.");
  }else{
    ensure(a.op==="check"||!r.manual,"You decide this one yourself. Send a ruling with the outcome.");
    ensure(!await held(tx,c.session,actor.id),onHold);
    const player=await authorize(tx,{...c,player:actor.id,user:actor.owner},"player",true);
    if(a.op==="check"){
      ensure(!r.check);
      if(r.drop)await current(tx,player,intent.step,intent.pin,data);
      else{
        const {t,pos,field}=await resolveTarget(tx,player,data,intent);
        ensure(reaches(t,actor,pos,field?.area,pos&&field?.vision(pos,actor)));
      }
      r.check=await issueCalledCheckInTransaction(tx,c.user,{sessionId:c.session,sceneId:c.scene,source:a.source,purpose:a.purpose,
        recipientScope:"one",recipientCharacterIds:[actor.id],visibility:"private",idempotencyKey:"interaction-"+r.id});
      return "Private percentile check requested. Review the result before ruling.";
    }
    if(r.check)await one(tx,sql`select 1 from campaign_session_called_check_request where batch_id=${r.check}
      and recipient_character_id=${actor.id} and status<>'pending'`);
    if(r.drop)await drop(tx,player,data,intent,true);
    else await perform(tx,player,data,intent,true);
  }
  const note=({allow:"Approved",deny:"Declined",manual:"Resolved by the G.O.D."})[a.result]+(a.note?" · "+a.note:"");
  data.replies=[...(data.replies??[]).filter(reply=>reply.actor.id!==actor.id),{actor,note}];
  data.requests=data.requests.filter(p=>p!==r);
  await logEvent(tx,c,"Interaction ruling",intent.action+" · "+note,actor.id);
  return "Ruling recorded.";
}
type Versions=Map<string,Pick<Target,"where"|"version">>;
export const versions=(data:Scene):Versions=>new Map(data.targets.map(t=>[t.id,{where:t.where,version:t.version}]));
/** Observes changed doors and people at the time of the change. Reopening a
 * browser later must not reconstruct them from their new hidden position. */
export async function witness(tx:Tx,c:Context,data:Scene,prior:Versions){
  const touched=new Set<string>();
  for(const t of data.targets){
    const old=prior.get(t.id);
    if(old?.version!==t.version&&t.where)touched.add(t.where.map);
    if(old?.version===t.version)prior.delete(t.id);
  }
  for(const old of prior.values())if(old.where)touched.add(old.where.map);
  if(!touched.size)return;
  const board=await room(tx,c);
  const party=(await roster(tx,c,c.scene)).filter(m=>!m.npc);
  if(board)for(const map of touched){
    if(!party.some(m=>board.data.locations[m.id]?.map===map))continue;
    const pin=await loadPin(tx,c.campaign,map);
    if(pin?.data.active){
      const field=await selected(tx,c,{map,pin:pin.revision},data);
      await detect(tx,c,data,{field,room:board.data,party});
      await observe(tx,c,board.data,data,field,party);
    }
  }
}
export async function interact(tx:Tx,c:Context,a:Command){
  // A request can be turned down or settled in words while play is paused.
  if(a.op==="rule"&&a.result!=="allow"){
    ensure(c.scene&&c.sceneStatus==="active");
    await guardRuling(tx,c);
  }else await playable(tx,c);
  const state=await interactions(tx,c),{data}=state;
  const prior=versions(data);
  let message="Saved.";
  if(a.op==="discovery"){
    const board=await room(tx,c);
    const party=(await roster(tx,c,c.scene)).filter(m=>!m.npc);
    const o=a.order;
    const where=o.act==="search"?undefined:o.act==="set"?o.field:data.secrets?.find(s=>s.id===o.id)?.field;
    const map=where?.map??(c.player?board?.data.locations[c.player]?.map:undefined);
    const pin=map?await loadPin(tx,c.campaign,map):undefined;
    if(o.act==="set")ensure(o.field?.pin===pin?.revision);
    const field=pin&&map?await selected(tx,c,{map,pin:pin.revision},data):undefined;
    ensure(!!field===!!board);
    message=await discover(tx,c,data,o,{room:board?.data,party,field});
    if(o.act==="search"&&c.player){
      const me={id:c.player,owner:c.user},pos=board?.data.locations[c.player];
      await detectHazards(tx,c,data,me,o,pos,field?.area,pos&&field?.vision(pos,me));
    }
    if(field&&board)await observe(tx,c,board.data,data,field,party);
    await save(tx,c,state.revision,data);
    return {message};
  }
  if(c.player){
    data.replies=data.replies?.filter(r=>r.actor.id!==c.player);
    if(a.op==="act")message=await perform(tx,c,data,a,false);
    else if(a.op==="give")return {message:await give(tx,c,data,a)};
    else{
      ensure(a.op==="drop");
      message=await drop(tx,c,data,{op:"act",action:"Place",id:randomUUID(),version:1,step:a.step,pin:a.pin,
        cargo:{item:a.item,amount:a.amount,inventory:a.inventory,instance:a.instance}},false);
    }
  }else if(a.op==="mode"){
    await configureAccess(tx,c,a);
    await logEvent(tx,c,"Interaction settings",a.mode);
    return {message:a.campaign?"Interaction settings saved for this Campaign.":"Interaction settings saved for this Session."};
  }else if(a.op==="configure"){
    const t=await configure(tx,c,data,a),from=prior.get(t.id)?.where,npc=t.person?.npc??t.saved;
    // An NPC who walks into an armed trap sets it off, like anyone else.
    if(npc&&t.where&&from?.map===t.where.map&&!same(from,t.where)){
      const cast=await roster(tx,c,c.scene),board=await room(tx,c);
      const trip=await enterHazards(tx,c,data,t.where.map,[{id:npc,owner:"",from,to:t.where,width:t.width,height:t.height}],
        h=>occupants(h,present(cast,data,board?.data)));
      if(trip.entered.size)message=t.name+" set off a trap or hazard.";
    }
  }
  else if(a.op==="merchant"||a.op==="stock"||a.op==="storefront"){
    const t=findTarget(data,a);
    if(t.where)await selected(tx,c,t.where,data);
    message=await manage(tx,c,data,t,a);
  }else if(a.op==="offer"||a.op==="receive"){
    const t=findTarget(data,a),npc=t.person?.npc;
    ensure(npc&&!t.locked);
    await one(tx,sql`select 1 from campaign_character where id=${npc} and campaign_id=${c.campaign} and is_npc and archived_at is null for update`);
    if(t.where)await selected(tx,c,t.where,data);
    const receiver={...c,player:npc};
    if(a.op==="offer"){
      ensure(t.take,"Allow pickup before offering inventory.");
      await logEvent(tx,receiver,"Placed items",await deposit(tx,receiver,t,a.cargo)+" · "+t.name);
    }else await logEvent(tx,receiver,"Picked up items",await take(tx,receiver,t,a)+" · "+t.name);
    t.version++;
  }else if(a.op==="keep"){
    await keep(tx,c,findTarget(data,a));message="Saved for future Sessions.";
  }else if(a.op==="speak"){
    const t=findTarget(data,a),member=(await roster(tx,c,c.scene)).find(m=>m.id===a.listener&&!m.npc);
    ensure(member);
    const board=await room(tx,c),pos=board?.data.locations[member.id];
    const field=t.where?await selected(tx,c,t.where,data):undefined;
    ensure(!!board===!!t.where&&reaches(t,member,pos,field?.area,pos&&field?.vision(pos,member)),"The listener has moved or can no longer see this NPC.");
    await reply(tx,c,t,a,{id:member.id,owner:member.owner});
    message=a.returnToScript?"Prepared replies resumed.":"You are speaking for "+t.name+".";
  }else if(a.op==="remove"){
    const t=findTarget(data,a);
    if(t.merchant){
      await noVisitors(tx,c,t);
      ensure(!t.merchant.temporary,"Keep the Shop for later or leave the temporary merchant here until Session close.");
    }
    ensure(!data.secrets?.some(s=>s.target===t.id),"Remove the linked discovery first.");
    ensure(!t.lots.length&&!data.targets.some(o=>o.discoverAt===t.id),"Empty the container or unlink its discoveries first.");
    if(t.type==="door"&&t.open){
      const board=await room(tx,c);ensure(board&&empty(t,board.data.locations),"A Character occupies this door.");
    }
    data.targets=data.targets.filter(o=>o!==t);
    await logEvent(tx,c,"Removed "+t.name,"Removed from this Scene");
  }else{
    ensure(a.op==="check"||a.op==="rule");
    message=await resolve(tx,c,data,a);
  }
  await witness(tx,c,data,prior);
  await save(tx,c,state.revision,data);
  return {message};
}
