import "server-only";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {canSee,cells,handling,type Audience,type Scene} from "@/features/tabletop-interaction/model";
import {access,logEvent} from "@/features/tabletop-interaction/records";
import {pack} from "@/features/tabletop-interaction/inventory";
import {index,type Point,type Spot} from "@/features/tabletop-map/model";
import type {Terrain} from "@/features/tabletop-map/terrain";
import {line} from "@/features/tabletop-map/travel";
import {ownerOf} from "@/features/tabletop-map/records";
import {perception} from "./adjudication";
import {secretCheck} from "./detection";
import {looksAt,type Search} from "./discovery-model";
import {contact,grant,identity,known,canHandle,reset} from "./hazard-policy";
import {inside,type Hazard,type Action,type Event} from "./hazard-model";

async function tools(tx:Tx,h:Hazard,m:Audience,verb:Action){
  return !h.tool||!["Disarm","Bypass","Reset"].includes(verb)||(await pack(tx,m.id)).choices.some(i=>i.item===h.tool&&i.quantity>0);
}
export async function apply(tx:Tx,h:Hazard,event:Event){
  const m=event.actor;
  ensure(await tools(tx,h,m,event.verb),"The required tool must be in this Character’s loose inventory.");
  event.status="Allowed";
  grant(h.readers,m);
  switch(event.verb){
    case "Avoid":case "Bypass":grant(h.bypassed,m);break;
    case "Disarm":h.state="Disarmed";h.attempts=[];break;
    case "Reset":reset(h);break;
  }
}
export async function handle(tx:Tx,c:Context,h:Hazard,m:Audience,verb:Action){
  ensure(canHandle(h,m,verb)&&h.by===await ownerOf(tx,c.campaign));
  const event:Event={actor:identity(m),verb,status:"Review"};
  ensure(await tools(tx,h,m,verb),"The required tool must be in this Character’s loose inventory.");
  h.attempts.push(event);h.version++;
  if(h.automatic.includes(verb)){
    if(h.check){
      const result=await secretCheck(tx,c,h.by,m,h.check,h.name+" · "+verb);
      event.roll=result.roll;
      if(result.status==="Missed")event.status="Failed";
      if(result.status==="Found")await apply(tx,h,event);
    }else await apply(tx,h,event);
  }
  await logEvent(tx,c,h.kind+" · "+h.name,verb+" · "+event.status+(event.roll?" · Roll "+event.roll:""),m.id);
  return event.status;
}

/** The squares a Player chose to search. They must see each one, so a refusal gives nothing away. */
function searched(data:Scene,m:Audience,o:Search,pos?:Spot,area?:Terrain,sight?:Set<number>):Point[]|undefined{
  if(!looksAt(o))return;
  ensure(pos&&area&&sight);
  const t=o.target&&data.targets.find(t=>t.id===o.target&&t.where?.map===pos.map&&canSee(t,m));
  ensure(t||!o.target);
  const {from,to}=o.area??{from:pos,to:pos};
  ensure(from.x<=to.x&&from.y<=to.y&&(1+to.x-from.x)*(1+to.y-from.y)<=sight.size,"Choose squares you can see.");
  const found=t?cells(t):o.ahead?line(pos,o.ahead,area.width,area.wrap(-1)!==-1):
    Array.from({length:(1+to.x-from.x)*(1+to.y-from.y)},(_,i)=>({x:from.x+i%(1+to.x-from.x),y:from.y+Math.floor(i/(1+to.x-from.x))}));
  ensure(found.length&&found.every(p=>area.inside(p)&&sight.has(index(p,area.width))),"Choose squares you can see.");
  return found;
}

/** Looks for hidden dangers. The answer to the Player is the same whether there was nothing or they missed it. */
export async function detectHazards(tx:Tx,c:Context,data:Scene,m:Audience,o:Search,pos?:Spot,area?:Terrain,sight?:Set<number>){
  const squares=searched(data,m,o,pos,area,sight);
  const near=(h:Hazard)=>squares?h.field?.map===pos?.map&&squares.some(p=>inside(h,p)):contact(h,pos,area,sight);
  const hidden=(data.hazards??[]).filter(h=>!known(h,m)&&canHandle(h,m,"Detect")&&near(h));
  if(!hidden.length)return;
  const owner=await ownerOf(tx,c.campaign),{mode}=await access(tx,c);
  for(const h of hidden){
    if(h.by!==owner)continue;
    if(h.automatic.includes("Detect")&&handling(h.control,mode)!=="manual"){await handle(tx,c,h,m,"Detect");continue;}
    // The roll is made at once and stays secret. In Manual the G.O.D. answers without one.
    const event:Event={actor:identity(m),verb:"Detect",status:"Review"};
    const source=handling(h.control,mode)==="manual"?undefined:h.check??await perception(tx,c,h.by,m.id);
    if(source){
      const result=await secretCheck(tx,c,h.by,m,source,"Search for danger");
      event.roll=result.roll;
      event.status=result.status==="Found"?"Allowed":result.status==="Missed"?"Failed":"Review";
      if(result.status==="Found")grant(h.readers,m);
    }
    h.attempts.push(event);h.version++;
    await logEvent(tx,c,h.kind+" · "+h.name,"Detect · "+event.status+(event.roll?" · Roll "+event.roll:""),m.id);
  }
}
