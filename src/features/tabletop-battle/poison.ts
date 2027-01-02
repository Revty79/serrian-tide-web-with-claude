import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {readIncomingEffectEncounterTargetInTransaction} from "@/features/incoming-effects/incoming-effect-target-service";
import {isPoison,poisonsAtWork} from "@/features/poison/poison";
import {readActivePoisons,readPoisonDefenses} from "@/features/poison/poison-service";
import {bindPeriodicHealthEffectInTransaction} from "@/features/tabletop-operations/duration-lifecycle-service";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {runtime} from "./clock";
import {actor,type Battle,type Entry} from "./state";
import type {Order} from "./model";

/** The G.O.D. poisons someone, for a venom whose effect nobody has written down
 * (ruling 29). The amount they give is what it does. Whatever might help against
 * it, and a poison that is already there, is named first instead of assumed. */
export async function poison(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"poison"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&!a.absent&&!a.waiting&&a.unable!=="dead","Choose someone who is here.");
  const context=await runtime(tx,c,b.encounter);
  if(!o.checked){
    const {interactionRules}=await readIncomingEffectEncounterTargetInTransaction(tx,context,a.id,false);
    const helps=[
      ...(interactionRules?.rules??[]).filter(r=>r.conditions.some(k=>k.kind==="damage-type"&&isPoison(k.damageType))).map(r=>r.name+("percentage" in r&&r.percentage?" "+r.percentage+"%":"")+"."),
      ...(await readPoisonDefenses(tx,a.id)).map(d=>d.name+": "+d.note)];
    const active=await readActivePoisons(tx,b.encounter,a.id);
    if(active.length)helps.push("Already poisoned by "+poisonsAtWork(active.map(p=>p.name))+". No rule says what a second poison does.");
    ensure(!helps.length,a.name+" · "+helps.join(" ")+" Set the damage with that in mind, then tick the box and send it again.");
  }
  const [person]=await rows<{kind:string}>(tx,sql`select coalesce(npc_kind,'race') as kind from campaign_character where id=${a.id}`);
  const key="poison:"+randomUUID();
  await bindPeriodicHealthEffectInTransaction(tx,{...context,roundNumber:b.engine.runtime.roundNumber,stepNumber:b.engine.runtime.stepNumber},{
    characterId:a.id,sourceKind:"god",sourceId:c.user,applicationKey:key,poison:o.name,effectKind:"health.damage",amount:o.amount,
    application:o.location===undefined?"full-body":"localized",hitLocationNumber:o.location??null,
    frequency:o.every,applications:o.times,firstApplication:o.first,npcKind:person?.kind??"creature"});
  return [{summary:a.name+" is poisoned · "+o.name,actors:[a.id],evidence:o,private:a.hidden}];
}

export async function cure(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"cure"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player);
  const [ended]=await rows<{poison:string}>(tx,sql`update campaign_session_periodic_health_effect set status='closed',completed_at=now(),updated_at=now(),close_reason=${o.reason}
    where id=${o.poison} and encounter_id=${b.encounter} and character_id=${a.id} and status='active' and poison is not null returning poison`);
  ensure(ended,"That poison has already ended.");
  return [{summary:a.name+" is no longer poisoned · "+ended.poison,actors:[a.id],evidence:o,private:a.hidden}];
}
