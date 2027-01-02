import "server-only";
import {warnBeforeEntry} from "@/features/tabletop-environment/adjudication";
import {allowed,occupants,present} from "@/features/tabletop-environment/hazard-policy";
import {enterHazards} from "@/features/tabletop-environment/danger";
import {detect} from "@/features/tabletop-environment/detection";
import {illumination} from "@/features/tabletop-environment/light";
import {observe} from "@/features/tabletop-environment/memory";
import {conditions,sight} from "@/features/tabletop-environment/sight";
import {sql,type SQL} from "drizzle-orm";
import {notify,ensure,roster,rows,type Tx,type Context,type Member} from "@/features/tabletop-session/authority";
import {guardPlay,held,onHold} from "@/features/tabletop-multiplayer/holds";
import {type Room,type Spot,type Pin,type Point,type Selection,type MapOperation,same,index} from "./model";
import { loadPin, room, store } from "./records";
import {readPublished} from "./source";
import {terrain,type Terrain} from "./terrain";
import {entrances} from "./source";
import {clearStep} from "./travel";
import {arrive} from "./motion-path";
import {interactions,access,logEvent,save} from "@/features/tabletop-interaction/records";
import {doors} from "@/features/tabletop-interaction/access";
import {canSee,handling,includes,type Scene} from "@/features/tabletop-interaction/model";
import {changePublication} from "./publication";

export async function combatLocked(tx:Tx,session:number){
  // A fight that is set aside holds only its own Scene.
  const goesOn=(encounter:SQL)=>sql`not exists(select 1 from tabletop_map_state where session_id=${session} and subject='scene:battle-aside:'||${encounter})`;
  const active=await rows(tx,sql`select 1 from campaign_session_encounter e
    where session_id=${session} and status='active' and encounter_type='combat' and ${goesOn(sql`e.id`)}
    union all select 1 from campaign_session_encounter_initiative i
    where session_id=${session} and status='active' and ${goesOn(sql`i.encounter_id`)} limit 1`);
  return active.length>0;
}
export async function playable(tx:Tx,c:Context){
  ensure(c.session&&c.scene&&c.status==="active"&&c.sceneStatus==="active","Choose an active Scene first.");
  await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0});
  ensure(!await combatLocked(tx,c.session),"Exploration is paused until combat is resolved.");
}
export function unoccupied(data:Room,map:string,p:Point,except?:number){
  return !Object.entries(data.locations).some(([key,s])=>Number(key)!==except&&s.map===map&&same(p,s));
}

