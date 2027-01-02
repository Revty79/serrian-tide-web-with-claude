import * as clock from "@/features/tabletop-operations/initiative-runtime";
import {beginRound, suspend, recoverBalance, type Grant} from "@/features/tabletop-operations/round-continuity";
import type {ResolvedInitiativeCapacity} from "@/features/tabletop-operations/initiative-capacity-service";
import type {measurePath} from "@/features/tabletop-operations/tactical-path";
import type {PercentileTargetModifier,SignedRollModifier} from "@/features/tabletop-operations/percentile-resolution";
import type {Point,Selection} from "@/features/tabletop-map/model";
import type {AreaShape} from "@/features/spell-construction/area-shape";
import type {EachRound} from "@/features/spell-construction/each-round";
import type {CastingTerms} from "@/features/spell-construction/casting-terms";
import type {Spot} from "./area";
import {reached,type Delay} from "./delay";
import {Refusal} from "@/features/tabletop-session/refusal";
import type {Entrant,Order,PickAction} from "./model";

export type Actor={
  knownBy?:{id:number;owner:string}[];
  id:number; name:string; player?:string; side:Entrant["side"]; hidden:boolean;
  width:number; height:number; at?:Point; capacity:ResolvedInitiativeCapacity;
  ruling?:string; absent?:boolean; waiting?:boolean; unable?:string;
  /** Nothing keeps them unconscious any more. A recovery roll or the G.O.D. decides. */
  mayWake?:boolean;
  /** An NPC who gave up. They stay where they are and do nothing more until the G.O.D. says they fight again. */
  yielded?:boolean;
  /** They changed how they move. The Initiative that goes with it begins next Round. */
  newPool?:boolean;
  frozen?:{reason:string;aware:boolean;action?:number};
  disposition?:number;
  heldBy?:number;
  grappling?:{value:number;reason:string};
  hands?:"one-handed"|"two-handed";
  /** The G.O.D. decided how much Movement is left, in percent, with what they carry or drag. */
  load?:{movement:number;reason:string};
};
export type Field=Selection&{feet:number;scaleReason?:string};
export type Route=ReturnType<typeof measurePath>&{through:number};
export type Contest={kind:"Grapple"|"Strength"|"Grappling";target:number;cost:number;cell?:Point;
  attempt?:number;resistance?:number;
  /** Bonuses and penalties that count in successes, for each of them. */
  successes?:[PercentileTargetModifier[],PercentileTargetModifier[]];
  /** The holder is paralyzed, so breaking free takes 1 Initiative and no roll (ruling 13). */
  free?:boolean};
/** What someone carries and lets go of. */
export type Cargo={item:number;instance:number|null;amount:number};
/** Something other than a blow: a door, a thing on the ground, something handed over or traded, or another Form. */
export type Deed={kind:"object";target:string;action:"Open"|"Close"|"Lock"|"Unlock"|"Activate"|"Deactivate"|"Use"|"Search"|"Read"}|
  {kind:"take";target:string;lot:string;amount:number}|
  {kind:"place";target:string;cargo:Cargo}|
  {kind:"drop";cargo:Cargo}|
  {kind:"give";to:number;cargo:Cargo}|
  {kind:"buy";target:string;offering:number;amount:number}|
  {kind:"sell";target:string;cargo:Cargo}|
  {kind:"form";operation:"enter"|"return";sourceId?:number;formId?:number;formKey?:string};
/** The G.O.D. says what a deed costs, where no rule does, and confirms what the site keeps no count of. */
export type Ask={id:string;actor:number;label:string;deed:Deed;cost?:number;confirm?:string[];declined?:string};
/** What the G.O.D. confirms before a player attacks: how far it is, and whether it hits more than one. */
export type Measure={key:string;name:string;actor:number;target:number;distance?:number;unit:string;firingMode?:number;
  /** Who else they want to hit with this one attack. */
  others?:number[];
  /** It fills an area, so the G.O.D. says who is in it. What its own text says about that. */
  wide?:true;about?:string};
/** Only a distance is kept with the library's own requests. Anything else has a negative id. */
export type Distance=Measure&{id:number;accepted?:boolean;reason?:string;modifier?:number;hits?:number[]};
export type TargetGroup={id:string;label:string;range:string|null;area:boolean;self:boolean;capacity:number|null;
  /** The range in feet when the rules give one, and the area's form. "centered" starts at the caster. */
  rule?:string;limit?:number|null;shape?:AreaShape;centered?:boolean};
