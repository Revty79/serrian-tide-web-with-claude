import * as clock from "./initiative-runtime";
import { roundedDecimalShare } from "@/lib/decimal";
import {getUniversalNaturalActionInitiativeCost} from "./runtime-integration";
import {weaponInjuryTiming,type TimingLimb} from "./combat-injury-timing";
import {compareAttackAndDefense,type PercentileResolution} from "./percentile-resolution";

function ensure(value:unknown,reason:string):asserts value {if(!value)throw new Error(reason);}

export function beginRound(engine:clock.InitiativeEngineState,closeHolds=false){
  const before=closeHolds ? {...engine,participants:engine.participants.map(row=>
    row.participationStatus==="holding"?{...row,participationStatus:"passed" as const}:row)} : engine;
  ensure(clock.canAdvanceInitiativeRound(before),"Round cannot advance yet.");
  const next=clock.advanceInitiativeRound(before);
  // The historical primitive knows nothing of absence or paralysis. Preserve
  // their exact signed balance, deferred cost and suspended work.
  next.participants=next.participants.map((row,i)=>row.participationStatus==="suspended"?engine.participants[i]:row);
  return next;
}

export function suspend(engine:clock.InitiativeEngineState,actor:number){
  const current=engine.pendingActions.find(p=>p.actorCharacterId===actor&&p.status==="active");
  // Unlike cancellation, paralysis cannot settle outstanding costs.
  const work=current?{...engine,pendingActions:engine.pendingActions.map(p=>
    p===current?{...p,status:"interrupted" as const}:p)}:engine;
  return {engine:clock.setInitiativeParticipationStatus(work,actor,"suspended"),action:current?.id};
}

export type Grant={actor:number;round:number;amount:number};
/** Coming back partway through a Round: half the normal Initiative, once a
 * Round, added to the balance that was kept (rulings 10 to 12). Someone who
 * already has this Round's Initiative goes on with what is left of it. */
export function recoverBalance(engine:clock.InitiativeEngineState,actor:number,received:boolean,granted:readonly Grant[]){
  const row=engine.participants.find(p=>p.characterId===actor);
  ensure(row?.participationStatus==="suspended","No current suspension.");
  const active=clock.setInitiativeParticipationStatus(engine,actor,"active");
  const round=engine.runtime.roundNumber;
  if(received||granted.some(g=>g.actor===actor&&g.round===round))return {engine:active,grant:undefined};
  const amount=roundedDecimalShare(row.normalTotalInitiative,1,2);
  return {engine:clock.applyDirectInitiativeDelta(active,actor,amount),grant:{actor,round,amount}};
}

export function grappleCost(hands:string,limbs:TimingLimb[]){
  const base=getUniversalNaturalActionInitiativeCost("Grapple");
  ensure(base!==null,"Grapple source required.");
  return weaponInjuryTiming(base,hands,limbs).initiativeCost;
}

/** The holder wins every tie, also when both roll double zero. Only a double
 * zero by the escaper alone turns a tie around (rulings 16 and 17). */
export function grappleResult(escaper:PercentileResolution,holder:PercentileResolution){
  const beyond=(r:PercentileResolution)=>r.criticalSuccess&&r.impossibleTarget;
  if(beyond(escaper)||beyond(holder))return "ruling";
  const successes=(r:PercentileResolution)=>r.succeeded?r.totalSuccesses:0;
  if(escaper.resultTotal===holder.resultTotal||successes(escaper)===successes(holder)){
    return escaper.doubleOtt&&!holder.doubleOtt?"won":"held";
  }
  const {outcome}=compareAttackAndDefense(escaper,holder);
  return outcome==="god-ruling-required"?"ruling":outcome==="attack-wins"?"won":"held";
}

export function rivalClaim(by:number,against:number,a:number,b:number,defender?:number){
  ensure(by!==against&&(defender===undefined||defender===by||defender===against),"Invalid opposition.");
  ensure([a,b].every(n=>Number.isInteger(n)&&n>=1&&n<=100),"Invalid percentile.");
  return a===b?defender:a>b?by:against;
}
