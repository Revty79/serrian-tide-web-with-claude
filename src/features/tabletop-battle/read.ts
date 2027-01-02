import "server-only";
import {sql} from "drizzle-orm";
import {rows,roster,type Context,type Tx} from "@/features/tabletop-session/authority";
import {listCreatureCatalogInTransaction} from "@/features/tabletop-operations/creature-spawn-service";
import {readTimingLimbsInTransaction} from "@/features/tabletop-operations/combat-injury-timing-service";
import {index} from "@/features/tabletop-map/model";
import {entries} from "./timeline";
import {current,elsewhere,history} from "./records";
import {grappleCost} from "@/features/tabletop-operations/round-continuity";
import {recognized,actor,mayAct,nextEvent,ordinary,rawMagic,unresolved,type Actor,type Battle,type Distance} from "./state";
import {fightRolls} from "./dice";
import {decisions,going,held} from "./resolve";
import {bystander,windows} from "./response";
import {combatConditionAlerts} from "@/features/tabletop-operations/combat-condition-alerts";
import {readActivePoisons} from "@/features/poison/poison-service";
import {pace,type Burden} from "./load";
import {readLasting,type Lasting} from "./lasting";
import {readCreatureAbilityUsesInTransaction} from "@/features/tabletop-operations/creature-ability-uses-service";
import {readActiveManaInTransaction} from "@/features/active-state/active-mana-service";
import {blank} from "./policy";
import {choices} from "./flow";
import {otherModes} from "./modes";
import {usually} from "./deeds";

async function setup(tx:Tx,c:Context){
  // How each of them can move, in the order they are written: someone who walks and flies arrives the way the G.O.D. says.
  const modes=new Map((await rows<{id:number;modes:string[]}>(tx,sql`select creature_id id,array_agg(movement_mode order by sort_order,id) modes from creature_movement
    where variant_id is null and movement_value>0 group by creature_id having count(*)>1`)).map(m=>[m.id,m.modes]));
  const creatures=(await listCreatureCatalogInTransaction(tx,c.user,c.campaign)).map(({id,name,size})=>({id,name,size,modes:modes.get(id)}));
  const people=(await roster(tx,c,c.scene)).filter(m=>!m.npc).map(({id,name})=>({id,name}));
  const prepared=await rows<{id:number;title:string;characters:number[];creatures:number[]}>(tx,sql`select e.id,e.title,
    array(select character_id from campaign_session_encounter_participant p where p.encounter_id=e.id and p.character_id>0) as characters,
    array(select creature_id from campaign_session_encounter_participant p where p.encounter_id=e.id and p.creature_id is not null) as creatures
    from campaign_session_encounter e where e.campaign_id=${c.campaign} and e.session_id=${c.session}
    and e.scene_id=${c.scene} and e.status='planned' and e.encounter_type='combat' order by e.sequence_number`);
  // Owner setup only. Saved groups are proposals, never a spawn instruction. Reinforcements wait for the fight to begin.
  const groups=await rows<{id:number;title:string;late:boolean;creature:number|null;quantity:number;characters:number[]}>(tx,sql`
    select id,title,kind='reinforcement' as late,(details->>'creature')::int as creature,(details->>'quantity')::int as quantity,
      coalesce(details->'characters','[]'::jsonb) as characters
    from tabletop_preparation where campaign_id=${c.campaign} and session_id=${c.session}
      and kind in ('group','reinforcement') and (scene_id is null or scene_id=${c.scene}) order by id desc`);
  return {people,creatures,prepared,groups};
}

/** Who fell in this fight, or lost the use of a limb. The G.O.D. reads everyone's, and a Player only their own. */
async function falls(tx:Tx,b:Battle,viewer?:number){
  const members=await rows<{id:number;local:unknown}>(tx,sql`select character_id as id,jsonb_build_object('combatCondition',local_state_json->'combatCondition',
    'defeat',local_state_json->'defeat','limbConditions',local_state_json->'limbConditions') as local
    from campaign_session_encounter_participant where encounter_id=${b.encounter} and (${viewer??null}::int is null or character_id=${viewer??null})`);
  return combatConditionAlerts(members.flatMap(({id,local})=>{const a=b.actors.find(p=>p.id===id);return a?[{participantId:id,name:a.name,local}]:[];}),
    viewer?{authority:"player",characterId:viewer}:{authority:"god-owner"}).map(({id,participantId,actorName,title,detail})=>({id:b.encounter+":"+id,actor:participantId,name:actorName,title,detail}));
}