export type Area=TargetGroup&{spot?:Spot};
/** Who the caster leaves out of an area, and who they add. Someone added may count for one of the sides. */
export type Picked={leaveOut?:number[];add?:{id:number;as?:"ally"|"enemy"}[]};
export type Review=Picked&{position?:string;areas?:Area[];
  /** What the Spell's own modifiers mean for this casting, and how many of its components the caster uses. */
  terms?:CastingTerms&{used?:number};
  /** The damage that hits the caster when it fails. Empty when the G.O.D. decides what happens to them. */
  backlash?:number[];
  /** When it goes off, if the caster lets it wait. */
  delay?:Delay;
  /** Distances the map measured when it began, in feet, for ranges that are met. */
  measured?:Record<string,number>;targets?:number[];approval?:number;range?:string;key:string;name:string;target:number;
  /** Everyone else this one attack hits. Each of them has a defense of their own. */
  others?:number[];
  melee?:boolean;distance?:number;cost:number;modifiers:SignedRollModifier[];
  /** The Mana this takes is more than the caster has. Without `risked` it can't begin.
   * `raw` is magic they made up themselves. Once it has begun, only the G.O.D. can stop it. */
  life?:{missingMana:number;hitPoints:number;hitPointsLeft:number|null;risked:boolean;raw?:true};
  /** The part of the body this is aimed at. */
  called?:string;
  /** The part that its healing starts with. */
  heals?:string;
  resources:{name:string;amount:number|null}[];targetNumber:number|null;effects:string[];review:string};
export type Locked={actor:number;pick:PickAction;route?:Route;contest?:Contest;review?:Review;mode?:ResolvedInitiativeCapacity};
export type Entry={summary:string;actors:number[];evidence?:unknown;private?:boolean;personal?:boolean};
export type Work={id:number;actor:number;source:string;label:string;reason?:string;route?:Route;contest?:Contest;mode?:ResolvedInitiativeCapacity;settled?:boolean;declaration?:number;review?:Review;cell?:Point;gear?:boolean;equipment?:number;shot?:number;portion?:boolean;aim?:boolean;suspended?:boolean;contact?:number|null;defense?:number[];plan?:number;
  /** Targets who left before it finished. The G.O.D. rules whether it still reaches each one. */
  away?:{id:number;lands?:boolean;reason?:string}[];
  /** It acts each Round while it lasts: how often it has so far, and the areas in which it does. */
  again?:EachRound&{done:number;groups:string[]};
  /** What its actor threw with their own dice, for a roll that is made later. */
  dice?:number;
  /** How many Rounds the G.O.D. said it lasts, where its own text leaves that open. */
  rounds?:number;
  /** What the G.O.D. said the surroundings do to it. It holds for the later Rounds too. */
  around?:{percent:number;reason:string};
  /** What happens once the Initiative for it is spent. */
  deed?:Deed;
  /** A Block or Parry stopped it. Only the Initiative that cost the attacker is left to spend. */
  blocked?:true;
  /** A delayed Spell: cast and being paid for, waiting for its moment, or going off. */
  stage?:"storing"|"waiting"|"released";until?:Delay};
export type Battle={
  control?:import("./policy").Control;
  encounter:number;scene:number;title:string;prepared?:number;token:string;
  engine:clock.InitiativeEngineState;actors:Actor[];field?:Field;sealed:Locked[];
  offers:{actor:number;label:string;cost:number;reason:string;id:string;deed?:Deed}[];work:Work[];
  asks?:Ask[];
  /** What the G.O.D. last said such a thing costs in this fight. */
  usual?:Record<string,number>;
  costs?:{key:string;actor:number;id:number;name:string;quantity:number;approved?:boolean;reason?:string}[];
  distances?:Distance[];
  aware?:number[];
  oppose?:Record<number,number>;
  interventions?:Record<number,{actor:number;input:import("@/features/tabletop-operations/defense-intervention-service").DefenseDeclarationInput}>;
  /** Sizes the G.O.D. gave this fight for areas the rules leave open, by form and step. */
  sizes?:Record<string,number>;
  /** Rolls that players threw with their own dice, and that the G.O.D. hasn't confirmed yet. */
  dice?:number[];
  /** The Combat Casting roll, for a response that is still open. */
  casting?:Record<number,number>;
  responding?:{remaining:number[];prior:Record<number,number>;events:Entry[];
    /** Who moves while dodging this action, once everyone at this point has answered. */
    dodgers?:{actor:number;work:number;path:Point[]}[]};
  /** Shots that were a critical failure. The G.O.D. says what each one cost the weapon. */
  strains?:import("@/features/durability/attack-wear").Strain[];
  rulings?:{work:number;reason:string}[];
  conflict?:{ids:number[];tied:number[];rolls:Record<string,number>};
  allocated:number[];grants:Grant[];paused:boolean;ended:boolean;reconciled:boolean;
};

