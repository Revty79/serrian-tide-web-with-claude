import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {ensure,rows,type Tx,type Context} from "@/features/tabletop-session/authority";
import {changeCombatParticipationInTransaction,combatParticipationState,suspendCombatantInTransaction} from "@/features/tabletop-operations/combat-participation-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {runtime} from "./clock";
import {endWork} from "./contact";
import {reveal} from "./declare";
import {answered} from "./path-service";
import {abandonPendingInitiativeAction} from "@/features/tabletop-operations/initiative-runtime";
import {actor,adjust,aimedAt,initiative,ordinary,ready,settleFreeParticipants,type Battle,type Entry} from "./state";
import type {Order} from "./model";

/** Stopping an action by choice costs what was already spent on it and nothing
 * more (ruling 19). Mana, ammunition and finished steps stay used. */
export async function giveUp(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"giveUp"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  const span=b.engine.pendingActions.find(p=>p.actorCharacterId===a.id&&p.status==="active");
  const work=span&&b.work.find(w=>w.id===span.id);
  ensure(ready(a)&&span&&work,a.name+" isn't in the middle of anything.");
  if(work.declaration){
    await endWork(tx,c,b,work,true,"Given up by choice.");
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  }else{
    b.engine=abandonPendingInitiativeAction(b.engine,span.id);
    work.settled=true;
  }
  settleFreeParticipants(b);
  return [{summary:a.player&&!c.player?"The G.O.D. let "+a.name+" stop "+span.label+".":a.name+" gave up "+span.label+".",actors:[a.id],private:a.hidden,
    evidence:{action:span.id,spent:span.initiativeSpent,after:initiative(b,a.id).currentInitiative}}];
}

// The award an NPC leaves behind when they give up needs this record. It ends when they fight again.
async function participation(tx:Tx,b:Battle,id:number){
  const [member]=await rows<{local:unknown}>(tx,sql`select local_state_json as local from campaign_session_encounter_participant
    where encounter_id=${b.encounter} and character_id=${id}`);
  return combatParticipationState(member?.local);
}
async function surrender(tx:Tx,c:Context,b:Battle,id:number,operation:"surrender"|"arrive",reason:string){
  await changeCombatParticipationInTransaction(tx,b.encounter,{authority:"god-owner",userId:c.user},
    {participantId:id,operation,reason,requestKey:randomUUID(),expectedRevision:(await participation(tx,b,id)).revision});
}

/** Someone comes back, or an NPC who gave up fights again. */
export async function comeBack(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"return"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player);
  // Whoever gave up first and left afterwards still has that record.
  if(!(await participation(tx,b,a.id)).departed)return [adjust(b,o)];
  ensure(!a.unable,a.name+" can't act yet, so they can't come back.");
  await surrender(tx,c,b,a.id,"arrive",o.reason);
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  const entry=adjust(b,o);
  return [{...entry,summary:a.name+" fights again"}];
}

// Anyone can be taken out of the fight at any point, even while others are
// choosing or they cannot act themselves. Their unfinished work ends and is not
// refunded. What was already on its way to them waits for a G.O.D. ruling.
// An NPC who gives up stays where they are, so what is on its way still lands.
export async function depart(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"leave"|"yield"}>):Promise<Entry[]>{
  const a=actor(b,o.actor),leaves=o.op==="leave";
  ensure(!c.player&&!b.ended&&!a.absent&&!a.waiting,"Choose someone who is still in the fight.");
  // Creatures don't yield, and a Player decides for their own Character.
  ensure(leaves||a.id>0&&!a.player&&!a.yielded&&!a.unable,"Only an NPC who can still act can give up.");
  ensure(!b.conflict&&!b.rulings?.length,"Finish the open ruling first.");
  const open=b.work.filter(w=>w.actor===a.id&&!w.settled&&
    b.engine.pendingActions.some(p=>p.id===w.id&&["active","interrupted"].includes(p.status)));
  ensure(!open.some(w=>w.portion),"Resolve the shots they have already fired first.");
  const before=initiative(b,a.id).currentInitiative;
  // A sealed choice has spent nothing. The one they made goes with them, and
  // whoever had picked them as a target chooses again.
  const again=leaves?b.sealed.filter(s=>s.actor!==a.id&&aimedAt(s).includes(a.id)):[];
  const given=b.sealed.find(s=>s.actor===a.id);
  b.sealed=b.sealed.filter(s=>s!==given&&!again.includes(s));
  for(const w of open)if(w.declaration)await endWork(tx,c,b,w,false,o.reason);
  if(leaves){
    const context=await runtime(tx,c,b.encounter);
    await suspendCombatantInTransaction(tx,context,{authority:"god-owner",userId:context.ownerUserId},a.id,o.reason,true);
  }else await surrender(tx,c,b,a.id,"surrender",o.reason);
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  const entry=adjust(b,o);
  for(const w of open)w.settled=true;
  entry.evidence={command:o,before,after:initiative(b,a.id).currentInitiative,choice:given};
  const entries=[entry,...again.map(s=>({summary:actor(b,s.actor).name+" chooses again. Their target left.",
    actors:[s.actor],evidence:{choice:s},personal:true}))];
  // The others stay sealed until everyone still here has chosen.
  if(b.responding){
    b.responding.remaining=b.responding.remaining.filter(id=>id!==a.id);
    // Whoever left doesn't move out of a blow any more.
    if(leaves)b.responding.dodgers=b.responding.dodgers?.filter(d=>d.actor!==a.id);
    if(b.responding.remaining.some(id=>!b.sealed.some(s=>s.actor===id)))return entries;
  }else if(!b.sealed.length||ordinary(b).length)return entries;
  if(b.sealed.length)return [...entries,...await reveal(tx,c,b)];
  return [...entries,...await answered(tx,c,b)];
}
