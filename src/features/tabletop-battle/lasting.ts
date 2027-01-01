import "server-only";
import {sql} from "drizzle-orm";
import {modifierChange} from "@/features/mechanical-effects/summaries";
import type {RuntimeDuration,TemporaryModifierChannel} from "@/features/mechanical-effects/models";
import {addCreatureEffectInTransaction,endCreatureEffectInTransaction,type CreatureEffect,type CreatureEffects} from "@/features/tabletop-operations/creature-effects-service";
import {reconcileCombatRecoveryInTransaction} from "@/features/tabletop-operations/combat-spell-recovery-service";
import {addEncounterConditionInTransaction,addEncounterModifierInTransaction,endEncounterModifierInTransaction,loadInitiativeEngineInTransaction,
  resolveEncounterConditionInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {runtime} from "./clock";
import {syncConditions} from "./conditions";
import {actor,type Battle,type Entry} from "./state";
import {isRollChange,type LastingChange} from "./lasting-changes";
import type {Order} from "./model";

/** Something on a participant for now: a bonus, a penalty or a condition. */
export type Lasting={key:string;actor:number;name:string;from?:string;about:string;left:string};
type Row={id:number;actor:number;kind:"modifier"|"condition";name:string;source:string;given:string;about:string|null;channel:TemporaryModifierChannel|null;target:string|null;
  amount:number|null;skill:string|null;lasts:RuntimeDuration["kind"];counted:number|null;left:number|null;unit:RuntimeDuration["kind"]|null;linger:number};

const count=(n:number,unit:string)=>n+" more "+unit+(n===1?"":"s");
function remaining(kind:RuntimeDuration["kind"],left:number|null|undefined,linger?:number){
  if(kind==="scene")return "until the Scene ends";
  if(kind==="until-removed"||!left)return "until it is taken off";
  return count(left,kind==="combat-rounds"?"Round":"step")+(linger?", then "+count(linger,"step"):"");
}

/** Everything that is on the people in this fight, so nobody has to remember it. Worn gear is listed with the gear. */
export async function readLasting(tx:Tx,encounter:number):Promise<Lasting[]>{
  const people=await rows<Row>(tx,sql`select m.id,m.character_id actor,'modifier' kind,m.label as name,m.source_name as source,m.source_kind given,null::text about,m.modifier_channel channel,m.target_key target,m.amount,
      (select s.name from skill s where m.modifier_channel='skill' and 'skill:'||s.id=m.target_key) skill,
      m.duration_kind lasts,m.duration_value counted,b.remaining_value as left,b.duration_kind unit,coalesce(b.linger_steps,m.linger_steps) linger
    from campaign_character_active_modifier m join campaign_session_encounter_participant p on p.character_id=m.character_id and p.encounter_id=${encounter}
    left join campaign_session_effect_duration_binding b on b.modifier_id=m.id and b.status='active'
    where m.ended_at is null and not (m.source_kind='item' and m.duration_kind='until-removed')
    union all select d.id,d.character_id,'condition',d.name,d.source_name,d.source_kind,d.description,null,null,null,null,d.duration_kind,d.duration_value,b.remaining_value,b.duration_kind,coalesce(b.linger_steps,d.linger_steps)
    from campaign_character_active_condition d join campaign_session_encounter_participant p on p.character_id=d.character_id and p.encounter_id=${encounter}
    left join campaign_session_effect_duration_binding b on b.condition_id=d.id and b.status='active'
    where d.resolved_at is null and not (d.source_kind='item' and d.duration_kind='until-removed') order by 1`);
  const creatures=await rows<{actor:number;local:CreatureEffects|null}>(tx,sql`select character_id actor,jsonb_build_object('conditions',local_state_json->'conditions','modifiers',local_state_json->'modifiers') as local
    from campaign_session_encounter_participant where encounter_id=${encounter} and character_id<0 order by character_id`);
  const wild=(a:number,kind:"modifier"|"condition",list:CreatureEffect[]|null|undefined)=>(list??[]).flatMap((e,i)=>e.endedAt||e.expiredAt?[]:[{
    key:kind+":"+i,actor:a,name:e.kind==="modifier.apply"?e.label:e.name,from:e.sourceName,about:e.kind==="modifier.apply"?modifierChange(e):e.description,
    left:remaining(e.duration.kind,e.remainingValue??e.duration.value,e.duration.linger)}]);
  return [...people.map(r=>({key:r.kind+":"+r.id,actor:r.actor,name:r.name,from:r.given==="god"?undefined:r.source,
      about:r.channel?modifierChange({channel:r.channel,targetKey:r.target!,amount:r.amount!},r.skill??undefined):r.about??"",
      left:remaining(r.unit??r.lasts,r.left??r.counted,r.linger)})),
    ...creatures.flatMap(({actor,local})=>[...wild(actor,"modifier",local?.modifiers),...wild(actor,"condition",local?.conditions)])];
}

const where=(what:Exclude<LastingChange,"note">,movement:string):{channel:TemporaryModifierChannel;targetKey:string}=>
  isRollChange(what)?{channel:"roll",targetKey:what}:what==="movement"?{channel:what,targetKey:"movement:"+movement}:
    what==="damage"||what==="soak"||what==="initiative"?{channel:what,targetKey:"self"}:{channel:"attribute",targetKey:what};

/** The G.O.D. gives someone a bonus, a penalty or a condition, for as long as it lasts. */
export async function affect(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"affect"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&!a.absent&&!a.waiting&&a.unable!=="dead","Choose someone who is here.");
  const counted=o.lasts==="combat-rounds"||o.lasts==="combat-steps";
  ensure(counted===(o.times!==undefined),"Enter how many Rounds or steps it lasts.");
  ensure(o.what==="note"?!!o.note&&o.amount===undefined:o.amount!==undefined,o.what==="note"?"Describe what it does.":"Enter how much it adds or takes away.");
  const duration:RuntimeDuration={kind:o.lasts,...(counted?{value:o.times}:{})};
  ensure(!["initiative","movement","DEX"].includes(o.what)||!b.sealed.length&&!b.responding,"Finish the simultaneous choices before changing anyone's Initiative.");
  const context=await runtime(tx,c,b.encounter);
  const change=o.what==="note"?undefined:{...where(o.what,a.capacity.movementMode),amount:o.amount!};
  if(a.id<0)await addCreatureEffectInTransaction(tx,b.encounter,a.id,change?{kind:"modifier.apply",label:o.name,...change,duration}:{kind:"condition.apply",name:o.name,description:o.note!,duration});
  else if(change)await addEncounterModifierInTransaction(tx,context,c.user,{targetCharacterId:a.id,label:o.name,...change,duration});
  else await addEncounterConditionInTransaction(tx,context,c.user,{targetCharacterId:a.id,name:o.name,description:o.note!,duration});
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  return [{summary:a.name+" · "+o.name+" · "+(change?modifierChange(change):o.note)+" · "+remaining(o.lasts,o.times),actors:[a.id],evidence:o,private:a.hidden}];
}

export async function unaffect(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"unaffect"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player);
  const effect=(await readLasting(tx,b.encounter)).find(e=>e.actor===a.id&&e.key===o.effect);
  ensure(effect,"That has already ended.");
  const [kind,id]=[o.effect.split(":")[0],Number(o.effect.split(":")[1])];
  ensure(kind!=="modifier"||!b.sealed.length&&!b.responding,"Finish the simultaneous choices first.");
  const context=await runtime(tx,c,b.encounter);
  if(a.id<0)await endCreatureEffectInTransaction(tx,b.encounter,a.id,kind==="modifier"?"modifier.apply":"condition.apply",id,o.reason);
  else if(kind==="modifier")await endEncounterModifierInTransaction(tx,context,a.id,id,o.reason);
  else await resolveEncounterConditionInTransaction(tx,context,a.id,id,o.reason);
  // Without the condition, they may be able to wake up again.
  if(kind==="condition")await reconcileCombatRecoveryInTransaction(tx,context,a.id);
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  await syncConditions(tx,b);
  return [{summary:a.name+" · "+effect.name+" ended",actors:[a.id],evidence:{order:o,effect},private:a.hidden}];
}