/** What the rules of a fight refuse. Whoever asked may read why. */
export function requireRule(value:unknown,reason:string):asserts value {
  if(!value)throw new Refusal(reason);
}
export function recognized(a:Actor,observer?:Actor){
  return !a.hidden||!!observer?.player&&!!a.knownBy?.some(m=>m.id===observer.id&&m.owner===observer.player);
}
/** Everyone a choice or an action is aimed at, apart from the areas chosen when it lands. */
export function aimedAt({actor,review,contest,contact}:Pick<Work,"actor"|"review"|"contest"|"contact">){
  const ids=contest?[contest.target]:review?.targets??(contact===null||!review?[]:[contact??review.target,...review.others??[]]);
  return ids.filter(id=>id!==actor);
}
export function actor(b:Battle,id:number){
  const person=b.actors.find(a=>a.id===id);
  requireRule(person,"Choose a current participant.");
  return person;
}
export function initiative(b:Battle,id:number){
  const result=b.engine.participants.find(p=>p.characterId===id);
  requireRule(result,"This participant has no Initiative.");
  return result;
}
/** Raw magic that takes its caster's life is under way. Whether it can still be stopped is the G.O.D.'s decision. */
export function rawMagic(b:Battle,id:number){
  return b.work.some(w=>w.actor===id&&!w.settled&&w.review?.life?.raw&&b.engine.pendingActions.some(p=>p.id===w.id&&["active","interrupted"].includes(p.status)));
}
export function ready(a:Actor){
  return !a.frozen&&!a.absent&&!a.waiting&&!a.unable&&!a.yielded&&a.disposition===undefined;
}
export function start(encounter:number,scene:number,title:string,people:Actor[],token:string,field?:Field,prepared?:number):Battle{
  const engine=clock.initializeInitiativeRuntime(encounter,people.map(a=>a.capacity));
  return {encounter,scene,title,prepared,token,engine,actors:people,field,sealed:[],offers:[],work:[],paused:false,ended:false,
    reconciled:false,allocated:people.map(a=>a.id),grants:[]};
}
export function add(b:Battle,a:Actor,nextRound:boolean){
  requireRule(!b.actors.some(x=>x.id===a.id),"Use Return for an existing participant.");
  b.actors.push(a);
  if(nextRound)a.waiting=true;
  else{
    b.engine=clock.enrollLateInitiativeParticipant(b.engine,a.capacity);
    b.allocated.push(a.id);
  }
}
export function boundary(b:Battle){
  requireRule(!b.actors.some(a=>a.disposition!==undefined),"Decide first whether each interrupted action goes on.");
  requireRule(nextEvent(b).kind!=="release","A delayed Spell goes off first.");
  b.engine=beginRound(b.engine,true);
  const waiting=b.actors.filter(a=>a.waiting);
  for(const a of waiting){
    b.engine=clock.enrollLateInitiativeParticipant(b.engine,a.capacity);
    if(a.unable)b.engine=clock.setInitiativeParticipationStatus(b.engine,a.id,"suspended");
    delete a.waiting;
  }
  const r=b.engine.runtime;
  r.timelineInitiative=Math.max(r.timelineInitiative,...waiting.map(a=>a.capacity.normalTotalInitiative));
  b.allocated=b.engine.participants.filter(p=>p.participationStatus!=="suspended").map(p=>p.characterId);
  b.grants=[];
}
export function checkpoints(b:Battle){
  const stops=new Map<number,number>();
  for(const {id,route} of b.work){
    if(!route||route.through===route.steps.length)continue;
    stops.set(id,route.steps.slice(0,route.through+1).reduce((n,step)=>n+step.cost,0));
  }
  return stops;
}
/** What comes next. A delayed Spell that goes off comes before whoever has their turn at the same point. */
export function nextEvent(b:Battle):clock.InitiativeTimelineEvent|{kind:"release";initiative:number}{
  const event=clock.getNextInitiativeTimelineEvent(b.engine,checkpoints(b)),{roundNumber}=b.engine.runtime;
  const next=Math.max(...b.work.flatMap(({stage,until})=>stage==="waiting"&&until?.round===roundNumber?until.at??[]:[]));
  const first=event.kind==="none"||next>event.initiative||next===event.initiative&&event.kind==="normal-opportunity";
  return Number.isFinite(next)&&first?{kind:"release",initiative:next}:event;
}
export function unresolved(b:Battle){
  return b.work.filter(w=>w.declaration&&!w.settled&&b.engine.pendingActions.some(a=>a.id===w.id&&(a.status==="completed"||w.portion&&a.status==="active")));
}
/** The caster set a later moment, so this Spell waits once it is cast. */
export const waits=(b:Battle,{stage,review}:Work)=>!stage&&!!review?.delay&&!reached(review.delay,b.engine.runtime);
/** The areas that an action reaches when it lands. In a later Round those where it still acts. */
export const landingAreas=(b:Battle,w:Work)=>w.stage==="storing"||waits(b,w)?[]:(w.review?.areas??[]).filter(g=>!w.again||w.again.groups.includes(g.id));
/** Whether a Spell still acts this Round is the G.O.D.'s decision: it only lingers, its end is something they see, or its caster is out.
 * A delayed Spell goes off while its caster is paralyzed. */
