import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {startFirearmPreparationInTransaction} from "@/features/tabletop-operations/firearm-readiness-service";
import {declareFirearmAttackInTransaction} from "@/features/tabletop-operations/firearm-attack-service";
import {linkPlayerCombatRulingOutcomeInTransaction} from "@/features/tabletop-operations/player-combat-ruling-service";
import {createActionDeclarationDraftInTransaction,lockActionDeclarationInTransaction,commitActionDeclarationInTransaction} from "@/features/tabletop-operations/action-declaration-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {readOpenDeclarationCheckpoint,finishDeclarationCheckpointChoiceInTransaction} from "@/features/tabletop-operations/declaration-checkpoint-service";
import {ensure,one,type Tx,type Context} from "@/features/tabletop-session/authority";
import {actor,ordinary,stepsIn,type Battle,type Entry,type Locked} from "./state";
import type {Planned} from "./source";
import {begin,seal,verify} from "./flow";
import {handle} from "./inventory";
import {carry} from "./deeds";
import {prepareSources} from "./source";
import {prepareContests} from "./grapple";
import {answered,planRoutes} from "./path-service";
import {planModes} from "./modes";
import {pendingId,persistClock,runtime} from "./clock";
import {ownDice,throwing} from "@/features/tabletop-multiplayer/dice";
import {hold} from "./dice";

export async function choose(tx:Tx,c:Context,b:Battle,d:Locked):Promise<Entry[]>{
  const remaining=ordinary(b);
  const held=!remaining.includes(d.actor);
  if(held&&d.pick.source==="pass"){
    ensure(!d.pick.use);
    return seal(b,d);
  }
  ensure(!held||stepsIn(b,d.actor),"That option is no longer available.");
  // Nothing of an escape waits for the G.O.D., so nobody could confirm its roll.
  if(d.pick.dice)await ownDice(tx,c,actor(b,d.actor),!!d.pick.use);
  // What costs nothing is done at once, and they still choose what to do with their turn.
  const free=b.offers.find(o=>o.id===d.pick.source&&o.actor===d.actor&&!o.cost);
  if(free?.deed){
    verify(b,d);
    ensure(!b.responding,"Finish the other decisions first.");
    b.offers=b.offers.filter(o=>o!==free);
    return [await carry(tx,c,b,d.actor,free.deed,free.label,free.reason,null)];
  }
  // Whoever steps in after a Hold doesn't wait for the others. Theirs comes first.
  const group=[...b.sealed,d];
  const pending=!held&&remaining.length>1;
  const queue=await prepareChoices(tx,c,b,pending?[d]:group);
  const mine=queue.find(q=>q.id===d.actor);
  ensure(!d.pick.dice||!mine||(mine.draft||mine.shot)&&mine.review.targetNumber!==null,"Nothing is rolled for that.");
  const immediate=queue.find(q=>q.handling&&q.review.cost===0);
  if(immediate?.handling){
    ensure(d.actor===immediate.id&&!b.responding);
    const result=await handle(tx,immediate.context,immediate.who,immediate.handling);
    ensure(!result);
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
    return [{summary:actor(b,d.actor).name+" · "+immediate.review.name,actors:[d.actor],evidence:immediate.review}];
  }
  const instant=queue.find(q=>q.preparation&&q.review.cost===0);
  if(instant?.preparation){
    ensure(instant.id===d.actor&&!b.responding,"Finish the other decisions before instant handling.");
    const result=await startFirearmPreparationInTransaction(tx,instant.context,instant.who,instant.preparation);
    ensure(result.status==="completed"&&!result.reused);
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
    return [{summary:actor(b,d.actor).name+" · "+instant.review.name,actors:[d.actor],evidence:{result,review:instant.review}}];
  }
  if(pending){
    if(d.review){b.sealed.push(d);return [];}
    return seal(b,d);
  }
  return startGroup(tx,c,b,group,queue);
}

// Every actor in a sealed group is rechecked against the original point
// and their own live membership. Preparing the draft spends nothing.
async function prepareChoices(tx:Tx,c:Context,b:Battle,group:Locked[]){
  await planRoutes(tx,c,b,group);
  await planModes(tx,c,b,group);
  await prepareContests(tx,c,b,group);
  return prepareSources(tx,c,{...b,sealed:[]},group);
}

// The last person being waited for has left. Begin what the others chose.
export async function reveal(tx:Tx,c:Context,b:Battle){
  const group=b.sealed;
  b.sealed=[];
  return startGroup(tx,c,b,group,await prepareChoices(tx,c,b,group));
}

