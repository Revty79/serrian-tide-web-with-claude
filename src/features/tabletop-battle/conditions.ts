import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {ensure,rows,type Tx,type Context} from "@/features/tabletop-session/authority";
import {combatConditionState,lostInitiative,mayWake} from "@/features/tabletop-operations/combat-condition-state";
import {ruleCombatConditionInTransaction} from "@/features/tabletop-operations/combat-condition-service";
import {reviewCombatHealthInTransaction} from "@/features/tabletop-operations/combat-damage-outcome-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {resolveInitiativeCapacityInTransaction} from "@/features/tabletop-operations/initiative-capacity-service";
import {setInitiativeParticipationStatus} from "@/features/tabletop-operations/initiative-runtime";
import {resolvePercentileCheck} from "@/features/tabletop-operations/percentile-resolution";
import {recoverBalance} from "@/features/tabletop-operations/round-continuity";
import {persistClock,runtime} from "./clock";
import {roll} from "./rolls";
import {actor,initiative,type Actor,type Battle,type Entry} from "./state";
import type {Order} from "./model";

// The relational encounter owns incapacitation, including effects that
// mature during a clock transition after the Scene marker was written.
export async function syncConditions(tx:Tx,b:Battle){
  const facts=await rows<{id:number;local:unknown}>(tx,sql`select character_id id,
    jsonb_build_object('combatCondition',local_state_json->'combatCondition','defeat',local_state_json->'defeat') as local
    from campaign_session_encounter_participant where encounter_id=${b.encounter}`);
  for(const {id,local} of facts){
    const a=b.actors.find(p=>p.id===id);
    if(!a)continue;
    const condition=combatConditionState(local);
    delete a.mayWake;
    if(condition.status==="able"){delete a.unable;continue;}
    a.unable=condition.status;
    if(mayWake(local))a.mayWake=true;
    delete a.disposition;
    if(a.frozen?.action)delete a.frozen.action;
    for(const other of b.actors)if(other.heldBy===id)delete other.heldBy;
  }
  return facts;
}

// Whatever hurt them, nobody fights on with Health that has given out. The
// log says so to the table. A hidden participant's fall stays with the G.O.D.
export async function reviewHealth(tx:Tx,c:Context,b:Battle):Promise<Entry[]>{
  const changed=await reviewCombatHealthInTransaction(tx,await runtime(tx,c,b.encounter));
  if(!changed.length)return [];
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  await syncConditions(tx,b);
  return changed.map(({participantId,status,reason})=>{
    const a=actor(b,participantId);
    return {summary:a.name+" · "+(status==="limb"||status==="alive"?reason:status),actors:[a.id],evidence:{status,reason},private:a.hidden};
  });
}

/** Whoever came round during this command goes on with half their normal
 * Initiative, once a Round (ruling 10). Someone whose Initiative the G.O.D.
 * kept, in the Round it was given, still has it and gets nothing on top. */
export async function wake(tx:Tx,c:Context,b:Battle,asleep:readonly number[],alive:readonly number[]=[]):Promise<Entry[]>{
  if(!asleep.length)return [];
  const facts=await syncConditions(tx,b);
  const before=structuredClone(b.engine);
  const entries:Entry[]=[];
  for(const id of asleep){
    const a=actor(b,id);
    if(a.unable||a.absent||a.waiting)continue;
    if(a.frozen||a.yielded){b.engine=setInitiativeParticipationStatus(b.engine,id,"suspended");continue;}
    if(b.ended)continue;
    const kept=b.allocated.includes(id)&&!lostInitiative(facts.find(f=>f.id===id)?.local);
    const recovered=recoverBalance({...b.engine,participants:b.engine.participants.map(p=>
      p.characterId===id?{...p,participationStatus:"suspended" as const}:p)},id,kept,b.grants);
    b.engine=recovered.engine;
    if(recovered.grant)b.grants.push(recovered.grant);
    entries.push({summary:a.name+(alive.includes(id)?" can act again":" is conscious again")+(recovered.grant?.amount?" · +"+recovered.grant.amount+" Initiative":""),
      actors:[id],evidence:{grant:recovered.grant,after:initiative(b,id).currentInitiative},private:a.hidden});
  }
  await persistClock(tx,c,b,before);
  return entries;
}

/** The recovery roll. No ruling names its Attribute or Skill, so the G.O.D.
 * gives the number to reach. Without one, the G.O.D. simply wakes them. */
export async function ruleWake(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"wake"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&a.mayWake&&!a.absent&&!a.waiting,"Something still keeps them unconscious.");
  const entries:Entry[]=[];
  if(o.target!==undefined){
    const record=await roll(tx,c,b,a.id,"Recovery",o.target);
    const result=resolvePercentileCheck({originalTarget:o.target,resultTotal:record.resultTotal});
    entries.push({actors:[a.id],summary:a.name+" rolled "+result.resultTotal+" to wake up"+(result.succeeded?".":" and stays unconscious."),
      evidence:{record,result},private:a.hidden});
    if(!result.succeeded)return entries;
  }
  return [...entries,...await ruleCondition(tx,c,b,{op:"condition",actor:a.id,status:"able",
    reason:o.target===undefined?"The G.O.D. decided that they wake up.":"The recovery roll succeeded."})];
}

export async function movement(tx:Tx,c:Context,a:Actor,b:Battle){
  if(a.ruling||a.waiting)return a.capacity;
  const p=initiative(b,a.id);
  return resolveInitiativeCapacityInTransaction(tx,a.id,c.campaign,p.movementMode);
}

export async function ruleCondition(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"condition"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&!a.absent&&!a.waiting);
  const member=(await syncConditions(tx,b)).find(p=>p.id===a.id);
  ensure(member);
  const previous=combatConditionState(member.local);
  ensure(previous.status!==o.status&&previous.status!=="dead"&&previous.status!=="defeated",
    "Death or defeat requires source-linked recovery. Check the character’s current condition.");
  ensure(o.status==="incapacitated"?o.treatment!==undefined:o.treatment===undefined);
  const before=initiative(b,a.id).currentInitiative;
  const ruling=await ruleCombatConditionInTransaction(tx,b.encounter,{authority:"god-owner",userId:c.user},{
    participantId:a.id,expectedRevision:previous.revision,status:o.status,reason:o.reason,
    requestKey:randomUUID(),initiativeTreatment:o.treatment});
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  await syncConditions(tx,b);
  if(!a.unable&&!a.frozen&&!a.yielded)b.engine=setInitiativeParticipationStatus(b.engine,a.id,"active");
  return [{actors:[a.id],summary:a.name+" · "+ruling.status,evidence:{before,after:initiative(b,a.id).currentInitiative,previous,ruling}}];
}