export function mayHaveEnded(b:Battle,{again,stage,actor:id}:Work){
  const a=actor(b,id);
  return again?!!again.open||again.done>=again.rounds||!ready(a):stage==="released"&&(!!a.unable||!!a.absent);
}
/** It comes due by itself. Whoever has gone is out of its reach. */
export function comeDue(b:Battle,w:Work){
  w.settled=false;
  delete w.plan;
  w.away=aimedAt(w).filter(id=>actor(b,id).absent).map(id=>({id,lands:false,reason:"They have left."}));
}
/** Delayed Spells go off at their moment, whatever has become of their caster. */
export function release(b:Battle):Entry[]{
  return b.work.flatMap(w=>{
    if(w.stage!=="waiting"||!reached(w.until!,b.engine.runtime))return [];
    w.stage="released";
    comeDue(b,w);
    return [{summary:actor(b,w.actor).name+" · "+w.label+" · goes off",actors:[w.actor]}];
  });
}
/** Spells that act each Round come due again as a new Round begins, before anyone acts. */
export function renew(b:Battle):Entry[]{
  return b.work.flatMap(w=>{
    if(!w.again)return [];
    const {done,rounds,more=0,open}=w.again;
    if(!open&&done>=rounds+more){
      delete w.again;
      return [{summary:actor(b,w.actor).name+" · "+w.label+" · has ended",actors:[w.actor]}];
    }
    comeDue(b,w);
    return [];
  });
}
export function ordinary(b:Battle){
  if(b.rulings?.length||b.conflict||b.ended||unresolved(b).length||b.actors.some(a=>a.disposition!==undefined))return [];
  const event=nextEvent(b);
  if(event.kind!=="normal-opportunity"||event.initiative!==b.engine.runtime.timelineInitiative)return [];
  return event.characterIds.filter(id=>(!b.responding||b.responding.remaining.includes(id))&&!b.sealed.some(s=>s.actor===id));
}

/** Whoever waits with Hold may step in with an action of their own at any moment that nothing else has to be decided first (docs/rules/initiative-runtime-contract.md §15). */
export function stepsIn(b:Battle,id:number){
  const p=initiative(b,id);
  return ready(actor(b,id))&&p.currentInitiative>0&&clock.canHoldingParticipantIntervene(b.engine.runtime,p)&&!b.ended&&!b.sealed.length&&!b.responding&&
    !b.conflict&&!b.rulings?.length&&!unresolved(b).length&&!b.actors.some(a=>a.disposition!==undefined);
}
export const mayAct=(b:Battle,id:number)=>ordinary(b).includes(id)||stepsIn(b,id);

