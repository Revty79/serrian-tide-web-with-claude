import "server-only";
import {sql} from "drizzle-orm";
import {declareDefenseInterventionInTransaction,previewDefenseInterventionInTransaction,type DefenseDeclarationInput} from "@/features/tabletop-operations/defense-intervention-service";
import {readAbilityResponseChoicesInTransaction} from "@/features/tabletop-operations/ability-response-service";
import {readOpenDeclarationCheckpoint} from "@/features/tabletop-operations/declaration-checkpoint-service";
import {reconcileResponderOpportunityInTransaction} from "@/features/tabletop-operations/action-declaration-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {tooBusyToRespond} from "@/features/tabletop-operations/initiative-runtime";
import {readCharacterEquipmentStateInTransaction} from "@/features/items/equipment-state-service";
import {ensure,rows,type Tx,type Context} from "@/features/tabletop-session/authority";
import {openRolls} from "@/features/tabletop-multiplayer/reroll";
import {recognized,actor,initiative,rawMagic,ready,type Battle,type Entry} from "./state";
import {runtime} from "./clock";
import {creatureBody,records} from "./catalog";
import {freeHand} from "./hands";
import {limbOf} from "./unarmed";
import {readRaceAttackSourcesInTransaction} from "@/features/tabletop-operations/race-natural-attack-service";
import {index} from "@/features/tabletop-map/model";
import {site} from "./admission";
import {controller} from "./source";
import {casting,interruptedCaster} from "./casting";
import {ownDice,throwing} from "@/features/tabletop-multiplayer/dice";
import {hold} from "./dice";
import {answered,dodgeReach,planDodge} from "./path-service";
import type {Order} from "./model";

type Opportunity={id:number;responder:number;work:number;confirmation:boolean;at:number};
export async function windows(tx:Tx,b:Battle,c:Context){
  if(!b.work.some(w=>w.declaration&&!w.settled))return [];
  const pending=await rows<Opportunity>(tx,sql`select id,responder_character_id responder,pending_action_id work,
    requires_god_confirmation confirmation,reached_at_initiative as "at"
    from campaign_session_encounter_responder_opportunity where encounter_id=${b.encounter}
    and status='pending' and reaction_id is null order by id`);
  const board=pending.length&&b.field?await site(tx,c,b.field):undefined;
  const reached=pending.flatMap(o=>{
    if(b.responding&&!b.responding.remaining.includes(o.responder))return [];
    const span=b.engine.pendingActions.find(p=>p.id===o.work);
    if(!span||!["active","completed"].includes(span.status))return [];
    const p=initiative(b,o.responder);
    if(p.currentInitiative<b.engine.runtime.timelineInitiative&&span.status!=="completed")return [];
    const a=actor(b,o.responder),w=b.work.find(w=>w.id===o.work);
    if(!w?.review)return [];
    // Everyone that one attack hits defends themselves.
    const target=w.review.others?.includes(o.responder)?o.responder:w.contact??w.review.target;
    const blocked=tooBusyToRespond(b.engine.pendingActions,a.id,target===a.id)||!ready(a)||
      !["active","holding"].includes(p.participationStatus)||p.currentInitiative<=0;
    const attacker=actor(b,w.actor);
    const unseen=board&&(!attacker.at||!a.at||!board.vision(a.at,{id:a.id,owner:a.player??""}).has(index(attacker.at,board.area.width)));
    const uncertain=o.confirmation||unseen||!recognized(attacker,a)||target!==o.responder;
    return [{...o,target,opposes:b.oppose?.[o.id],attacker:w.actor,blocked,requiresReview:blocked||uncertain&&!b.aware?.includes(o.id)}];
  });
  return reached.map(o=>({...o,partner:o.target!==o.responder?reached.find(w=>w.work===o.work&&w.responder===o.target&&!w.requiresReview&&!w.opposes)?.id:undefined}));
}
export type Window=Awaited<ReturnType<typeof windows>>[number];

