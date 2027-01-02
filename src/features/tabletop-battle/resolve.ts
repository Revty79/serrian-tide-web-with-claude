import "server-only";
import {sql} from "drizzle-orm";
import {manualPart} from "@/features/mechanical-effects/manual";
import {modifierChange} from "@/features/mechanical-effects/summaries";
import type {ConditionApplyEffect,ModifierApplyEffect} from "@/features/mechanical-effects/models";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {rollVisibility} from "@/features/tabletop-multiplayer/privacy";
import {openRolls} from "@/features/tabletop-multiplayer/reroll";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {resolveDeclaredDefensesIfReadyInTransaction,ruleOnDefenseInterventionInTransaction} from "@/features/tabletop-operations/defense-intervention-service";
import {generateActionEffectPlanInTransaction,readEachRoundInTransaction,applyRoutineCombatConsequencesInTransaction,ruleOrdinaryAttackConsequenceInTransaction,
  ruleIncomingActionEffectInTransaction,confirmActionEffectRulingInTransaction,declineActionEffectPlanInTransaction,withholdActionEffectsInTransaction,resolveManualActionEffectInTransaction} from "@/features/tabletop-operations/action-effect-plan-service";
import {commitFirearmAttackTriggerInTransaction,fireFirearmAttackInTransaction,finalizeFirearmAttackConsequencesInTransaction} from "@/features/tabletop-operations/firearm-attack-service";
import {actionWasStopped} from "@/features/tabletop-operations/action-effect-bridge";
import {reviveInTransaction} from "@/features/tabletop-operations/combat-spell-recovery-service";
import {readActiveManaInTransaction,spendActiveManaInTransaction} from "@/features/active-state/active-mana-service";
import type {Revival} from "@/features/tabletop-operations/combat-recovery-spells";
import {reconcileFirearmPreparationAfterResponderInTransaction} from "@/features/tabletop-operations/firearm-readiness-service";
import {controller} from "./source";
import {runtime} from "./clock";
import {endWork} from "./contact";
import {site} from "./admission";
import {areas} from "./magic";
import {sizeKey,stance} from "./landing";
import {ruleCondition,syncConditions} from "./conditions";
import {wearAfter} from "./wear";
import {actor,recognized,landingAreas,mayHaveEnded,ready,release,unresolved,waits,type Battle,type Entry,type Work} from "./state";
import {describeDelay,reached} from "./delay";
import {throwing} from "@/features/tabletop-multiplayer/dice";
import {hold} from "./dice";
import type {Order} from "./model";