async function startGroup(tx:Tx,c:Context,b:Battle,group:Locked[],queue:Planned[]):Promise<Entry[]>{
  const result:Entry[]=[];
  b.sealed=[];
  // Check the choices this module starts itself before the authored ones move
  // the clock: they were all made at the same point.
  const dice=(id:number)=>group.find(s=>s.actor===id)?.pick.dice;
  const local=group.filter(s=>!s.review).map(request=>({request,choice:verify(b,request)}));
  const earlier=b.engine.pendingActions.map(p=>p.id);
  const drafts=[];
  for(const q of queue){
    if(!q.draft)continue;
    const key=await createActionDeclarationDraftInTransaction(tx,q.context,q.who,q.draft);
    await lockActionDeclarationInTransaction(tx,q.context,q.who,key);
    drafts.push({...q,key});
  }
  for(const {handling,context,who,id,review} of queue){
    if(!handling)continue;
    const resultIds=await handle(tx,context,who,handling);
    ensure(resultIds);
    b.work.push({...resultIds,actor:id,source:"authored",label:review.name,gear:true,review});
    result.push({summary:actor(b,id).name+" began "+review.name,actors:[id],evidence:{review,...resultIds}});
  }
  for(const {preparation,context,who,id,review} of queue){
    if(!preparation)continue;
    const {preparationId,pendingActionId,reused}=await startFirearmPreparationInTransaction(tx,context,who,preparation);
    ensure(!reused&&pendingActionId);
    const {key}=await one<{key:number}>(tx,sql`select id as key from campaign_session_encounter_action_declaration
      where encounter_id=${b.encounter} and pending_action_id=${pendingActionId} and actor_character_id=${id}`);
    b.work.push({id:pendingActionId,actor:id,source:"authored",label:review.name,equipment:preparationId,review,declaration:key});
    result.push({summary:actor(b,id).name+" began "+review.name,actors:[id],evidence:{review,preparationId,pendingActionId}});
  }
  for(const {shot,context,who,id,review} of queue){
    if(!shot)continue;
    const {attackId,status}=await declareFirearmAttackInTransaction(tx,context,who,{...shot,idempotencyKey:randomUUID(),
      roll:await throwing(tx,c,actor(b,id),dice(id))});
    const row=await one<{action:number;declaration:number}>(tx,sql`select coalesce(aim_pending_action_id,trigger_pending_action_id) as action,
      coalesce(aim_declaration_id,trigger_declaration_id) as declaration from campaign_session_encounter_firearm_attack
      where encounter_id=${b.encounter} and id=${attackId} and actor_participant_id=${id}`);
    ensure(row.action&&row.declaration);
    const aim=status==="aiming",label=(aim?"Aim · ":"")+review.name;
    // While they aim nothing is rolled yet. Their own dice count once they fire.
    if(!aim)await hold(tx,c,b,actor(b,id),dice(id),{action:row.action});
    b.work.push({id:row.action,actor:id,source:"authored",label,shot:attackId,aim,review,declaration:row.declaration,...aim&&dice(id)?{dice:dice(id)}:{}});
    result.push({summary:actor(b,id).name+" began "+label,actors:[id],evidence:{review,attackId,...row}});
  }
  for(const {key,context,who,id,review,draft} of drafts){
    const action=await commitActionDeclarationInTransaction(tx,context,who,key,await throwing(tx,c,actor(b,id),dice(id)));
    await hold(tx,c,b,actor(b,id),dice(id),{action});
    if(review.approval&&draft.sourceKind==="weapon")await linkPlayerCombatRulingOutcomeInTransaction(tx,context,context.ownerUserId,review.approval,{declarationId:key});
    b.work.push({id:action,actor:id,label:review.name,source:"authored",review,declaration:key,cell:review.melee&&!review.others?actor(b,review.target).at:undefined});
    result.push({summary:actor(b,id).name+" began "+review.name,actors:[id],evidence:{review,action,key}});
  }
  if(b.costs)b.costs=b.costs.filter(r=>!group.some(p=>p.actor===r.actor));
  if(b.asks)b.asks=b.asks.filter(r=>!group.some(p=>p.actor===r.actor));
  if(b.distances)b.distances=b.distances.filter(r=>!group.some(p=>p.actor===r.actor));
  if(queue.length)b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  const before=b.engine;
  const ids=[];
  for(const {choice} of local)if(!["pass","hold"].includes(choice.source))ids.push(await pendingId(tx));
  result.push(...begin(b,local,ids,before.pendingActions.flatMap(p=>earlier.includes(p.id)?[]:[p.id])));
  // A response at a tied opportunity may already have opened the same
  // checkpoint. Hold, Pass and movement must finish it too, even if no
  // remaining player chose an authored source.
  const checkpoint=await readOpenDeclarationCheckpoint(tx,b.encounter);
  if(queue.length||checkpoint){
    const context=queue[0]?.context??await runtime(tx,c,b.encounter);
    if(local.length){
      ensure(checkpoint);
      await persistClock(tx,c,b,before);
      for(const {request} of local){
        const source=request.pick.source;
        await finishDeclarationCheckpointChoiceInTransaction(tx,checkpoint.id,{participantId:request.actor,
          kind:source==="hold"?"hold":source==="pass"?"pass":"action",declarationId:null,reactionId:null},context);
      }
    }
    ensure(!await readOpenDeclarationCheckpoint(tx,b.encounter),"Finish the simultaneous decisions first.");
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  }
  return [...await answered(tx,c,b),...result];
}
