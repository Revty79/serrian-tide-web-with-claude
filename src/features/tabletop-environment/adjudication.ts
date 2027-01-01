import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {ensure,notify,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {cancelCalledCheckInTransaction,issueCalledCheckInTransaction,readGodCalledCheckWorkspaceInTransaction} from "@/features/tabletop-operations/called-check-service";
import {includes,type Audience,type PendingEvent,type Scene} from "@/features/tabletop-interaction/model";
import {access,logEvent} from "@/features/tabletop-interaction/records";
import type {Point,Room} from "@/features/tabletop-map/model";
import {secretCheck} from "./detection";
import {grant,identity,known,overlap} from "./hazard-policy";
import type {Hazard,Order} from "./hazard-model";

/** What a Character notices danger with: their own Perception, or Wisdom without it.
 * Nothing when they have it in more than one way, so the G.O.D. decides. */
export async function perception(tx:Tx,c:Context,by:string,character:number):Promise<Hazard["check"]>{
  ensure(c.session);
  const trained=await rows<{id:number}>(tx,sql`select a.skill_id id from campaign_character_skill_allocation a
    join skill k on k.id=a.skill_id where a.character_id=${character} and (a.points>0 or a.special_ability_granted)
      and k.archived_at is null and lower(trim(k.name))='perception'`);
  if(!trained.length)return {kind:"attribute",attributeKey:"WIS"};
  const {skillPaths}=await readGodCalledCheckWorkspaceInTransaction(tx,c.session,by);
  const paths=skillPaths.filter(p=>p.valid&&trained.some(s=>s.id===p.endpointSkillId));
  if(paths.length!==1)return;
  return {kind:"skill",endpointSkillId:paths[0].endpointSkillId,rootToEndpointSkillIds:[...paths[0].rootToEndpointSkillIds]};
}

/** Holds a Character until the G.O.D. decides. The same source and cause wait only once for each of them. */
export async function queue(tx:Tx,c:Context,data:Scene,h:Hazard,who:Audience,at:Point,trigger:PendingEvent["trigger"],
  more:Pick<PendingEvent,"destination"|"encounter"|"roll">={}){
  ensure(h.field);
  const events=data.events??=[];
  if(events.some(e=>e.hazard===h.id&&e.trigger===trigger&&includes([e.actor],who)))return;
  events.push({id:randomUUID(),hazard:h.id,actor:identity(who),map:h.field.map,at:{x:at.x,y:at.y},trigger,...more});
  await notify(tx,c,[],true);
}

export type Step={from:Point;to:Point;width?:number;height?:number;destination?:Point;encounter?:number};
const size=({width=1,height=1}:{width?:number;height?:number})=>({width,height});

/** Tests someone's senses before they step into danger, once for each source, and only if the G.O.D. wants it.
 * A legal step has already been checked, so a page that only refreshes never causes a roll. */
export async function warnBeforeEntry(tx:Tx,c:Context,data:Scene,who:Audience,map:string,step:Step){
  const near=(data.hazards??[]).filter(h=>h.field?.map===map&&h.state==="Armed"&&h.trigger==="entry"&&!known(h,who)
    &&!includes(h.noticed??[],who)&&!includes(h.bypassed,who)&&overlap(h,step.to,size(step))&&!overlap(h,step.from,size(step)));
  if(!near.length||!(await access(tx,c)).passive)return {checked:false,stop:false};
  let stop=false;
  for(const h of near){
    const source=await perception(tx,c,h.by,who.id);
    const result=source&&await secretCheck(tx,c,h.by,who,source,"Notice danger");
    grant(h.noticed??=[],who);
    if(result?.status==="Missed")continue;
    await queue(tx,c,data,h,who,step.to,"warning",{destination:step.destination,encounter:step.encounter,roll:result?.roll});
    stop=true;
  }
  return {checked:true,stop};
}

/** Nothing here moves anyone. A released Character walks on by themselves, one legal step at a time. */
export async function adjudicate(tx:Tx,c:Context,data:Scene,o:Extract<Order,{op:"adjudicate"}>,party:Audience[],room:Room|undefined,
  setOff:(h:Hazard)=>Promise<void>){
  ensure(!c.player&&c.session&&c.scene);
  const {sessionId,sceneId}={sessionId:c.session,sceneId:c.scene};
  const event=data.events?.find(e=>e.id===o.event);
  ensure(event,"This decision was already made.");
  const h=data.hazards?.find(h=>h.id===event.hazard);
  ensure(h);
  const m=party.find(m=>includes([m],event.actor));
  if(o.choice==="roll"){
    ensure(m&&o.check&&!event.batch,"Choose what to roll. Only one check can be open for this decision.");
    event.batch=await issueCalledCheckInTransaction(tx,c.user,{sessionId,sceneId,source:o.check,purpose:o.reason,
      visibility:"private",recipientScope:"one",recipientCharacterIds:[m.id],idempotencyKey:"event-"+event.id});
    return "Private check requested. Review the result before you decide.";
  }
  if(o.choice==="reveal"||o.choice==="reaction"){
    ensure(m);
    if(o.choice==="reveal")grant(h.readers,m);
    else event.reaction=true;
    data.replies=[...(data.replies??[]).filter(r=>r.actor.id!==m.id),{actor:identity(m),note:o.reason}];
    await notify(tx,c,[m.id]);
    return o.choice==="reveal"?"Shared with this Character only.":"Waiting for their answer in chat.";
  }
  const [waiting]=event.batch?await rows<{id:number}>(tx,sql`select id from campaign_session_called_check_request
    where batch_id=${event.batch} and status='pending'`):[];
  if(o.choice==="resolve"||o.choice==="modify"){
    ensure(event.trigger==="entry"||event.trigger==="activate","Its effect is done or hasn’t begun. Release or cancel the movement.");
    ensure(h.state==="Armed","The source changed. Dismiss this decision.");
    ensure(!waiting,"Wait for the check you asked for, or cancel the movement.");
    const {damage}=h;
    if(o.choice==="modify")h.damage=o.damage;
    await setOff(h);
    h.damage=damage;
    // It has now reached everyone in the area, so the others who came in with them only wait to be released.
    for(const e of data.events??[])if(e!==event&&e.hazard===h.id&&e.trigger==="entry")e.trigger="applied";
  }else if(waiting)await cancelCalledCheckInTransaction(tx,c.user,waiting.id,"The G.O.D. decided without it.");
  data.events=data.events?.filter(e=>e!==event);
  data.resume=data.resume?.filter(r=>r.actor.id!==event.actor.id);
  const at=m&&room?.locations[m.id];
  if(at&&at.owner===m.owner&&event.destination&&o.choice!=="cancel"&&o.choice!=="dismiss")
    (data.resume??=[]).push({actor:identity(m),map:event.map,to:event.destination,step:at.step});
  await logEvent(tx,c,"Decision · "+h.name,o.choice+" · "+o.reason,m?.id);
  await notify(tx,c,m?[m.id]:[],!m);
  return "Decision saved.";
}