async function effects(tx:Tx,b:Battle,plan:number){
  const result=await rows<{lasting:ModifierApplyEffect|ConditionApplyEffect|null;title:string|null;description:string|null;revival:Revival|null;choice:boolean;backlash:boolean;original:string|null;base:string|null;final:string|null;explanation:(string|{message?:string})[]|null;locations:{number:number;name:string;poolKey:string|null}[]|null;id:number;kind:string;status:string;target:number;amount:unknown;result:unknown;summary:string|null;reason:string;ordinary:boolean;location:number|null;supported:boolean}>(tx,sql`select id,effect_type kind,status,
    authored_value_json#>>'{incomingOriginalEffect,kind}' as original,
    authored_value_json#>>'{incomingOriginalEffect,amount}' as base,
    final_value_json#>>'{effect,amount}' as final,
    case when effect_type in ('modifier.apply','condition.apply') then coalesce(final_value_json,authored_value_json)->'effect' end as lasting,
    authored_value_json#>>'{effect,title}' as title,authored_value_json#>>'{effect,description}' as description,
    authored_value_json#>'{instruction,revival}' as revival,
    jsonb_exists(coalesce(authored_value_json,'{}'::jsonb),'allocationBoundaryKey') as choice,
    coalesce(authored_value_json#>>'{instruction,backlash}','')='true' as backlash,
    authored_value_json#>'{incomingEffectResolution,issues}' as explanation,
    target_participant_id target,applied_result_json->>'summary' summary,amendment_reason reason,
    effect_key=('ordinary-attack:target:'||target_participant_id) as ordinary,application_supported as supported,
    authored_value_json#>'{incomingEffectResolution,input,target,applicationLocations}' as locations,
    coalesce(final_value_json,authored_value_json)->'application'->'hitLocationNumber' as location,coalesce(final_value_json,calculated_value_json) amount,applied_result_json result
    from campaign_session_encounter_effect where plan_id=${plan} and encounter_id=${b.encounter} order by id`);
  return result.map(({locations,explanation,title,description,lasting,...e})=>({...e,
    // What a bonus, a penalty or a condition does, in words.
    change:lasting?lasting.kind==="modifier.apply"?modifierChange(lasting):lasting.description||lasting.name:undefined,
    waiting:e.status==="requires-god-ruling"||e.status==="approved"&&!e.supported,
    manual:e.kind==="manual"&&!e.original&&!e.revival?manualPart(title??"Something to do by hand",description??""):undefined,
    explanation:Array.isArray(explanation)?explanation.flatMap(v=>typeof v==="string"?[v]:typeof v?.message==="string"?[v.message]:[]):[],
    locations:locations?.filter(l=>!!l.poolKey).map(({number,name})=>({number,name}))??null}));
}
export const openRulings=(w:Work)=>w.plan?[]:w.away?.filter(t=>t.lands===undefined)??[];
/** Whether the casting of a Spell failed, or someone stopped it. One of several targets who defends doesn't stop it for the others. */
async function failed(tx:Tx,b:Battle,w:Work){
  const [cast]=await rows<{missed:boolean;defense:Record<string,unknown>|null}>(tx,sql`select d.defense_resolution_json as defense,exists(select 1 from campaign_session_roll r
      left join lateral (select mechanical_snapshot from campaign_session_roll_amendment a where a.roll_id=r.id and a.kind='correction' order by a.id desc limit 1) m on true
      where r.encounter_id=d.encounter_id and r.pending_action_id=d.pending_action_id and r.reaction_id is null and r.status='recorded'
        and not exists(select 1 from campaign_session_roll_amendment a where a.roll_id=r.id and a.kind='void')
        and coalesce(m.mechanical_snapshot,r.mechanical_snapshot)#>>'{resolution,succeeded}'='false') as missed
    from campaign_session_encounter_action_declaration d where d.id=${w.declaration} and d.encounter_id=${b.encounter}`);
  ensure(cast);
  return cast.missed||actionWasStopped(cast.defense)&&(w.review?.targets?.length??0)<2;
}
/** Spells land somewhere. Whether and how the surroundings change one is the G.O.D.'s decision (owner's ruling of January 1, 2027).
 * One with Environmental Dependency asks for it. What was said holds for its later Rounds. */
async function surroundings(tx:Tx,b:Battle,w:Work){
  if(w.plan||w.aim||!w.review?.targets||waits(b,w)||await failed(tx,b,w))return undefined;
  const about=w.review.terms?.surroundings;
  return {about:about?.about,now:w.around,asks:!!about&&!w.around};
}
export async function decisions(tx:Tx,b:Battle){
  const results=[];
  for(const w of unresolved(b)){
    const plan=w.plan;
    const areas=landingAreas(b,w);
    results.push({work:w.id,label:actor(b,w.actor).name+" · "+w.label+(w.again?" · Round "+(w.again.done+1)+" of the Spell":""),defense:w.defense,
      away:openRulings(w).map(({id})=>({id,name:actor(b,id).name})),areas:!areas.length?undefined:areas.map(g=>({...g,size:g.shape?.missing?b.sizes?.[sizeKey(g)]:undefined})),caster:w.actor,leaveOut:w.review?.leaveOut,add:w.review?.add,surroundings:await surroundings(tx,b,w),plan,effects:plan?await effects(tx,b,plan):[]});
  }
  return results;
}
/** The Spells that act each Round, for whoever can see their caster. */
export const going=(b:Battle)=>b.work.flatMap(w=>{
  if(!w.again)return w.stage==="released"&&!w.settled&&!w.plan&&mayHaveEnded(b,w)?
    [{work:w.id,caster:w.actor,label:actor(b,w.actor).name+" · "+w.label,due:true,asks:true,left:""}]:[];
  const {done,rounds,more=0,open}=w.again,due=!w.settled,left=rounds-done;
  return [{work:w.id,caster:w.actor,label:actor(b,w.actor).name+" · "+w.label,due,asks:due&&mayHaveEnded(b,w),
    left:left>0?left+" more "+(left===1?"Round":"Rounds"):open?"until the G.O.D. says it ends":rounds+more>done?"may linger, "+(rounds+more-done)+" more":"this is its last Round"}];
});
/** Delayed Spells that wait for their moment. Only the caster and the G.O.D. know about them. */
export const held=(b:Battle,viewer?:number)=>b.work.flatMap(w=>w.stage!=="waiting"||viewer&&viewer!==w.actor?[]:[{work:w.id,caster:w.actor,
  label:actor(b,w.actor).name+" · "+w.label,when:describeDelay(w.until!,b.engine.runtime.roundNumber),
  controls:viewer?ready(actor(b,w.actor)):b.ended||!actor(b,w.actor).player&&ready(actor(b,w.actor))}]);