// Once the encounter ends, advance only already committed work. Free
// participants keep their balance and cannot block another actor's choice.
export function settleFreeParticipants(b:Battle){
  if(!b.ended)return;
  for(const p of b.engine.participants){
    if(!["active","holding"].includes(p.participationStatus))continue;
    if(clock.hasUnfinishedInitiativeAction(b.engine.pendingActions,p.characterId))continue;
    b.engine=clock.passInitiative(b.engine,p.characterId);
  }
}
export function finish(b:Battle){
  requireRule(!b.sealed.length,"Wait for the rest of the simultaneous choices before ending the fight.");
  b.ended=true;
  for(const a of b.actors){
    const span=b.engine.pendingActions.find(p=>p.actorCharacterId===a.id&&["active","interrupted"].includes(p.status));
    // Nobody has to decide about a blow that was stopped already.
    if(span&&b.work.some(w=>w.id===span.id&&w.blocked)){
      b.engine=clock.completePendingInitiativeActionManually(b.engine,span.id);
      if(a.frozen)delete a.frozen.action;
      continue;
    }
    if(!span||a.frozen)continue;
    if(span.status==="active")b.engine=clock.interruptPendingInitiativeAction(b.engine,span.id);
    a.disposition=span.id;
  }
  settleFreeParticipants(b);
}
export function adjust(b:Battle,cmd:Extract<Order,{op:"leave"|"yield"|"return"|"balance"|"freeze"|"recover"|"disposition"|"reveal"}>):Entry{
  const a=actor(b,cmd.actor);
  const id=a.id;
  const before=initiative(b,id).currentInitiative;
  let summary="";
  switch(cmd.op){
    case "balance":
      requireRule(ready(a)&&Number.isFinite(cmd.value),a.name+" can't act right now, so their Initiative stays as it is. "+(a.mayWake?"Wake them up first.":"End what stops them first."));
      b.engine=clock.setCurrentInitiative(b.engine,id,cmd.value);
      summary="Initiative corrected";
      break;
    case "freeze":{
      requireRule(ready(a),a.name+" already can't act.");
      const result=suspend(b.engine,id);
      b.engine=result.engine;
      const work=b.work.find(w=>w.id===result.action);
      if(work?.cell)work.suspended=true;
      a.frozen={reason:cmd.reason,aware:cmd.aware,action:result.action};
      summary="Paralyzed";
      break;
    }
    case "recover":{
      const f=a.frozen;
      requireRule(f&&!a.unable&&!a.absent,"Resolve the other conditions, or bring them back, before recovering from paralysis.");
      const recovered=recoverBalance(b.engine,id,b.allocated.includes(id),b.grants);
      b.engine=recovered.engine;
      if(recovered.grant)b.grants.push(recovered.grant);
      delete a.frozen;
      if(f.action){
        if(b.ended||(f.aware&&cmd.mayStop))a.disposition=f.action;
        else b.engine=clock.resumePendingInitiativeAction(b.engine,f.action);
      }
      summary="Recovered";
      break;
    }
    case "disposition":{
      requireRule(a.disposition&&!a.frozen,"No decision is waiting.");
      b.engine=cmd.resume?clock.resumePendingInitiativeAction(b.engine,a.disposition):
        clock.abandonPendingInitiativeAction(b.engine,a.disposition);
      delete a.disposition;
      summary=cmd.resume?"Continued":"Abandoned";
      break;
    }
    case "yield":
      requireRule(ready(a)||a.disposition,"Only someone who can still act can give up.");
      for(const span of b.engine.pendingActions)if(span.actorCharacterId===id&&["active","interrupted"].includes(span.status))
        b.engine=clock.endPendingInitiativeAction(b.engine,span.id);
      b.engine=clock.setInitiativeParticipationStatus(b.engine,id,"suspended");
      a.yielded=true;
      delete a.disposition;
      for(const other of b.actors)if(other.heldBy===id)delete other.heldBy;
      summary="Gave up";
      break;
    case "leave":
      requireRule(!a.absent&&!a.waiting,"Choose someone who is still in the fight.");
      for(const span of b.engine.pendingActions){
        if(!["active","interrupted"].includes(span.status))continue;
        if(span.actorCharacterId===id)b.engine=clock.endPendingInitiativeAction(b.engine,span.id);
        else for(const w of b.work)if(w.id===span.id&&!w.settled&&aimedAt(w).includes(id))(w.away??=[]).push({id});
      }
      b.engine=clock.setInitiativeParticipationStatus(b.engine,id,"suspended");
      a.absent=true;delete a.yielded;
      // Paralysis lasts, but not the work it paused. Nobody holds on to someone who has gone.
      delete a.disposition;delete a.heldBy;
      if(a.frozen)delete a.frozen.action;
      for(const other of b.actors)if(other.heldBy===id)delete other.heldBy;
      summary="Withdrew";
      break;
    case "return":
      requireRule((a.absent||a.yielded)&&!a.unable,a.name+(a.unable?" can't act yet, so they can't come back.":" is already in the fight."));
      delete a.absent;delete a.yielded;
      for(const w of b.work)if(w.away)w.away=w.away.filter(t=>t.id!==id);
      if(!a.frozen)b.engine=clock.setInitiativeParticipationStatus(b.engine,id,"active");
      summary="Returned";
      break;
    case "reveal":
      requireRule(!a.player,"Player appearance follows the map.");
      requireRule(a.hidden===cmd.visible,a.name+(a.hidden?" is already hidden.":" can already be seen."));
      a.hidden=!cmd.visible;delete a.knownBy;
      summary=a.hidden?"Concealed":"Revealed";
      break;
  }
  settleFreeParticipants(b);
  return {summary:a.name+" · "+summary,actors:[id],evidence:{command:cmd,before,after:initiative(b,id).currentInitiative}};
}