/** Without input, it changes what they can do next instead of answering. */
type Candidate={key:string;label:string;input?:DefenseDeclarationInput};
async function alternatives(tx:Tx,c:Context,b:Battle,response:Window){
  const base={opportunityId:response.id,protectedTargetCharacterId:response.target,...response.opposes?{opposesReactionId:response.opposes}:{}};
  const spell=await casting(tx,c,b,response.responder,response.id);
  const candidates:Candidate[]=[
    {key:"decline",label:spell?"No defense · keep casting":"No defense",input:{...base,reactionType:"no-reaction"}}
  ];
  const grant=b.interventions?.[response.id];
  if(grant?.actor===response.responder&&grant.input.protectedTargetCharacterId===response.target&&(grant.input.reactionType!=="tackle"||response.partner)){
    const {input}=grant;
    candidates.push({key:"approved",label:(input.reactionType==="tackle"?"Tackle":"Intervene")+" · "+input.manualLabel+
      (input.rollRequired?" · Roll "+input.manualTarget+" or higher":""),input});
  }
  if(response.target!==response.responder||b.work.find(w=>w.id===response.work)?.aim)return candidates;
  if(spell){
    if(spell.canRoll)candidates.push({key:"combat-casting",label:"Combat Casting · Roll "+spell.target+" or higher"});
    // Raw magic that takes their life isn't the player's to stop.
    if(!spell.canDefend)return actor(b,response.responder).player&&rawMagic(b,response.responder)?candidates:[...candidates,{key:"stop-casting",label:"Give up "+spell.work.label+" to defend"}];
  }
  candidates.push({key:"dodge",label:"Dodge",input:{...base,reactionType:"dodge"}});
  const a=actor(b,response.responder),saved=a.capacity.sourceKind==="creature-npc"&&a.id>0;
  // Nobody stops an arrow or a Spell with a hand, a leg or their teeth.
  const close=!!b.work.find(w=>w.id===response.work)?.review?.melee;
  if(a.id>0&&!saved){
    const gear=await readCharacterEquipmentStateInTransaction(tx,response.responder);
    for(const w of gear.wieldedWeapons)for(const reactionType of ["block","parry"] as const){
      candidates.push({key:reactionType+"-"+w.ownershipKey,label:(reactionType==="block"?"Block":"Parry")+" · "+w.itemName,
        input:{...base,reactionType,itemId:w.itemId,instanceId:w.instanceId}});
    }
    // Without a weapon: one arm that is free, one leg, and whatever their body has of its own.
    const offered=new Set<string>(),hand=close&&await freeHand(tx,b,a);
    for(const s of close?await readRaceAttackSourcesInTransaction(tx,await runtime(tx,c,b.encounter),a.id):[]){
      const limb=limbOf(s.definition.key),name=limb?limb==="arm"?"bare hand":"leg":s.definition.attackName;
      if(s.unavailable||offered.has(name)||limb==="arm"&&!hand)continue;
      offered.add(name);
      for(const reactionType of ["block","parry"] as const)candidates.push({key:reactionType+"-"+s.definition.key,label:(reactionType==="block"?"Block":"Parry")+" · "+name,
        input:{...base,reactionType,sourceRef:s.ref}});
    }
  }else{
    const body=await creatureBody(tx,b.encounter,a.id),written=records(body?.defenses).map(d=>String(d.defenseType).toLowerCase());
    for(const attack of records(body?.attacks))for(const reactionType of ["block","parry"] as const)
      if(close||written.includes(reactionType))candidates.push({key:reactionType+"-"+attack.canonicalId,label:(reactionType==="block"?"Block":"Parry")+" · "+attack.attackName,
        input:{...base,reactionType,sourceRef:String(attack.canonicalId)}});
  }
  if(spell)for(const item of candidates)if(item.key!=="decline"&&item.key!=="approved"&&item.input){
    item.label+=" · keep casting"+(spell.bonus[0]?" · +"+spell.bonus[0].magnitude+"%":"");
    item.input={...item.input,explicitModifiers:spell.bonus};
  }
  return candidates;
}