/** The caster of a delayed Spell changes its moment, lets it go off now, or withdraws it. Mana never comes back (owner's ruling of January 1, 2027). */
export function setDelay(b:Battle,{actor:id,work,until}:Extract<Order,{op:"delay"}>,god:boolean):Entry[]{
  const w=b.work.find(w=>w.id===work&&w.actor===id&&w.stage==="waiting"),a=actor(b,id),{roundNumber,timelineInitiative}=b.engine.runtime;
  ensure(w,"That Spell isn't waiting any more.");
  // After the fight no more Rounds begin, so the G.O.D. can let go of what still waits.
  ensure(ready(a)||god&&b.ended,a.name+" can't change a Spell now.");
  const entry={actors:[id],personal:true,private:a.hidden,evidence:{was:w.until,until}},name=a.name+" · "+w.label+" · ";
  if(until==="withdraw"){
    w.stage="released";
    return [{...entry,summary:name+"withdrawn. No Mana comes back."}];
  }
  ensure(until==="now"||!b.ended,"The fight is over, so no more Rounds begin. Let it go off now, or withdraw it.");
  ensure(until==="now"||!reached(until,b.engine.runtime),"Choose a moment that is still to come.");
  w.until=until==="now"?{round:roundNumber,at:timelineInitiative}:until;
  return until==="now"?release(b):[{...entry,summary:name+"goes off "+describeDelay(until,roundNumber)+"."}];
}
/** The G.O.D. ends a Spell that acts each Round, or that still waits: it was countered, whoever it held is free, or its caster can't keep it up. */
export function endSpell(b:Battle,order:Extract<Order,{op:"endSpell"}>):Entry[]{
  const w=b.work.find(w=>w.id===order.work&&(w.again||w.stage==="waiting"||w.stage==="released"&&!w.settled));
  ensure(w&&(w.settled||!w.plan),"That Spell isn't going on, or its effects are still under review.");
  const secret=w.stage==="waiting";
  if(secret)w.stage="released";
  delete w.again;delete w.away;
  w.settled=true;
  return [{summary:actor(b,w.actor).name+" · "+w.label+" · has ended",actors:[w.actor],personal:secret,evidence:order}];
}
async function report(tx:Tx,c:Context,b:Battle,w:Work,status:string,reason?:string):Promise<Entry[]>{
  const result=w.plan&&await effects(tx,b,w.plan);
  const plan=w.plan;
  const done=status==="applied"||status==="declined";
  w.settled=done&&!w.portion;
  if(done&&w.portion){
    delete w.portion;
    delete w.plan;
  }
  if(done&&w.stage==="storing"){
    w.stage="waiting";
    delete w.plan;
  }else if(done&&w.again)w.again.done++;
  else if(status==="applied"&&!w.shot&&w.plan){
    const lasts=await readEachRoundInTransaction(tx,w.plan);
    const spell=lasts&&w.rounds?{rounds:w.rounds,groups:lasts.groups}:lasts;
    if(spell&&(spell.open||spell.rounds+(spell.more??0)>1))w.again={...spell,done:1};
  }
  // A roll that was corrected, or thrown again, is reported as it counts.
  const rolls=await rows(tx,sql`select r.id,coalesce((select (m.mechanical_snapshot#>>'{resolution,resultTotal}')::int from campaign_session_roll_amendment m
      where m.roll_id=r.id and m.kind='correction' order by m.id desc limit 1),r.result_total) as result,r.label from campaign_session_roll r
    where r.encounter_id=${b.encounter} and r.pending_action_id=${w.id} order by r.id`);
  const secret=w.stage==="waiting";
  return [{summary:actor(b,w.actor).name+" · "+w.label+" · "+(secret?"cast. It goes off "+describeDelay(w.until!,b.engine.runtime.roundNumber)+".":!done?"G.O.D. review needed":
    (result||[]).some(e=>e.backlash)?"failed, and struck back at its caster":status),
    personal:secret,actors:[w.actor],evidence:{review:w.review,declaration:w.declaration,plan,result,rolls,status,reason}},
    ...done&&plan?await wearAfter(tx,c,b,plan):[]];
}
export async function resolve(tx:Tx,c:Context,b:Battle,order:Extract<Order,{op:"resolve"|"incoming"|"ruleDefense"|"ruleAway"|"ruleEffect"|"ruleHit"|"revive"|"backlash"}>){
  ensure(!c.player);
  const ctx=await runtime(tx,c,b.encounter);
  const god={authority:"god-owner" as const,userId:c.user};
  const due=unresolved(b);
  ensure(due.length,"No actions are awaiting resolution.");
  const logs:Entry[]=[];
  if(order.op==="ruleDefense"){
    const w=due.find(w=>w.id===order.work);
    ensure(w&&w.defense&&w.defense.includes(order.reaction));
    await ruleOnDefenseInterventionInTransaction(tx,ctx,god,order.reaction,{disposition:order.success?"continue-modified":"continue",
      modifiedOutcome:order.success?"Defense stops impact. Keep elapsed time and any paid costs.":undefined,
      defenseSucceeded:order.success,reason:order.reason});
    // A paid action must still finish its effect plan. Preserve the first
    // comparison and the individual decisions. A stop prevents impact
    // without cancelling an already completed action or refunding it.
    const updated=await rows(tx,sql`update campaign_session_encounter_action_declaration d
      set defense_resolution_json=defense_resolution_json || jsonb_build_object(
        'tableRulings',coalesce(defense_resolution_json->'tableRulings','[]'::jsonb) || ${JSON.stringify([{...order,by:c.user}])}::jsonb,
        'originalActionDisposition',case when exists(select 1 from campaign_session_encounter_reaction r
          where r.encounter_id=d.encounter_id and r.pending_action_id=d.pending_action_id and r.status='needs-ruling')
          then 'awaiting-god-ruling'
          when ${order.success} or defense_resolution_json#>>'{objective,attackStopped}'='true'
            or defense_resolution_json->'tableRulings' @> '[{"success":true}]'::jsonb then 'stopped'
          else 'continue' end)
      where d.id=${w.declaration} and d.encounter_id=${b.encounter} and d.pending_action_id=${w.id}
        and d.defense_resolution_json->>'originalActionDisposition'='awaiting-god-ruling' returning id`);
    ensure(updated.length===1);
    w.defense=w.defense.filter(id=>id!==order.reaction);
    logs.push({summary:"G.O.D. resolved a defense.",actors:[w.actor],evidence:order});
  }else if(order.op==="ruleAway"){
    const w=due.find(w=>w.id===order.work);
    const target=w&&openRulings(w).find(t=>t.id===order.target);
    ensure(w&&target,"Check which target still needs a ruling.");
    Object.assign(target,{lands:order.lands,reason:order.reason});
    // Aiming at someone who has gone. The shot itself has not begun. Others who would be caught in it don't end it.
    if(w.aim&&!order.lands&&order.target===w.review?.target)await endWork(tx,c,b,w,false,order.reason);
    logs.push({summary:actor(b,w.actor).name+" · "+w.label+" · G.O.D. ruled on a target who left.",actors:[w.actor],
      evidence:{order,target:actor(b,order.target).name}});
  }else if(order.op==="incoming"){
    const w=due.find(w=>w.id===order.work);
    ensure(w?.plan&&w.declaration);
    const e=(await effects(tx,b,w.plan)).find(item=>item.id===order.effect&&!item.ordinary&&item.original);
    ensure(e?.waiting,"Check which incoming effect still needs a ruling.");
    ensure((order.decision==="damage"||order.decision==="healing")===(order.amount!==undefined),"Specify the amount for this ruling.");
    ensure(order.decision!=="location"||order.location!==undefined,"Choose a location to recheck.");
    if(order.location!==undefined)ensure(e.locations?.some(l=>l.number===order.location),"Choose an available location.");
    await ruleIncomingActionEffectInTransaction(tx,ctx,god,w.plan,e.id,{disposition:order.decision,amount:order.amount,
      hitLocationNumber:order.location,reason:order.reason});
    logs.push({summary:"G.O.D. reviewed the effect on "+actor(b,e.target).name,actors:[e.target],private:true,
      evidence:{prior:e,order,updated:await effects(tx,b,w.plan)}});
  }else if(order.op==="ruleHit"){
    const w=due.find(w=>w.id===order.work);
    ensure(w?.plan&&w.declaration);
    const entry=(await effects(tx,b,w.plan)).find(e=>e.id===order.effect&&e.ordinary);
    ensure(entry&&["calculated","requires-god-ruling","approved"].includes(entry.status),"That hit is no longer open for review.");
    await ruleOrdinaryAttackConsequenceInTransaction(tx,ctx,god,w.plan,{targetParticipantId:entry.target,
      hitLocationNumber:order.location,reason:order.reason,finalDamage:order.damage,injuryName:order.injury,
      defeated:order.defeated,defeatValueXp:order.xp});
    logs.push({summary:"G.O.D. reviewed the hit on "+actor(b,entry.target).name,actors:[entry.target],private:true,
      evidence:{prior:entry,order,updated:await effects(tx,b,w.plan)}});
  }else if(order.op==="revive"){
    const w=due.find(w=>w.id===order.work);
    const e=w?.plan&&(await effects(tx,b,w.plan)).find(e=>e.id===order.effect&&e.revival&&e.waiting);
    ensure(w?.plan&&e&&order.people.every(id=>!actor(b,id).absent&&!actor(b,id).waiting),"Choose someone who is here.");
    // What else the Spell does comes first.
    await confirmActionEffectRulingInTransaction(tx,ctx,god,w.plan,order.reason);
    await reviveInTransaction(tx,ctx,god,{planId:w.plan,effectId:e.id,people:order.people,rounds:order.rounds,reason:order.reason});
    await syncConditions(tx,b);
    w.rounds=order.rounds;
    const [row]=await rows<{status:string}>(tx,sql`select status from campaign_session_encounter_effect_plan where id=${w.plan}`);
    logs.push(...order.people.map(id=>({summary:actor(b,id).name+" · back to life with "+e.revival!.health+" Health"+(order.rounds?", for "+order.rounds+(order.rounds===1?" Round":" Rounds"):""),
      actors:[id],evidence:{order},private:actor(b,id).hidden})),...await report(tx,c,b,w,row.status,order.reason));
  }else if(order.op==="backlash"){
    const w=due.find(w=>w.id===order.work);
    const e=w?.plan&&(await effects(tx,b,w.plan)).find(e=>e.id===order.effect&&e.backlash&&e.manual&&e.waiting);
    ensure(w?.plan&&e,"That Backlash is already settled.");
    const a=actor(b,e.target),does:string[]=[];
    if(order.mana){
      // Everything they have left, in the kind of magic that they cast.
      const [{system}]=await rows<{system:string|null}>(tx,sql`select source_snapshot_json#>>'{authoredData,casting,caster,system}' as system from campaign_session_encounter_effect_plan where id=${w.plan}`);
      const pools=(await readActiveManaInTransaction(tx,a.id)).pools.filter(p=>p.currentMana>0&&(!system||p.system===system));
      for(const {system,currentMana:amount} of pools)await spendActiveManaInTransaction(tx,{characterId:a.id,system,amount});
      does.push("their Mana is gone");
    }
    if(order.out)does.push("they pass out");
    if(order.other)does.push(order.other.replace(/\.$/,""));
    ensure(does.length,"Say what it does to them.");
    await confirmActionEffectRulingInTransaction(tx,ctx,god,w.plan,order.reason);
    await resolveManualActionEffectInTransaction(tx,ctx,god,w.plan,e.id,does.join(", "),order.reason);
    const [row]=await rows<{status:string}>(tx,sql`select status from campaign_session_encounter_effect_plan where id=${w.plan}`);
    logs.push(...await report(tx,c,b,w,row.status,order.reason),{summary:a.name+" · Backlash: "+does.join(", ")+".",actors:[a.id],evidence:order,private:a.hidden});
    if(order.out&&!a.unable)logs.push(...await ruleCondition(tx,c,b,{op:"condition",actor:a.id,status:"incapacitated",treatment:"zero",reason:order.reason}));
  }else if(order.op==="ruleEffect"){
    const w=due.find(w=>w.id===order.work);
    ensure(w&&w.plan&&w.declaration);
    // Applying what is left accepts the place and the damage that each hit shows. Without them there is nothing to apply yet.
    if(order.decision!=="decline"&&!order.effect)for(const e of await effects(tx,b,w.plan)){
      if(!e.ordinary||!e.waiting)continue;
      ensure(e.final!==null&&e.location!==null&&e.locations?.length!==0,"Decide the hit on "+actor(b,e.target).name+" first: where it lands and how much damage it does.");
      await ruleOrdinaryAttackConsequenceInTransaction(tx,ctx,god,w.plan,{targetParticipantId:e.target,hitLocationNumber:e.location,
        finalDamage:Number(e.final),reason:order.reason,defeated:false});
    }
    if(order.decision==="decline"){
      await declineActionEffectPlanInTransaction(tx,ctx,god,w.plan,order.reason);
      logs.push(...await report(tx,c,b,w,"declined",order.reason));
    }else if(order.decision==="record"){
      // One part, or everything the G.O.D. carries out at the table. What the site can do itself comes first.
      ensure(!order.effect||order.outcome,"Write down what happened.");
      const failed=!order.effect&&await confirmActionEffectRulingInTransaction(tx,ctx,god,w.plan,order.reason)==="application-failed";
      const parts=order.effect?[order.effect]:failed?[]:(await effects(tx,b,w.plan)).filter(e=>e.manual&&e.waiting&&!e.choice).map(e=>e.id);
      for(const id of parts)await resolveManualActionEffectInTransaction(tx,ctx,god,w.plan,id,order.outcome??order.reason,order.reason);
      const [row]=await rows<{status:string}>(tx,sql`select status from campaign_session_encounter_effect_plan where id=${w.plan}`);
      logs.push(...await report(tx,c,b,w,row.status,order.reason));
    }else{
      logs.push(...await report(tx,c,b,w,await confirmActionEffectRulingInTransaction(tx,ctx,god,w.plan,order.reason),order.reason));
    }
  }else{
    const s=due.some(w=>!w.plan&&landingAreas(b,w).length)&&b.field?await site(tx,c,b.field):undefined;
    const grid=s&&{width:s.area.width,height:s.area.height,wrap:s.wrap,feet:s.field.feet};
    const selected=new Map(order.areas?.map(s=>[s.work,s.groups]));
    ensure(selected.size===(order.areas?.length??0)&&[...selected.keys()].every(id=>due.some(w=>w.id===id&&!w.plan&&landingAreas(b,w).length)));
    ensure(due.some(w=>!w.plan&&!w.defense?.length),"Resolve the outstanding rulings first.");
    ensure(!due.some(w=>openRulings(w).length),"Rule on the targets who left first.");
    const around=new Map(order.surroundings?.map(({work,...s})=>[work,s]));
    ensure(around.size===(order.surroundings?.length??0));
    for(const w of due){
      const place=around.has(w.id)||w.review?.terms?.surroundings?await surroundings(tx,b,w):undefined,said=around.get(w.id);
      ensure(!said||place&&(said.percent===100||said.reason),"Say what in the surroundings changes "+w.label+".");
      ensure(said||!place?.asks,"Say what the surroundings do to "+w.label+" first.");
      if(!said||(w.around?said.percent===w.around.percent&&said.reason===w.around.reason:said.percent===100&&!place!.asks))continue;
      w.around=said;
      logs.push({summary:actor(b,w.actor).name+" · "+w.label+" · The surroundings "+(said.percent===100?"change nothing":said.percent?"make it "+said.percent+"% as strong":"stop it")+(said.reason?". "+said.reason:"."),
        actors:[w.actor],evidence:{surroundings:said,about:w.review?.terms?.surroundings?.about}});
    }
    const open=(await openRolls(tx,c,b)).filter(r=>due.some(w=>w.id===r.work)),choosing=open.find(r=>r.second),typed=open.find(r=>r.typed);
    ensure(!choosing,choosing?.name+" is choosing between two rolls.");
    ensure(!typed,"Confirm the roll that "+typed?.name+" made with their own dice first.");
    for(const w of due){
      if(w.plan||w.defense?.length||w.aim||w.again||w.stage)continue;
      if(w.gear||w.equipment){
        await reconcileFirearmPreparationAfterResponderInTransaction(tx,w.declaration!,c.user);
        const [row]=await rows<{status:string;failure:string|null}>(tx,sql`select d.status,(select e.metadata->>'failure' from campaign_session_encounter_action_declaration_event e
          where e.declaration_id=d.id and e.event_kind='inventory-handling-invalidated' order by e.id desc limit 1) as failure from campaign_session_encounter_action_declaration d
          where d.id=${w.declaration} and d.pending_action_id=${w.id} and d.encounter_id=${b.encounter}`);
        // The Item is gone or can't be reached any more. The time is spent, and the fight goes on.
        const lost=row?.status==="cancelled"&&row.failure;
        ensure(lost||row?.status==="resolved","Review the inventory to complete this action.");
        w.settled=true;
        logs.push({summary:actor(b,w.actor).name+" · "+w.label+(lost?" · It can't be done any more.":" completed"),actors:[w.actor],evidence:lost?{failure:lost}:{preparation:w.equipment}});
        continue;
      }
      const span=w.portion&&b.engine.pendingActions.find(p=>p.id===w.id);
      const result=await resolveDeclaredDefensesIfReadyInTransaction(tx,ctx,god,w.declaration!,
        span?span.expectedCompletionInitiative+span.remainingInitiativeCost:undefined);
      if(result&&result.status!=="resolved"){
        const review=await rows<{id:number}>(tx,sql`select id from campaign_session_encounter_reaction
          where encounter_id=${b.encounter} and pending_action_id=${w.id} and status='needs-ruling'`);
        w.defense=review.map(row=>row.id);
        ensure(w.defense.length,"Resolve the missing response roll first.");
      }
      // Of several people it hits, each one that defends is out of it alone.
      const held=w.review?.others&&result?result.outcomes.filter(o=>o.status==="defense-stopped-attack").map(o=>o.reactionId):[];
      const saved=held.length?await rows<{id:number}>(tx,sql`select distinct protected_target_character_id id from campaign_session_encounter_reaction
        where encounter_id=${b.encounter} and id in ${held}`):[];
      // A player isn't told about anyone they don't know is there.
      const a=actor(b,w.actor),known=saved.filter(({id})=>!a.player||recognized(actor(b,id),a)).length;
      const told=(n:number)=>w.label+" · "+(n?n+" of them kept it off":result!.attackStopped&&!saved.length?"stopped":result!.status);
      if(result)logs.push({summary:told(known),actors:[w.actor],evidence:result});
      if(known<saved.length)logs.push({summary:told(saved.length),actors:[w.actor],private:true});
    }
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
    for(const w of due)if(!w.portion&&b.engine.pendingActions.some(p=>p.id===w.id&&p.status==="active"))w.blocked=true;
    if(!unresolved(b).some(w=>w.defense?.length)){
      // Calculate every same-point result before applying any injury. The
      // first casualty cannot invalidate a second independent commitment.
      const pending=unresolved(b).filter(w=>!w.plan&&!w.aim);
      for(const w of pending){
        if(w.shot){
          const a=actor(b,w.actor);
          const result=await fireFirearmAttackInTransaction(tx,ctx,controller(a,ctx.ownerUserId),w.shot,
            {method:"random",visibility:await rollVisibility(tx,c.session!,a)},true);
          ensure(!result.waitingForDefenseRolls,"Resolve the remaining responses first.");
          if(result.effectPlanId)w.plan=result.effectPlanId;
          else if(result.reused&&result.status==="fired-awaiting-timing")
            w.plan=await finalizeFirearmAttackConsequencesInTransaction(tx,ctx,c.user,w.shot);
          logs.push({summary:w.label+" · "+result.roundsConsumed+" fired",actors:[w.actor],evidence:result});
        }else{
          const later=waits(b,w);
          if(later&&!await failed(tx,b,w)){
            w.stage="storing";
            w.until=w.review!.delay;
          }
          const zones=landingAreas(b,w);
          // A delayed Spell that fails never reaches the places it was meant for.
          const inside=later?w.stage?{}:Object.fromEntries((w.review?.areas??[]).map(g=>[g.id,[]])):
            areas(b,w.actor,zones,selected.get(w.id)??zones.map(()=>({})),grid,w.review);
          w.plan=await generateActionEffectPlanInTransaction(tx,ctx,god,w.declaration!,undefined,inside,
            {stance:stance(b,w.actor,w.review),measured:w.review?.measured??{},surroundings:w.around},
            w.stage==="storing"?{portion:0,part:"stored"}:w.again?{portion:(w.stage?1:0)+w.again.done,part:"again"}:w.stage?{portion:1,part:"released"}:undefined);
          if(zones.length)logs.push({summary:w.label+" · In its area: "+([...new Set(Object.values(inside).flat())].map(id=>actor(b,id).name).join(", ")||"nobody")+".",
            actors:[w.actor],private:true,evidence:{areas:zones,inside}});
        }
      }
      for(const w of pending){
        if(!w.plan)continue;
        const missed=w.away?.filter(t=>t.lands===false)??[];
        if(missed.length)await withholdActionEffectsInTransaction(tx,ctx,god,w.plan,missed.map(t=>t.id),
          missed.map(t=>t.reason).join(" ").slice(0,600));
        const result=await applyRoutineCombatConsequencesInTransaction(tx,ctx,god,w.declaration!,w.plan);
        logs.push(...await report(tx,c,b,w,result.status));
      }
      for(const w of due.filter(w=>w.shot&&w.aim)){
        const a=actor(b,w.actor);
        const next=await commitFirearmAttackTriggerInTransaction(tx,ctx,controller(a,ctx.ownerUserId),w.shot!,
          await throwing(tx,c,a,w.dice));
        await hold(tx,c,b,a,w.dice,{action:next});
        const [declaration]=await rows<{id:number}>(tx,sql`select id from campaign_session_encounter_action_declaration
          where pending_action_id=${next} and encounter_id=${b.encounter}`);
        ensure(declaration&&w.review);
        w.settled=true;
        b.work.push({...w,dice:undefined,settled:false,id:next,aim:false,away:w.away?.map(({id})=>({id})),label:w.review.name,declaration:declaration.id});
        logs.push({summary:a.name+" finished aiming.",actors:[w.actor],evidence:{shot:w.shot,next}});
      }
    }
  }
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  return logs;
}