export function add(area:Terrain,data:Room,pin:Pin,m:Pick<Member,"id"|"owner">,at?:Point){
  // A second arrival uses the nearest reachable free square, never a
  // collision, shortcut across a wall or implicit teleport of an old token.
  const start=at??pin.data.entry;
  const queue=[start],visited=new Set<number>();
  for(let i=0;i<queue.length&&visited.size<1024;i++){
    const p=queue[i],key=index(p,area.width);
    if(!area.inside(p)||visited.has(key)||!area.cell(p).clear)continue;
    visited.add(key);
    if(unoccupied(data,pin.data.map,p,m.id)){
      const old=data.locations[m.id];
      const spot:Spot={x:p.x,y:p.y,owner:m.owner,step:(old?.step??0)+1,map:pin.data.map,facing:"south",
        seen:old?.owner===m.owner?old.seen:{}};
      spot.seen[spot.map]??=[];data.locations[m.id]=spot;return;
    }
    if(!at)for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]])queue.push({x:area.wrap(p.x+x),y:p.y+y});
  }
  ensure(false,"No free entrance cell. Choose another location or continue without a map.");
}
export async function selected(tx:Tx,c:Context,choice:Selection,runtime?:Scene){
  const pin=await loadPin(tx,c.campaign,choice.map);
  ensure(pin?.data.active&&pin.revision===choice.pin,"The approved map changed. Review the current publication.");
  const source=await readPublished(tx,c.campaign,pin.data);
  const area=terrain(source,pin.data,runtime&&doors(runtime,choice.map,source.document.width));
  const state=runtime&&conditions(runtime,choice.map);
  const carriers=state?.lamps?.some(l=>l.carrier&&l.on)?(await room(tx,c))?.data:undefined;
  const light=state&&illumination(area,state,carriers,choice.map);
  function vision(origin:Point,who:{id:number;owner:string}){
    return state?sight(area,origin,who,state,light).direct:area.visible(origin);
  }
  return {pin,source,area,vision};
}
export async function bind(tx:Tx,c:Context,choice:Selection){
  ensure(c.session&&c.scene&&!c.player&&!(await room(tx,c)),"An existing map retains its occupants. Use placement to move them.");
  const {data:scene,revision}=await interactions(tx,c);
  const field=await selected(tx,c,choice,scene);
  const {pin,area}=field;
  const data:Room={entry:choice.map,locations:{}};
  const cast=await roster(tx,c,c.scene),players=cast.filter(m=>!m.npc);
  for(const m of players)add(area,data,pin,m);
  ensure(players.every(m=>allowed(scene,choice.map,m,data.locations[m.id])),"Keep the entrance clear of blocking hazards.");
  const {entered}=await enterHazards(tx,c,scene,choice.map,players.map(m=>({...m,to:data.locations[m.id]})),
    h=>occupants(h,present(cast,scene,data)));
  if(entered.size)await save(tx,c,revision,scene);
  await observe(tx,c,data,scene,field,players);
  await store(tx,c,"scene",0,data);await notify(tx,c);
}
export function aligned(doc:{grid?:{shape:string;spacing:number;x:number;y:number}}){
  const grid=doc.grid;
  return !grid||grid.shape==="square"&&grid.spacing===1&&Number.isInteger(grid.x)&&Number.isInteger(grid.y);
}
export async function freeToGo(tx:Tx,c:Context,id:number){
  const pending=await rows(tx,sql`select 1 from campaign_session_scene_shop_visit_member
      where session_id=${c.session} and scene_id=${c.scene} and character_id=${id} and status='active'
    union all select 1 from campaign_session_called_check_request
      where session_id=${c.session} and scene_id=${c.scene} and recipient_character_id=${id} and status='pending'
    union all select 1 from campaign_session_high_low_request where session_id=${c.session} and scene_id=${c.scene}
      and participant_character_id=${id} and status='pending'
    union all select 1 from tabletop_live_decision d where session_id=${c.session} and kind='submission'
      and details->>'player'=${String(id)} and details->>'scene'=${String(c.scene)}
      and not exists(select 1 from tabletop_live_decision r where r.session_id=d.session_id and r.kind='review' and r.subject=d.subject) limit 1`);
  ensure(!pending.length,"Finish open checks, confirmations or shop visits before moving.");
}
// Only the interaction service passes a reviewed gate. It is never a field
// of a player command, including when the request was manually approved.
export async function changeBoard(tx:Tx,c:Context,op:MapOperation,reviewedGate?:string,shared?:Scene){
  if(op.op==="approve"||op.op==="withdraw")return changePublication(tx,c,op);
  await playable(tx,c);
  if(op.op==="bind"){
    ensure(op.expected===0);await bind(tx,c,op);return {message:"Scene opened on the published map."};
  }
  const saved=await room(tx,c);ensure(saved);
  const {revision,data}=saved;
  const prior=await interactions(tx,c);
  const runtime=shared??prior.data;
  let destination=await selected(tx,c,op,runtime);
  const {pin,area,source,vision}=destination;
  const cast=await roster(tx,c,c.scene),players=cast.filter(m=>!m.npc);
  const member=players.find(m=>m.id===(op.op==="place"?op.character:c.player));
  ensure(member&&c.session);
  ensure(!await held(tx,c.session,member.id),onHold);
  ensure(reviewedGate||!runtime.requests.some(r=>includes([r.actor],member)&&r.intent.action!=="Examine"),
    c.player?"The G.O.D. still has to answer your request.":"Answer this Character’s request first.");
  await freeToGo(tx,c,member.id);
  const priorSpot=data.locations[member.id]&&{...data.locations[member.id]};
  let changed=false,stop=false;
  async function enter(){
    const position=data.locations[member!.id];
    ensure(allowed(runtime,position.map,member!,position),"Movement stopped. Ask the G.O.D. to review this area.");
    const trip=await enterHazards(tx,c,runtime,position.map,[{...member!,to:position,from:priorSpot?.map===position.map?priorSpot:undefined,
      destination:op.op==="move"?op.destination:undefined}],h=>occupants(h,present(cast,runtime,data)));
    changed||=!!trip.entered.size;stop||=!!trip.stopped.size;
  }
  if(op.op==="place"){
    ensure(!c.player&&revision===op.expected);
    add(area,data,pin,member,op.at);
  }else if(op.op==="arrive"){
    ensure(c.player&&op.map===data.entry&&!data.locations[c.player]);
    add(area,data,pin,member);
  }else{
    const here=data.locations[member.id];
    ensure(c.player&&here&&here.owner===member.owner&&here.map===op.map&&here.step===op.step&&same(here,op.from),
      "Your position changed. Check the map before moving.");
    ensure(area.cell(here).clear&&unoccupied(data,op.map,here,member.id));
    const wrap=!!source.document.wrapEastWest;
    const cross=async (edge:Pin["data"]["edges"][number],targetPin:number)=>{
      ensure((await entrances(tx,pin.data.world,op.map)).some(e=>e.id===edge.id&&e.revision===edge.revision),
        "That entrance changed. Ask your G.O.D. to review it.");
      const target=await selected(tx,c,{map:edge.destination,pin:targetPin},runtime);
      ensure(target.pin.data.world===pin.data.world);
      destination=target;
      add(target.area,data,target.pin,member,edge.to);
      await logEvent(tx,c,"Changed location",pin.data.label+" → "+target.pin.data.label);
    };
    if(op.op==="move"){
      ensure(aligned(source.document),"Ask your G.O.D. for placement on this grid.");
      const free=(p:Point)=>area.cell(p).clear&&unoccupied(data,op.map,p,member.id);
      ensure(clearStep(here,op.to,area.width,wrap,free)&&vision(here,member).has(index(op.to,area.width)),
        "Movement stopped. Choose another route or ask your G.O.D.");
      // Someone who senses danger stops on the square they are on.
      const warning=await warnBeforeEntry(tx,c,runtime,member,op.map,{from:here,to:op.to,destination:op.destination});
      if(warning.stop){
        await save(tx,c,prior.revision,runtime);
        return {message:"You stop. Something isn’t right. The G.O.D. will tell you more.",interrupted:true};
      }
      changed||=warning.checked;
      arrive(data,here,op.to,pin.revision,area.width,wrap,players,vision);
      await enter();
      const automatic=!stop&&runtime.targets.find(t=>t.where?.map===op.map&&t.where.pin===op.pin&&t.type==="entrance"&&t.automatic&&
        !t.locked&&canSee(t,member)&&same(t.where,here));
      if(automatic&&handling(automatic.control,(await access(tx,c)).mode)==="automatic"){
        const edge=pin.data.edges.find(e=>e.id===automatic.edge&&same(e.from,here));
        const destination=edge&&await loadPin(tx,c.campaign,edge.destination);
        if(edge&&destination?.data.active)await cross(edge,destination.revision);
      }
    }else{
      const edge=pin.data.edges.find(e=>e.id===op.edge&&same(e.from,here));
      const gate=runtime.targets.find(t=>t.where?.map===op.map&&t.edge===op.edge);
      ensure(edge&&(gate?gate.id===reviewedGate&&gate.where?.pin===op.pin&&!gate.locked&&canSee(gate,member):
        reviewedGate===edge.id||(await access(tx,c)).mode==="automatic"));
      await cross(edge,op.targetPin);
    }
  }
  if(op.op!=="move"||destination.pin.data.map!==pin.data.map)await enter();
  const detection=await detect(tx,c,runtime,{field:destination,party:players,room:data});
  if((changed||detection)&&!shared)await save(tx,c,prior.revision,runtime);
  await observe(tx,c,data,runtime,destination,players);
  await store(tx,c,"scene",revision,data);
  // Peers recheck on a fixed cadence. A move outside sight must not cause
  // a private event to be broadcast to the rest of the Campaign.
  return {message:stop?"Movement stopped here. The G.O.D. decides what happens next.":"Position saved.",interrupted:stop};
}