export async function prepareResponses(tx:Tx,c:Context,b:Battle,response:Window){
  const context=await runtime(tx,c,b.encounter);
  const who=controller(actor(b,response.responder),context.ownerUserId);
  const choices=[];
  const candidates=await alternatives(tx,c,b,response);
  const busy=tooBusyToRespond(b.engine.pendingActions,response.responder,false);
  const abilities=response.opposes||busy?[]:await readAbilityResponseChoicesInTransaction(tx,context,who,response.responder,response.id);
  for(const ability of abilities){
    if(ability.status==="unavailable")continue;
    candidates.push({label:ability.name,key:"react-"+ability.kind+"-"+ability.ref,input:{opportunityId:response.id,
      protectedTargetCharacterId:response.target,reactionType:"intervention",intendedMechanicalPurpose:ability.name,
      sourceKind:ability.kind,sourceRef:ability.ref,derivedAbilityId:ability.kind==="derived-ability"?Number(ability.ref.split(":")[1]):undefined}});
  }
  for(const item of candidates){
    if(!item.input){
      choices.push({...item,cost:0,rolls:item.key==="combat-casting"});
      continue;
    }
    try{
      const checked=await previewDefenseInterventionInTransaction(tx,context,who,item.input);
      choices.push({...item,cost:checked.initiativeCost,rolls:checked.rollRequired});
    }catch(error){
      if(item.key==="decline"||!(error instanceof Error)||"query" in error)throw error;
      // An incomplete or unavailable defense is never a free roll.
    }
  }
  return {context,who,choices,reach:choices.some(({key})=>key==="dodge")?await dodgeReach(tx,c,b,response.responder):undefined};
}

/** Someone who isn't aimed at. Whether they can step in is for the G.O.D. to say. */
export function bystander(w:Window){return w.target!==w.responder&&w.requiresReview&&!w.opposes;}

export async function nobodyElse(tx:Tx,c:Context,b:Battle,pending:Window[]):Promise<Entry[]>{
  const others=pending.filter(bystander);
  ensure(!c.player&&others.length,"Nobody else is waiting to step in.");
  const ctx=await runtime(tx,c,b.encounter);
  for(const w of others)await reconcileResponderOpportunityInTransaction(tx,ctx,{authority:"god-owner",userId:c.user},w.id,{decision:"ineligible",reason:"Nobody else steps in."});
  const actors=[...new Set(others.map(w=>w.responder))];
  return [{summary:"Nobody else steps in: "+actors.map(id=>actor(b,id).name).join(", ")+".",actors,evidence:{op:"nobodyElse",opportunities:others.map(w=>w.id)},private:true}];
}

