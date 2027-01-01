import * as clock from "@/features/tabletop-operations/initiative-runtime";
import type {ResolvedInitiativeCapacity} from "@/features/tabletop-operations/initiative-capacity-service";
import {initiativeAffordabilityIssue} from "@/features/tabletop-operations/initiative-affordability";
import {actor,checkpoints,mayAct,nextEvent,initiative,ordinary,ready,release,requireRule,settleFreeParticipants,type Battle,type Entry,type Locked} from "./state";

/** What it costs to break free from someone who is paralyzed. */
export const FREE_ESCAPE=1;
/** What it costs to change between walking, flying and so on (owner's ruling of January 1, 2027). */
export const MODE_CHANGE=5;

export function choices(b:Battle,id:number){
  const p=initiative(b,id);
  if(!ready(actor(b,id))||b.ended||b.paused)return [];
  const pass={source:"pass",label:"Pass",cost:0};
  const waits=p.participationStatus==="holding";
  if(!mayAct(b,id))return waits&&!b.sealed.length?[pass]:[];
  const held=actor(b,id).heldBy;
  const limp=!!held&&!!actor(b,held).frozen;
  const contests=held?limp?["Strength"]:["Strength","Grappling"]:["Grapple"];
  return [...waits?[]:[{source:"hold",label:"Hold",cost:0}],pass,...b.field&&!held?[{source:"move",label:"Move",cost:0}]:[],
    ...!held&&!actor(b,id).ruling?[{source:"mode",label:"Change movement",cost:MODE_CHANGE}]:[],
    ...contests.map(source=>({source,label:limp?"Break free":held?"Escape · "+source:source,cost:limp?FREE_ESCAPE:0})),...b.offers.filter(o=>o.actor===id)
    .map(o=>({source:o.id,label:o.label,cost:o.cost}))];
}

export function verify(b:Battle,d:Locked){
  const a=choices(b,d.actor).find(o=>o.source===d.pick.source);
  requireRule(a&&(d.contest||d.pick.target===undefined),"That option is no longer available.");
  if(d.contest)a.cost=d.contest.cost;
  else requireRule(!["Grapple","Grappling","Strength"].includes(a.source),"Choose the contest.");
  if(a.source==="move"){
    requireRule(d.pick.path&&d.route,"Plan the move on the map.");
    a.cost=d.route.cost;
  }else requireRule(!d.pick.path,"Unexpected movement.");
  requireRule((a.source==="mode")===!!d.mode,"Choose another way to move.");
  requireRule(!d.pick.dice||d.contest?.attempt!==undefined,"Nothing is rolled for that.");
  if(d.mode)a.label="Change to "+d.mode.movementMode;
  const issue=initiativeAffordabilityIssue(a.cost,initiative(b,d.actor).currentInitiative);
  requireRule(!issue,issue??"Insufficient Initiative.");
  return a;
}

export function seal(b:Battle,d:Locked):Entry[]{
  const selected=verify(b,d);
  if(initiative(b,d.actor).participationStatus==="holding"&&d.pick.source==="pass"){
    b.engine=clock.passInitiative(b.engine,d.actor);
    return [{summary:actor(b,d.actor).name+" passed.",actors:[d.actor]}];
  }
  b.sealed.push(d);
  if(ordinary(b).length)return [];
  // Validate every choice against the same pre-commit state. Do not pay,
  // generate dice or publish the first choice while another is pending.
  const group=b.sealed;
  b.sealed=[];
  return begin(b,group.map(request=>({request,choice:request===d?selected:verify(b,request)})));
}

// These choices were made at one point, so none of the actions they start can
// come before another of them. "alongside" names those already started.
export function begin(b:Battle,orders:{request:Locked;choice:ReturnType<typeof verify>}[],ids?:number[],alongside:number[]=[]):Entry[]{
  const started=[...alongside];
  const results:Entry[]=[];
  for(const {request:{actor:id,pick:{dice},route,contest,mode},choice} of orders){
    const actorName=actor(b,id).name;
    const before=initiative(b,id).currentInitiative;
    if(choice.source==="hold")b.engine=clock.holdInitiative(b.engine,id,started);
    else if(choice.source==="pass")b.engine=clock.passInitiative(b.engine,id);
    else{
      const action=ids?ids.shift():b.work.length+1;
      requireRule(action,"Missing action identity.");
      const option=b.offers.find(o=>o.id===choice.source);
      requireRule(option||route||contest||mode,"An adjudicated action requires a current ruling.");
      b.engine=clock.startInitiativeAction(b.engine,{actorCharacterId:id,id:action,label:choice.label,
        actionKind:route?"tactical-move":contest?"contest":mode?"movement-mode":"ruled",initiativeCost:choice.cost,allowsMultiRound:false,
        heldIntervention:initiative(b,id).participationStatus==="holding",alongside:started});
      started.push(action);
      b.work.push({id:action,actor:id,source:choice.source,label:choice.label,reason:option?.reason,route,contest,mode,...contest&&dice?{dice}:{},...option?.deed?{deed:option.deed}:{}});
      b.offers=b.offers.filter(o=>o!==option);
    }
    results.push({summary:actorName+" · "+choice.label,actors:[id],evidence:{before,cost:choice.cost,projected:before-choice.cost}});
  }
  return results;
}

/** They move the new way at once. The Initiative that goes with it waits for the next Round. */
export function movesAs(b:Battle,id:number,mode:ResolvedInitiativeCapacity){
  const a=actor(b,id);
  a.capacity={...mode,normalTotalInitiative:a.capacity.normalTotalInitiative};
  a.newPool=true;
  b.engine={...b.engine,participants:b.engine.participants.map(p=>p.characterId===id?{...p,movementMode:mode.movementMode}:p)};
}

export function advance(b:Battle):Entry[]{
  requireRule(!b.actors.some(a=>a.disposition!==undefined)&&!b.sealed.length,"Resolve outstanding decisions first.");
  const current=b.engine;
  const event=nextEvent(b);
  requireRule(event.kind!=="none","There are no further events. Review the Round.");
  requireRule(event.kind!=="normal-opportunity"||event.initiative!==current.runtime.timelineInitiative,"A participant still has a choice.");
  b.engine=event.kind==="release"?clock.advanceInitiativeTimeline(current,event.initiative):clock.advanceInitiativeToNextEvent(current,checkpoints(b));
  settleFreeParticipants(b);
  const results:Entry[]=[];
  for(const span of b.engine.pendingActions){
    const prior=current.pendingActions.find(p=>p.id===span.id);
    if(b.work.some(w=>w.id===span.id&&(w.declaration||w.deed))||span.actionKind==="tactical-move"||span.actionKind==="contest"||!prior||prior.status!=="active"||span.status!=="completed")continue;
    const id=span.actorCharacterId,mode=b.work.find(w=>w.id===span.id)?.mode;
    if(mode)movesAs(b,id,mode);
    results.push({summary:actor(b,id).name+" finished "+span.label,actors:[id],evidence:{span,after:initiative(b,id).currentInitiative}});
  }
  results.push(...release(b));
  return results;
}
