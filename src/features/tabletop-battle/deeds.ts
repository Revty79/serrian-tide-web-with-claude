import "server-only";
import {createHash,randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {changeFormInFight,readFormChoicesInFight} from "@/features/forms/form-runtime-service";
import {reaches,verbs} from "@/features/tabletop-interaction/access";
import {carryOut,handOver,pile,versions,witness} from "@/features/tabletop-interaction/commands";
import {carries,deposit,free,lay,leave,letFall,pack,type Carried} from "@/features/tabletop-interaction/inventory";
import {coinage,inCoins,trade} from "@/features/tabletop-interaction/market";
import {covers,type Target} from "@/features/tabletop-interaction/model";
import {interactions,save} from "@/features/tabletop-interaction/records";
import {ownerOf,room} from "@/features/tabletop-map/records";
import {clearStep,same} from "@/features/tabletop-map/travel";
import {resolveInitiativeCapacityInTransaction,resolveInitiativeCapacityOptionsInTransaction} from "@/features/tabletop-operations/initiative-capacity-service";
import {completeGodOverridePurchaseInTransaction,reviewShopRequestInTransaction,submitPlayerSaleInTransaction} from "@/features/tabletop-operations/shop-commerce-service";
import {leaveOwnShopVisitInTransaction} from "@/features/tabletop-operations/shop-visit-service";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {refused} from "@/features/tabletop-session/refusal";
import {site} from "./admission";
import {movesAs} from "./flow";
import {roll} from "./rolls";
import {actor,initiative,mayAct,recognized,type Actor,type Ask,type Battle,type Deed,type Entry} from "./state";
import type {Order} from "./model";

type Option={key:string;group:"Around you"|"Hand over"|"Trade"|"Form";label:string;deed:Deed;
  /** How many there are to choose from, and how it reads for more than one. */
  max?:number;several?:(amount:number)=>string;
  /** They choose something they carry: anything they can let go of, or only what someone else can have. */
  carried?:"any"|"free";
  /** What the rules say it costs. Without it the G.O.D. sets a cost. */
  cost?:number;confirm?:string[];blocked?:string};
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const footprint=(a:Actor)=>a.at?Array.from({length:a.width*a.height},(_,i)=>({x:a.at!.x+i%a.width,y:a.at!.y+Math.floor(i/a.width)})):[];
const done={Open:"opened",Close:"closed",Lock:"locked",Unlock:"unlocked",Activate:"switched on",Deactivate:"switched off",Use:"used",Search:"searched",Read:"read"};
/** What the G.O.D. sets a cost for, so they see what they said last time. */
export const usually=(deed:Deed)=>deed.kind==="object"?deed.action:deed.kind;

/** What someone in the fight can reach from any of their squares. Without a map everything in the Scene is at hand. */
async function around(tx:Tx,c:Context,b:Battle,a:Actor){
  const place=b.field?await site(tx,c,b.field):undefined;
  const {data,revision}=place?{data:place.scene,revision:place.interactionsRevision}:await interactions(tx,c);
  const who={id:a.id,owner:a.player??""};
  const squares=place?footprint(a).map(at=>({at,sight:place.vision(at,who)})):[];
  const near=(t:Target)=>{
    // The G.O.D. plays everyone else, and sees everything.
    const seen=a.player?t:{...t,visibility:"public" as const};
    if(!place)return reaches(seen,who);
    return t.where?.pin===place.field.pin&&squares.some(({at,sight})=>
      reaches(seen,who,{...at,map:place.field.map,owner:who.owner,step:0,facing:"south",seen:{}},place.area,sight));
  };
  const beside=(o:Actor)=>!place||squares.some(({at})=>footprint(o).some(p=>clearStep(at,p,place.area.width,place.wrap,q=>same(p,q)||place.area.cell(q).clear)));
  const find=(id:string)=>{
    const t=data.targets.find(t=>t.id===id);
    ensure(t&&near(t),"It is no longer within reach.");
    return t;
  };
  return {data,revision,who,near,beside,find,where:place&&a.at?{...a.at,map:place.field.map,pin:place.field.pin}:undefined};
}

/** Arrows and bolts lie where they were shot at, for anyone to pick up. Without room for them there they are back with whoever shot them. */
export async function scatter(tx:Tx,c:Context,b:Battle,target:number,arrows:Parameters<typeof lay>[3][]):Promise<boolean>{
  const spot=[target,arrows[0].character].map(id=>b.actors.find(a=>a.id===id)).find(a=>a&&(!b.field||a.at));
  if(!spot)return false;
  const {data,revision,where}=await around(tx,c,b,spot),prior=versions(data),at=(t?:Target["where"])=>t&&[t.map,t.pin,t.x,t.y].join();
  let pileHere=data.targets.find(t=>t.type==="ground"&&t.name===pile().name&&t.visibility==="public"&&t.take&&t.open&&!t.locked&&at(t.where)===at(where));
  if(pileHere)pileHere.version++;
  else if(data.targets.length<300)data.targets.push(pileHere=pile(where));
  else return false;
  for(const arrow of arrows)await lay(tx,c,pileHere,arrow);
  await witness(tx,c,data,prior);await save(tx,c,revision,data);
  return true;
}

/** What a merchant sells from a shelf. Animals and services are for when nobody is fighting. */
async function wares(tx:Tx,c:Context,shop:number){
  return rows<{id:number;name:string;version:number;price:number;left:number|null}>(tx,sql`select o.id,i.name,o.version,coalesce(o.selling_price_override_credits,i.credits)::float8 as price,
    case when o.unlimited_stock then null else coalesce(o.limited_quantity,0) end as "left" from shop s join shop_offering o on o.shop_id=s.id and o.campaign_id=s.campaign_id
    join items i on i.id=o.item_id and i.archived_at is null where s.id=${shop} and s.campaign_id=${c.campaign} and s.archived_at is null and s.storefront_state='open'
      and o.enabled and o.fulfillment_kind='inventory-transfer' and coalesce(o.selling_price_override_credits,i.credits) is not null
      and not exists(select 1 from item_creature_grant g where g.item_id=i.id) order by o.sort_order,o.id`);
}

/** Everything someone could do now that isn't a blow, a Spell or handling their own gear. */
export async function deeds(tx:Tx,c:Context,b:Battle,id:number){
  const a=actor(b,id),here=await around(tx,c,b,a),bag=id>0?await carries(tx,id):[],gives=bag.some(i=>!i.own);
  const options:Option[]=[];
  const add=(o:Omit<Option,"key">)=>options.push({...o,key:hash([id,o.deed])});
  const cargo={item:0,instance:null,amount:1};
  for(const t of here.data.targets){
    if(!here.near(t))continue;
    for(const action of verbs(t,!!t.key&&bag.some(i=>i.item===t.key))){
      if(action==="Take"){
        if(id>0)for(const lot of t.lots)add({group:"Around you",label:"Take "+lot.label+" · "+t.name,
          deed:{kind:"take",target:t.id,lot:lot.id,amount:1},max:lot.quantity,several:n=>"Take "+lot.label+" × "+n+" · "+t.name});
      }else if(action==="Place"){
        if(gives)add({group:"Around you",label:"Put something into "+t.name,deed:{kind:"place",target:t.id,cargo},carried:"free"});
      }else if(action in done)add({group:"Around you",label:action+" "+t.name,deed:{kind:"object",target:t.id,action:action as keyof typeof done}});
    }
    if(!t.merchant||t.locked||!a.player)continue;
    const stock=await wares(tx,c,t.merchant.id);
    const money=await coinage(tx,c.campaign);
    for(const w of stock){
      const price=inCoins(money,w.price);
      if(w.left!==0)add({group:"Trade",label:"Buy "+w.name+" from "+t.name+" · "+price,deed:{kind:"buy",target:t.id,offering:w.id,amount:1},
        max:w.left??1000,several:n=>"Buy "+w.name+" × "+n+" from "+t.name+" · "+price+" each"});
    }
    if(gives)add({group:"Trade",label:"Sell something to "+t.name,deed:{kind:"sell",target:t.id,cargo},carried:"free"});
  }
  if(bag.length)add({group:"Around you",label:"Drop something",deed:{kind:"drop",cargo},carried:"any"});
  if(gives)for(const o of b.actors)if(o.id>0&&o!==a&&!o.absent&&!o.waiting&&(!a.player||recognized(o,a))&&here.beside(o))
    add({group:"Hand over",label:"Give something to "+o.name,deed:{kind:"give",to:o.id,cargo},carried:"free"});
  if(id>0)for(const {selection:{operation,sourceId,formId,formKey},name,cost,confirm,blockers} of await readFormChoicesInFight(tx,id,b.encounter,{userId:await ownerOf(tx,c.campaign)}))
    add({group:"Form",label:operation==="enter"?"Change into "+name:"Change back from "+name,deed:{kind:"form",operation,sourceId,formId,formKey},cost,confirm,blocked:blockers.join(" ")||undefined});
  return {options,bag};
}

/** The choice with its amount and what they let go of filled in, and how it reads. */
function chosen({deed,label,max=1,several,carried}:Option,bag:Carried[],{amount=1,cargo}:Pick<Extract<Order,{op:"ask"}>,"amount"|"cargo">):{deed:Deed;label:string}{
  if("cargo" in deed){
    const item=bag.find(i=>i.item===cargo?.item&&i.instance===cargo.instance);
    ensure(cargo&&item&&cargo.amount<=item.quantity&&(carried==="any"||!item.own),"Choose what to hand over, and how many.");
    const what=item.label.replace(/ · in hand$/,"")+(cargo.amount>1?" × "+cargo.amount:"");
    return {deed:{...deed,cargo},label:label.replace("something",()=>what)};
  }
  ensure(!cargo&&amount<=max,"There aren't that many.");
  return "amount" in deed?{deed:{...deed,amount},label:amount>1&&several?several(amount):label}:{deed,label};
}

/** It happens. Reach, belongings, stock and everything a Form needs are checked at this moment. */
async function happens(tx:Tx,c:Context,b:Battle,a:Actor,deed:Deed,reason:string,action:number|null):Promise<string>{
  const owner=await ownerOf(tx,c.campaign),god={userId:owner,roles:["god" as const]};
  const me:Context={...c,player:a.id>0?a.id:undefined,user:a.player??owner};
  if(deed.kind==="form"){
    const {event}=await changeFormInFight(tx,{characterId:a.id,encounterId:b.encounter,operation:deed.operation,sourceId:deed.sourceId,formId:deed.formId,formKey:deed.formKey},action,{userId:owner},reason);
    const fallen=event?.evidence.equipmentDrops??[];
    if(fallen.length){
      const here=await around(tx,c,b,a),prior=versions(here.data),t=pile(here.where);
      for(const {itemId,instanceId,quantity} of fallen)await leave(tx,me,t,a.id,{item:itemId,instance:instanceId,quantity});
      here.data.targets.push(t);
      await witness(tx,c,here.data,prior);await save(tx,c,here.revision,here.data);
    }
    // Without numbers of its own for how they move, they keep what they had.
    const modes=a.ruling?[]:(await resolveInitiativeCapacityOptionsInTransaction(tx,a.id,c.campaign)).movementModes.filter(m=>m.baseMovement>0&&m.normalTotalInitiative>0);
    const mode=modes.find(m=>m.movementMode===initiative(b,a.id).movementMode)??modes[0];
    if(mode)movesAs(b,a.id,await resolveInitiativeCapacityInTransaction(tx,a.id,c.campaign,mode.movementMode));
    const name=event?.evidence.review.definition.name;
    return (deed.operation==="enter"?"changed into "+name:"changed back from "+name)+(fallen.length?". What they wore and held lies on the ground.":"");
  }
  const here=await around(tx,c,b,a),{data}=here,prior=versions(data);
  let text:string;
  if(deed.kind==="give"){
    const to=actor(b,deed.to);
    ensure(!to.absent&&here.beside(to),to.name+" is no longer within reach.");
    return "gave "+await handOver(tx,me,{...c,player:to.id,user:to.player??owner},await free(tx,a.id,deed.cargo))+" to "+to.name;
  }
  if(deed.kind==="drop"){
    const t=pile(here.where),{item,instance}=deed.cargo,own=(await carries(tx,a.id)).some(i=>i.own&&i.item===item&&i.instance===instance);
    text="dropped "+await (own?letFall:deposit)(tx,me,t,await free(tx,a.id,deed.cargo));
    ensure(data.targets.length<300,"This Scene is full.");
    data.targets.push(t);
  }else{
    const t=here.find(deed.target);
    if(deed.kind==="buy"||deed.kind==="sell"){
      ensure(t.merchant&&!t.locked&&a.player&&c.session&&c.scene,"This merchant isn't trading.");
      const shopId=t.merchant.id;
      if(deed.kind==="buy"){
        const w=(await wares(tx,c,shopId)).find(w=>w.id===deed.offering);
        ensure(w,"That isn't for sale any more.");
        await completeGodOverridePurchaseInTransaction(tx,{campaignId:c.campaign,shopId,characterId:a.id,overrideReason:"Bought during a fight.",submissionKey:randomUUID(),
          lines:[{offeringId:w.id,quantity:deed.amount,expectedOfferingVersion:w.version,quotedUnitPriceCredits:w.price,quotedFulfillmentKind:"inventory-transfer"}]},god);
        return "bought "+w.name+" × "+deed.amount+" from "+t.name;
      }
      const {item,instance,amount}=await free(tx,a.id,deed.cargo),name=(await carries(tx,a.id)).find(i=>i.item===item&&i.instance===instance)?.label;
      await trade(tx,me,t,here.who);
      await save(tx,c,here.revision,data);
      const visitId=t.merchant.visitors.find(v=>v.id===a.id)!.visit;
      const {requestId}=await submitPlayerSaleInTransaction(tx,{visitId,characterId:a.id,lines:[{itemId:item,quantity:amount,itemInstanceId:instance}],submissionKey:randomUUID()},a.player);
      const {status}=await reviewShopRequestInTransaction(tx,{requestId,expectedTermsVersion:1,decision:"approve",reason:"Sold during a fight.",submissionKey:randomUUID()},god);
      ensure(status==="completed","The Shop can't buy that now.");
      await leaveOwnShopVisitInTransaction(tx,a.id,a.player);
      return "sold "+name+" × "+amount+" to "+t.name;
    }
    if(deed.kind==="object")ensure(verbs(t,!!t.key&&a.id>0&&(await carries(tx,a.id)).some(i=>i.item===t.key)).includes(deed.action),"That isn't possible any more.");
    else ensure(verbs(t,false).includes(deed.kind==="take"?"Take":"Place"),"That isn't possible any more.");
    const bystanders=Object.entries((await room(tx,c))?.data.locations??{}).filter(([id])=>!b.actors.some(o=>o.id===Number(id))).map(([,p])=>p);
    const said=await carryOut(tx,me,data,t,here.who,deed.kind==="object"?{action:deed.action}:
      deed.kind==="take"?{action:"Take",lot:deed.lot,amount:deed.amount,inventory:(await pack(tx,a.id)).version}:{action:"Place",cargo:await free(tx,a.id,deed.cargo)},
      ()=>!b.actors.some(o=>!o.absent&&footprint(o).some(p=>covers(t,p)))&&!bystanders.some(p=>p.map===t.where?.map&&covers(t,p)));
    text=deed.kind==="object"?done[deed.action]+" "+t.name:(deed.kind==="take"?"took ":"put ")+said!.body.replace(/ · /,()=>deed.kind==="take"?" from ":" into ");
  }
  await witness(tx,c,data,prior);
  await save(tx,c,here.revision,data);
  return text;
}

/** Someone wants to do it. It has to be possible now, and nothing of this try stays. */
export async function ask(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"ask"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure((c.player?c.player===a.id&&a.player===c.user:!a.player)&&mayAct(b,a.id));
  const {options,bag}=await deeds(tx,c,b,a.id),option=options.find(p=>p.key===o.key);
  ensure(option,"That isn't possible any more. Look again.");
  ensure(!option.blocked,option.blocked);
  const {deed,label}=chosen(option,bag,o),undo=new Error();
  try{await tx.transaction(async inner=>{await happens(inner,c,structuredClone(b),structuredClone(a),deed,"Checked beforehand.",null);throw undo;});}
  catch(error){if(error!==undo)ensure(false,refused(error));}
  b.asks=b.asks?.filter(r=>r.actor!==a.id);
  b.offers=b.offers.filter(f=>!f.deed||f.actor!==a.id);
  const {confirm}=option,mine:Ask={id:randomUUID(),actor:a.id,label,deed,cost:option.cost,...confirm?.length?{confirm}:{}};
  if(!c.player)return offer(b,mine,o.cost,o.reason);
  if(mine.cost!==undefined&&!mine.confirm)return offer(b,mine,undefined,"As the Form says.");
  (b.asks??=[]).push(mine);
  return [{summary:a.name+" asks: "+label,actors:[a.id],private:true,evidence:{deed}}];
}
function offer(b:Battle,{id,actor:who,label,deed,cost:written}:Ask,set:number|undefined,reason="The G.O.D. allows it."):Entry[]{
  const cost=written??set;
  ensure(cost!==undefined,"Say what it costs. Zero makes it free.");
  if(written===undefined)(b.usual??={})[usually(deed)]=cost;
  b.offers.push({id,actor:who,label,cost,reason,deed});
  return [{summary:actor(b,who).name+" may: "+label,actors:[who],private:true,evidence:{cost,reason,deed}}];
}
export function allow(c:Context,b:Battle,o:Extract<Order,{op:"allow"}>):Entry[]{
  const r=b.asks?.find(r=>r.id===o.request&&!r.declined);
  ensure(!c.player&&r,"That was decided already.");
  if(!o.allow){
    r.declined=o.reason??"Your G.O.D. says no.";
    return [{summary:"Declined: "+r.label,actors:[r.actor],private:true,evidence:{reason:r.declined}}];
  }
  const entries=offer(b,r,o.cost,o.reason);
  b.asks=b.asks!.filter(e=>e!==r);
  return entries;
}

/** Carries one out. If something has come in between, nothing of it happens, and the Initiative stays spent. */
export async function carry(tx:Tx,c:Context,b:Battle,id:number,deed:Deed,label:string,reason:string,action:number|null):Promise<Entry>{
  const a=actor(b,id);
  try{
    const text=await tx.transaction(inner=>happens(inner,c,b,a,deed,reason,action));
    return {summary:a.name+" "+text+(text.endsWith(".")?"":"."),actors:[id],private:a.hidden,evidence:{deed,reason}};
  }catch(error){
    return {summary:a.name+" couldn't do it: "+label+". "+refused(error),actors:[id],private:a.hidden,evidence:{deed,reason}};
  }
}
/** Whatever was finished at this moment happens. Two who reach for more than there is roll for it, like two who want the same square. */
export async function settleDeeds(tx:Tx,c:Context,b:Battle):Promise<Entry[]>{
  const due=b.work.filter(w=>w.deed&&!w.settled&&b.engine.pendingActions.some(p=>p.id===w.id&&p.status==="completed"));
  if(!due.length)return [];
  const entries:Entry[]=[],rolls=new Map<number,number>(),lots=(await interactions(tx,c)).data.targets.flatMap(t=>t.lots);
  for(const lot of lots){
    const wanted=due.filter(w=>w.deed!.kind==="take"&&w.deed!.lot===lot.id);
    if(wanted.reduce((n,w)=>n+(w.deed as Extract<Deed,{kind:"take"}>).amount,0)<=lot.quantity)continue;
    for(const w of wanted)rolls.set(w.id,(await roll(tx,c,b,w.actor,"Reach for "+lot.label)).resultTotal);
    // The same number rolls once more.
    for(let again=0;again<5;again++){
      const tied=wanted.filter(w=>wanted.some(o=>o!==w&&rolls.get(o.id)===rolls.get(w.id)));
      if(!tied.length)break;
      for(const w of tied)rolls.set(w.id,(await roll(tx,c,b,w.actor,"Reach for "+lot.label+" again")).resultTotal);
    }
    entries.push({summary:wanted.map(w=>actor(b,w.actor).name).join(" and ")+" reach for "+lot.label+" at the same moment: "+wanted.map(w=>rolls.get(w.id)).join(" against ")+".",
      actors:wanted.map(w=>w.actor),evidence:{rolls:Object.fromEntries(wanted.map(w=>[w.actor,rolls.get(w.id)]))}});
  }
  for(const w of due.sort((p,q)=>(rolls.get(q.id)??0)-(rolls.get(p.id)??0))){
    w.settled=true;
    entries.push(await carry(tx,c,b,w.actor,w.deed!,w.label,w.reason??"The G.O.D. allows it.",w.id));
  }
  return entries;
}