export type Sight={map:string;width:number;visible:Set<number>};
export function apparent(a:Actor,sight?:Sight,observer?:Actor){
  return recognized(a,observer)&&!a.absent&&!a.waiting&&(!sight||!!a.at&&sight.visible.has(index(a.at,sight.width)));
}
export function project(b:Battle,viewer?:number,sight?:Sight){
  const pending=ordinary(b);
  const event=nextEvent(b);
  const observer=viewer?b.actors.find(a=>a.id===viewer):undefined;
  const participants=b.actors.filter(a=>!viewer||a.id===viewer||apparent(a,sight,observer)).map(a=>{
    const own=viewer===a.id;
    const controls=viewer?own:!a.player;
    const row=b.engine.participants.find(p=>p.characterId===a.id);
    const span=b.engine.pendingActions.find(p=>p.actorCharacterId===a.id&&(p.status==="active"||p.status==="interrupted"));
    const state=a.waiting?"Arriving":a.absent?"Away":(a.unable&&viewer&&!own?"Unavailable":a.mayWake?"May wake up":a.unable)??(a.yielded?"Gave up":a.frozen?"Paralyzed":a.disposition?"Decision needed":
      span?"Committed":row?.participationStatus);
    const options=controls&&row?choices(b,a.id):[];
    return {id:a.id,name:a.name,side:a.side,at:a.at,width:a.width,height:a.height,own,state,held:(!viewer||own)&&!!a.heldBy,mayWake:!viewer&&!!a.mayWake,
      hidden:viewer?undefined:a.hidden,player:!!a.player,initiative:b.responding?.prior[a.id]??row?.currentInitiative,
      current:b.responding?.prior[a.id]!==undefined||pending.includes(a.id)||b.sealed.some(s=>s.actor===a.id),controls,decide:(controls||!viewer&&rawMagic(b,a.id))&&!!a.disposition,
      /** They can do something of their own now, be it their turn or a step in after a Hold. */
      options,acts:options.some(o=>o.source!=="pass"),
      detail:!viewer||own?{magic:false,load:undefined as Burden|undefined,poisons:[] as {id:number;name:string;about?:string}[],lasting:[] as Omit<Lasting,"actor">[],used:[] as {id:number;name:string;round:number}[],movement:a.capacity.movementMode,modes:[] as Awaited<ReturnType<typeof otherModes>>,newPool:!!a.newPool,speed:a.capacity.baseMovement,allocation:row?.normalTotalInitiative??a.capacity.normalTotalInitiative,
        locked:b.responding?.prior[a.id]!==undefined||b.sealed.some(s=>s.actor===a.id),pending:span?{moving:span.actionKind==="tactical-move"&&span.status==="active",label:span.label,spent:span.initiativeSpent,left:span.remainingInitiativeCost,
          life:b.work.find(w=>w.id===span.id)?.review?.life?.hitPoints,raw:!!a.player&&rawMagic(b,a.id)}:undefined}:undefined};
  });
  const {timelineInitiative:point,roundNumber:round}=b.engine.runtime;
  return {title:b.title,round,point,paused:b.paused,ended:b.ended,participants,
    rulings:viewer?undefined:b.rulings?.map(r=>{
      const w=b.work.find(w=>w.id===r.work)!;
      return {...r,action:w.label,by:w.actor,against:w.contest!.target};
    }),
    conflict:viewer?undefined:b.conflict?.tied,locked:!viewer&&b.sealed.length>0,
    next:viewer?undefined:b.rulings?.length||b.conflict||b.actors.some(a=>a.disposition!==undefined)||pending.length||b.sealed.length?"Choose":
      event.kind!=="none"?"Advance":b.ended?"Reconcile":"Round",
    feet:b.field?.feet};
}
export async function viewBattle(tx:Tx,c:Context,viewer?:number,sight?:Sight,fighting?:Set<number>){
  const saved=await current(tx,c,false,true);
  const b=saved?.data,aside=!!saved?.aside,others=viewer?[]:await elsewhere(tx,c);
  if(!b||b.reconciled)return viewer?undefined:{kind:"setup" as const,token:b?.token,setup:await setup(tx,c),elsewhere:others};
  if(c.scene===b.scene)for(const a of b.actors)if(!a.player)fighting?.add(a.id);
  if(c.scene!==b.scene||b.field?.map!==sight?.map||viewer&&!b.actors.some(a=>a.id===viewer&&a.player===c.user)){
    // The facilitator may have reopened at the entrance or be following a
    // different group. Never send an anchor to Players or Player previews.
    if(!viewer&&c.scene===b.scene&&b.field){
      const anchor=b.actors.find(a=>a.player&&!a.absent&&a.at);
      if(anchor)return {kind:"waiting" as const,resume:anchor.id,elsewhere:others};
    }
    return {kind:"waiting" as const,elsewhere:others};
  }
  const active=project(b,viewer,sight);
  // A fight that is set aside can only be looked at, until the G.O.D. comes back to it.
  if(aside)Object.assign(active,{paused:true,next:undefined,conflict:undefined,rulings:undefined,locked:false});
  const pending=aside?[]:await windows(tx,b,c);
  const outcomes=!aside&&!viewer&&!pending.length&&!b.conflict&&!b.rulings?.length?await decisions(tx,b):[];
  if(aside)for(const person of active.participants)Object.assign(person,{options:[],acts:false});
  if(!aside&&unresolved(b).length&&!viewer)active.next="Resolve";
  if(pending.length){
    active.next=viewer?undefined:"Respond";
    for(const person of active.participants)Object.assign(person,{options:[],acts:false});
  }
  const responses=pending.flatMap(w=>{
    if(viewer&&(viewer!==w.responder||w.requiresReview))return [];
    const attacker=active.participants.find(p=>p.id===w.attacker);
    const work=b.work.find(item=>item.id===w.work);
    const mayHelp=!viewer&&w.responder!==w.target&&!work?.aim&&!work?.review?.others&&!work?.review?.areas?.length&&work?.review?.targets?.length!==0;
    return [{mayHelp,tackle:!!w.opposes,canTackle:!viewer&&!!w.partner,id:w.id,actor:w.responder,name:actor(b,w.responder).name,review:w.requiresReview,bystander:bystander(w),blocked:w.blocked,
      controls:viewer?viewer===w.responder:!actor(b,w.responder).player,attacker:attacker?.name}];
  });
  const injuries:Record<number,Awaited<ReturnType<typeof readTimingLimbsInTransaction>>>={};
  for(const p of active.participants)if(p.acts){
    if(p.detail&&b.field){
      try{
        const {capacity,load,speed}=await pace(tx,c,b,actor(b,p.id));
        p.detail.speed=speed;
        p.detail.load=load;
        p.detail.movement=capacity.movementMode;
        if(!speed)p.options=p.options.filter(o=>o.source!=="move");
      }catch(error){
        if(!(error instanceof Error)||!error.message.includes("Movement mode"))throw error;
        p.options=p.options.filter(o=>o.source!=="move");
      }
    }
    if(p.detail&&p.options.some(o=>o.source==="mode")){
      try{p.detail.modes=await otherModes(tx,c,b,p.id);}
      catch(error){if(!(error instanceof Error)||!error.message.includes("Movement mode"))throw error;}
      if(!p.detail.modes.length)p.options=p.options.filter(o=>o.source!=="mode");
    }
    if(p.detail&&p.id>0)p.detail.magic=(await readActiveManaInTransaction(tx,p.id)).pools.length>0;
    injuries[p.id]=await readTimingLimbsInTransaction(tx,b.encounter,p.id);
    for(const o of p.options)if(["Grapple","Strength","Grappling"].includes(o.source)&&!o.cost){
      try{o.cost=grappleCost(b.actors.find(a=>a.id===p.id)?.hands??"",injuries[p.id]);}
      catch{o.label+=" · Review hands";o.cost=-1;}
    }
  }
  for(const poison of await readActivePoisons(tx,b.encounter)){
    const p=active.participants.find(p=>p.id===poison.characterId);
    // Only the G.O.D. knows how long it goes on.
    p?.detail?.poisons.push({id:poison.id,name:poison.name,about:viewer?undefined:poison.amount+" damage "+(poison.application==="full-body"?"to every part":"to one part")+
      (poison.frequency==="combat-rounds"?" each Round":" each step")+", "+poison.left+" more"});
  }
  for(const {actor:id,...effect} of await readLasting(tx,b.encounter))active.participants.find(p=>p.id===id)?.detail?.lasting.push(effect);
  if(!viewer)for(const {actor:id,id:use,name,round} of await readCreatureAbilityUsesInTransaction(tx,{encounter:b.encounter}))
    active.participants.find(p=>p.id===id)?.detail?.used.push({id:use,name,round});
  const records=await history(tx,c,b.encounter);
  const events=entries(records,b.actors,viewer);
  const costs=b.costs?.filter(r=>mayAct(b,r.actor)&&(viewer?r.actor===viewer:r.approved===undefined));
  const asks=b.asks?.filter(r=>mayAct(b,r.actor)&&(viewer?r.actor===viewer:!r.declined)).map(({id,actor:who,label,deed,cost,confirm,declined})=>({id,actor:who,label,declined,
    ...viewer?{}:{cost,confirm,usual:b.usual?.[usually(deed)]}}));
  const distances=b.distances?.filter(r=>mayAct(b,r.actor)&&(viewer?viewer===r.actor&&active.participants.some(a=>a.id===r.target):r.accepted===undefined))
    // Whom the G.O.D. added may be someone this player doesn't know about.
    .map((r):Distance=>viewer?{...r,hits:undefined,about:undefined}:r);
  const control=b.control??blank();
  const mine=viewer?control.standing[viewer]:undefined;
  const standing=mine?.owner===c.user?{ordinary:mine.ordinary,reaction:mine.reaction}:undefined;
  const automation=viewer||aside?undefined:{revision:saved!.revision,settings:control.settings,actors:control.actors,
    permissions:Object.entries(control.standing).map(([id,s])=>({id:Number(id),ordinary:s.ordinary,reaction:s.reaction}))};
  return {kind:"battle" as const,token:b.token,strains:viewer?undefined:b.strains,falls:await falls(tx,b,viewer),rolls:aside?[]:await fightRolls(tx,c,b,viewer),standing,automation,costs,asks,distances,injuries,responses,outcomes,going:going(b).filter(w=>active.participants.some(p=>p.id===w.caster)),held:held(b,viewer),setup:viewer||aside?undefined:await setup(tx,c),events,aside,elsewhere:others,...active};
}
export type BattleView=Awaited<ReturnType<typeof viewBattle>>;