export async function answer(tx:Tx,c:Context,b:Battle,pending:Window[],o:Extract<Order,{op:"awareness"|"respond"}>):Promise<Entry[]>{
  const window=pending.find(w=>w.id===o.opportunity);
  ensure(window,"That response has already closed.");
  const a=actor(b,window.responder);
  if(o.op==="awareness"){
    ensure(!c.player&&!window.opposes&&(!o.allow||!window.blocked));
    const ctx=await runtime(tx,c,b.encounter);
    await reconcileResponderOpportunityInTransaction(tx,ctx,{authority:"god-owner",userId:c.user},o.opportunity,
      o.allow?{decision:"allow"}:{decision:"ineligible",reason:o.reason});
    if(o.allow)(b.aware??=[]).push(o.opportunity);
    return [{summary:a.name+(o.allow?" can respond.":" is ineligible to respond."),actors:[a.id],evidence:o,private:true}];
  }
  ensure(a.id===o.actor&&!window.requiresReview&&(a.player?c.player===a.id&&a.player===c.user:!c.player));
  const earlier=b.casting?.[window.id]?(await openRolls(tx,c,b)).find(r=>r.window===window.id):undefined;
  ensure(!earlier?.second,"Choose which roll to keep first.");
  ensure(!earlier?.typed,"The G.O.D. confirms the Combat Casting roll first.");
  const {context,who,choices}=await prepareResponses(tx,c,b,window);
  const choice=choices.find(item=>item.key===o.choice);
  ensure(choice,"That response is no longer available.");
  if(o.path){
    ensure(choice.key==="dodge","Only a Dodge lets them move.");
    await planDodge(tx,c,b,a.id,o.path);
  }
  ensure(!o.dice||choice.rolls,"Nothing is rolled for that.");
  if(o.dice)await ownDice(tx,c,a);
  if(!choice.input)return interruptedCaster(tx,c,b,a.id,window.id,choice.key as "stop-casting"|"combat-casting",o.dice);
  const before=initiative(b,a.id).currentInitiative;
  const reaction=await declareDefenseInterventionInTransaction(tx,context,who,choice.input,await throwing(tx,c,a,o.dice));
  await hold(tx,c,b,a,o.dice,{reaction});
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  if(choice.input.reactionType==="tackle"){
    ensure(window.partner,"A Tackle needs an open response for the target.");
    (b.oppose??={})[window.partner]=reaction;
  }
  if(b.casting)delete b.casting[window.id];
  if(b.oppose)delete b.oppose[window.id];
  if(b.interventions)delete b.interventions[window.id];
  const dodgers=[...b.responding?.dodgers??[],...o.path?[{actor:a.id,work:window.work,path:o.path}]:[]];
  const events=[...b.responding?.events??[],{summary:a.name+" · "+choice.label,actors:[a.id],
    evidence:{reaction,before,after:initiative(b,a.id).currentInitiative,cost:choice.cost}}];
  const checkpoint=await readOpenDeclarationCheckpoint(tx,b.encounter);
  if(checkpoint){
    const remaining=checkpoint.participantIdsJson.filter(id=>!checkpoint.choicesJson.some(e=>e.participantId===id));
    b.responding={remaining,events,dodgers,prior:{...b.responding?.prior,[a.id]:before}};
    return [];
  }
  b.responding={remaining:[],events,dodgers,prior:{}};
  return answered(tx,c,b);
}

export async function permit(tx:Tx,c:Context,b:Battle,pending:Window[],o:Extract<Order,{op:"permit"}>):Promise<Entry[]>{
  const window=pending.find(w=>w.id===o.opportunity);
  ensure(window&&!window.blocked&&!window.requiresReview&&!c.player&&window.target!==window.responder,
    "Confirm that this participant can intervene first.");
  const entry=actor(b,window.responder);
  const w=b.work.find(w=>w.id===window.work);
  ensure(w&&!w.aim&&w.review&&!w.review.others&&!w.review.areas?.length&&w.review.targets?.length!==0);
  const target=actor(b,window.target);
  ensure(!target.absent&&!target.waiting);
  const tackle=o.mode==="tackle";
  ensure(!tackle||window.partner,"A Tackle needs an open response for the target.");
  ensure(tackle?o.target!==undefined&&o.cost===undefined:o.cost!==undefined);
  const input:DefenseDeclarationInput={opportunityId:window.id,protectedTargetCharacterId:window.target,
    reactionType:o.mode,manualLabel:o.label,sourceKind:"manual",intendedMechanicalPurpose:o.label,
    godApprovalReason:o.reason,rollRequired:o.target!==undefined,manualTarget:o.target??null,initiativeCost:tackle?3:o.cost!};
  const context=await runtime(tx,c,b.encounter);
  const who={authority:"god-owner" as const,userId:c.user};
  ensure(who.userId===context.ownerUserId);
  (b.interventions??={})[window.id]={actor:entry.id,input};
  return [{actors:[entry.id],private:true,summary:"G.O.D. offered an intervention to "+entry.name,evidence:{input}}];
}
