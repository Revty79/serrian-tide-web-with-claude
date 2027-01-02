import "server-only";
import {manualPart} from "@/features/mechanical-effects/manual";
import type {SpellCastPlan} from "@/features/characters/character-spell-runtime";
import {createHash} from "node:crypto";
import {previewFirearmAttackInTransaction,readAimPointsInTransaction,readBodyPartsInTransaction} from "@/features/tabletop-operations/firearm-attack-service";
import {choiceDraft,firearmCommand,type CombatChoice} from "@/features/tabletop-operations/authored-choice";
import {assertActionChoiceAuthority,previewCombatDeclarationInTransaction,type ActionDeclarationActor} from "@/features/tabletop-operations/action-declaration-service";
import {calculateFinalPercentileTarget,signedModifier,targetModifier} from "@/features/tabletop-operations/percentile-resolution";
import {initiativeAffordabilityIssue} from "@/features/tabletop-operations/initiative-affordability";
import {handsLeft} from "@/features/tabletop-operations/combat-injury-timing";
import {readTimingLimbsInTransaction} from "@/features/tabletop-operations/combat-injury-timing-service";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {sql} from "drizzle-orm";
import {index} from "@/features/tabletop-map/model";
import {stepVector} from "@/features/tabletop-map/travel";
import {runtime} from "./clock";
import {freeHand,holding} from "./hands";
import {site} from "./admission";
import {checkHandling} from "./inventory";
import {handling,prepare} from "./equipment";
import {aim,groups,pickPeople,selectSpell} from "./magic";
import {reached} from "./delay";
import {sources} from "./catalog";
import {recognized,actor,initiative,mayAct,type Actor,type Review,type Measure,type Battle,type Locked,type Area} from "./state";
import type {Selection} from "./model";

function convert(feet:number,unit:string){
  switch(unit.trim().toLowerCase()){
    case "ft":case "feet":case "foot":return feet;
    case "m":case "metres":case "meters":return feet*.3048;
    case "yd":case "yards":return feet/3;
    default:ensure(false,"Check the unit for this attack before using it.");
  }
}
export function controller(a:Actor,owner:string):ActionDeclarationActor{
  return a.player?{authority:"player",userId:a.player,characterId:a.id}:{authority:"god-owner",userId:owner};
}

export async function list(tx:Tx,c:Context,b:Battle,id:number){
  const a=actor(b,id);
  ensure(mayAct(b,id)&&!b.paused);
  const context=await runtime(tx,c,b.encounter);
  const who=controller(a,context.ownerUserId);
  await assertActionChoiceAuthority(tx,context,who,id);
  const options=await sources(tx,context,a.id,who.userId);
  if(id>0&&a.capacity.sourceKind!=="creature-npc")options.push(...await handling(tx,context,who,id,options));
  return {context,who,options};
}

export async function candidate(tx:Tx,c:Context,b:Battle,id:number,selection:Selection){
  const {context,who,options}=await list(tx,c,b,id);
  const source=options.find(s=>s.key===selection.key);
  ensure(source&&!source.unavailable,"That source is unavailable. Review your equipment and current abilities.");
  const a=actor(b,id),target=b.actors.find(p=>p.id===selection.target&&!p.waiting&&!p.absent&&(!a.player||recognized(p,a)));
  ensure(target,"Choose an available target.");
  if(source.unarmed==="arm")ensure(await freeHand(tx,b,a),"They have no free hand for that.");
  if(source.position)ensure(!a.player&&selection.position,"Confirm melee reach for this older attack.");
  else ensure(!selection.position);
  const attack=!source.preparation&&["weapon","creature-attack","race-natural-attack"].includes(source.kind);
  ensure(!attack||target.id!==a.id,"Choose another target.");
  // Holding someone takes at least one hand, or two when the G.O.D. says so. Striking the captive is part of the hold.
  const captives=holding(b,a);
  if(captives&&source.kind==="weapon"&&target.heldBy!==a.id)
    ensure(handsLeft(source.handedness??"",await readTimingLimbsInTransaction(tx,b.encounter,a.id,true),
      captives,selection.hands),"You need a free hand for this weapon. Let go first, or use something else.");
  const s=b.field&&await site(tx,c,b.field);
  const feetTo=(from:Actor,to:Actor)=>{const {x,y}=stepVector(from.at!,to.at!,s!.area.width,s!.wrap);return Math.hypot(x,y)*s!.field.feet;};
  // Several people for one attack. A player asks the G.O.D. for that, and who a blast or an area reaches is the G.O.D.'s word alone.
  const wide=attack&&(source.rangeMode==="aoe"||!!source.blast),others=[...selection.others??[]].sort((x,y)=>x-y);
  ensure(!others.length||attack&&(wide?!a.player:!source.modes?.length),"This hits one target.");
  ensure(new Set(others).size===others.length&&!others.includes(target.id),"Choose everyone once.");
  const around=s&&a.player&&a.at?s.vision(a.at,{id:a.id,owner:a.player}):undefined;
  for(const other of others){
    const p=b.actors.find(v=>v.id===other&&!v.waiting&&!v.absent);
    ensure(p&&(p.id!==a.id||wide)&&(!a.player||recognized(p,a)&&(!around||p.at&&around.has(index(p.at,s!.area.width)))),"Choose people who are here.");
  }
  ensure(selection.called===undefined||!others.length&&!wide,"What hits several people can't be aimed at one part of the body.");
  const choice:CombatChoice={participantId:id,targetIds:[target.id,...others],source,weaponHands:selection.hands};
  const targeted=source.kind==="spell"||source.kind==="item"&&source.ref.startsWith("item-power:");
  ensure(targeted||!selection.spell&&!selection.areas&&!selection.leaveOut&&!selection.add);
  ensure(!selection.risk||source.kind==="spell");
  if(selection.risk)choice.risksLife=true;
  ensure(selection.components===undefined||source.kind==="spell");
  ensure(targeted||!selection.delay);
  choice.components=selection.components;
  choice.healFirst=selection.heal;
  let placed:ReturnType<typeof aim>|undefined;
  let picked:ReturnType<typeof pickPeople>={};
  if(targeted){
    const {groups:spec,reach,terms}=await groups(tx,id,who.userId,source.ref);
    const most=terms.components?.count??0;
    ensure((selection.components??0)<=most,most?"Use up to "+most+(most===1?" component.":" components."):"This Spell has no component.");
    ensure(!selection.delay||terms.delayed,"This Spell has no Release (Delayed).");
    ensure(!selection.delay||!reached(selection.delay,b.engine.runtime),"Choose a moment that is still to come.");
    const spell=selectSpell(id,spec,selection.spell??[]);
    ensure((spell.targetIds[0]??id)===target.id);
    const visible=s&&a.at&&s.vision(a.at,{id:a.id,owner:a.player??""});
    picked=pickPeople(reach,selection);
    for(const other of picked.leaveOut??[])ensure(b.actors.some(v=>v.id===other&&!v.waiting&&!v.absent&&(!a.player||recognized(v,a))),"Choose someone who is here to leave out.");
    for(const other of [...spell.targetIds,...picked.add?.map(p=>p.id)??[]]){
      const p=b.actors.find(v=>v.id===other&&!v.waiting&&!v.absent);
      ensure(p&&(!a.player||recognized(p,a)&&(!s||p.at&&visible?.has(index(p.at,s.area.width)))),"Choose visible spell targets.");
    }
    Object.assign(choice,spell);
    if(s)placed=aim(a,b,s,spec,{...spell.spellSelections.targetGroups,"":spell.itemTargetIds??[]},selection.areas);
    else ensure(!selection.areas,"There is no map to place this on.");
  }
  let distance:number|undefined;
  if(s){
    ensure(a.at&&target.at&&(!a.player||s.vision(a.at,{id:a.id,owner:a.player}).has(index(target.at,s.area.width))),"Choose a visible target.");
    distance=feetTo(a,target);
  }
  let measure:Measure|undefined;
  ensure(attack||selection.called===undefined);
  const aimable=attack&&!wide&&!others.length?await readAimPointsInTransaction(tx,b.encounter,target.id):[];
  if(selection.called!==undefined){
    const part=aimable.find(p=>p.location===selection.called);
    ensure(part,"They have no such part to aim at.");
    choice.calledShot={locationNumber:part.location,label:part.name,objective:part.name,penalty:part.penalty,reason:"Called shot · "+part.name};
  }
  if(attack){
    // A punch or a kick has no reach on record. It gets to the next square.
    if(source.unarmed&&s)for(const p of b.actors)if(choice.targetIds.includes(p.id)){
      const {x,y}=p.at?stepVector(a.at!,p.at,s.area.width,s.wrap):{x:Infinity,y:0};
      ensure(Math.max(Math.abs(x),Math.abs(y))<=1,p.name+" is out of reach.");
    }
    const mode=source.rangeMode==="hybrid"?selection.mode:source.rangeMode;
    ensure(mode==="melee"||mode==="ranged"||mode==="aoe","Choose melee or ranged.");
    const unit=source.distanceUnit??"ft";
    const measured=distance===undefined?selection.distance??null:convert(distance,unit);
    if(mode==="melee"&&source.reach!=null&&measured!=null)ensure(measured<=source.reach,"Out of reach.");
    if(mode==="melee"&&source.reach!=null&&s)for(const p of b.actors)
      ensure(!others.includes(p.id)||p.at&&convert(feetTo(a,p),unit)<=source.reach,p.name+" is out of reach.");
    if(mode!=="aoe")choice.range={attackMode:mode,unit,distance:measured};
    // What its own text says about the area, for whoever has to decide who is in it.
    const about=!wide?undefined:source.description||(source.instanceId?(await rows<{text:string|null}>(tx,sql`select p.rules_text as text from campaign_character_firearm_state f
      join weapon_profiles p on p.id=f.loaded_ammunition_profile_id where f.item_instance_id=${source.instanceId}`))[0]?.text??undefined:undefined);
    if(wide||others.length)measure={key:source.key,actor:id,target:target.id,name:source.name,unit,...(wide?{wide,about}:{others})};
    if(mode==="ranged"){
      ensure(measured!==null,"Enter the distance to this target.");
      if(source.modes?.length){
        const firing=source.modes.find(m=>m.id===selection.firingMode);
        ensure(source.instanceId&&firing,"Select an exact weapon copy and firing mode.");
        ensure(firing.sustained||!selection.duration||selection.duration===1);
        choice.firearm={firingModeId:firing.id,aimInitiative:selection.aim??0,firingDurationInitiative:selection.duration??1};
      }else ensure(!selection.firingMode&&!selection.duration&&!selection.aim);
      measure={...measure,key:source.key,actor:id,target:target.id,name:source.name,distance:measured,unit,firingMode:choice.firearm?.firingModeId};
    }
  }
  return {context,who,choice,measure,distance,a,target,source,attack,placed,picked,aimable};
}

export function matching(b:Battle,m:Measure){
  return b.distances?.findLast(r=>r.actor===m.actor&&r.target===m.target&&r.key===m.key&&r.unit===m.unit&&r.distance===m.distance&&r.firingMode===m.firingMode&&(r.others??[]).join()===(m.others??[]).join());
}

export async function inspectSource(tx:Tx,c:Context,b:Battle,id:number,selection:Selection){
  if(selection.gear){
    const {context,who}=await list(tx,c,b,id);
    const result=await checkHandling(tx,b,context,who,id,selection);
    ensure(result.kind==="ready","Confirm the handling cost before proceeding.");
    return {context,who,review:result.review,handling:result.handling};
  }
  const {context,who,choice,measure,distance,a,target,source,attack,placed,picked,aimable}=await candidate(tx,c,b,id,selection);
  const called=choice.calledShot?.label;
  if(source.preparation){
    const {review,input}=await prepare(tx,b,context,who,id,source,selection);
    return {context,who,review,preparation:input};
  }
  ensure(!selection.rounds);
  const approval=measure&&a.player?matching(b,measure):undefined;
  if(measure&&a.player){
    ensure(approval?.accepted,"Ask the G.O.D. to confirm this first.");
    // Whoever has left since then isn't hit.
    choice.targetIds=[target.id,...(approval.hits??[]).filter(id=>b.actors.some(p=>p.id===id&&!p.waiting&&!p.absent))];
    if(measure.distance!==undefined)Object.assign(choice.range!,{distanceRulingRequestId:approval.id,beyondLongModifier:approval.modifier,beyondLongReason:approval.reason});
  }
  const ruling=measure?.distance===undefined?undefined:approval?.id;
  const range=measure?.distance===undefined?undefined:Math.round(measure.distance*10)/10+" "+measure.unit;
  const more=attack&&choice.targetIds.length>1?{others:choice.targetIds.slice(1)}:{};
  if(choice.firearm){
    const shot=firearmCommand(choice);
    const v=await previewFirearmAttackInTransaction(tx,context,who,shot);
    const data={key:source.key,name:source.name+" · "+v.firearm.firingModeName,target:target.id,...more,distance,range,approval:ruling,...(called?{called}:{}),
      cost:v.timing.firingInitiativeCost+v.timing.aimInitiativeCost,
      modifiers:v.modifiers.map(signedModifier),
      resources:[{name:v.firearm.ammunitionName+" ("+v.firearm.roundsLoaded+" loaded)",amount:v.delivery.declaredRounds}],
      effects:[v.range.label,"Aim "+v.timing.aimInitiativeCost+" · Fire "+v.timing.firingInitiativeCost,...v.rulingReasons],targetNumber:v.finalTarget};
    const review:Review={...data,review:createHash("sha256").update(JSON.stringify([b.token,id,data,v.firearm,shot])).digest("hex")};
    return {context,who,shot,review,aimable,healable:[] as string[]};
  }
  const draft={...choiceDraft(choice),...(source.position?{godNotes:selection.position!}:{})};
  const snap=await previewCombatDeclarationInTransaction(tx,context,who,draft);
  const frozen=snap.authoredSource;
  ensure(frozen&&snap.governing?.status!=="needs-god-ruling","Nothing says what is rolled for this. The G.O.D. sets it first, under Manage participant: Set missing costs or checks.");
  const modifiers=[...snap.explicitModifiers];
  const targetNumber=snap.governing?.rollOverTarget;
  const areas:Area[]=(Array.isArray(frozen.authoredData.targetGroups)?frozen.authoredData.targetGroups.flatMap(g=>
    g?.kind==="aoe"&&typeof g.id==="string"?[{id:g.id,label:String(g.label??"Area"),range:[g.rangeLabel,g.shapeLabel].filter(Boolean).join(" · ")||null,area:true,self:false,capacity:null,shape:g.shape}]:[]):[])
    .map(g=>placed?.areas.find(p=>p.id===g.id)??g);
  const parts=[...frozen.effects.filter(e=>e.instruction.targetGroupKind!=="aoe"),
    ...Array.isArray(frozen.authoredData.areaEffectTemplates)?frozen.authoredData.areaEffectTemplates as typeof frozen.effects:[]];
  // Healing for the whole body needs no part, and neither does an attack.
  const partly=parts.flatMap(({effect})=>effect?.kind==="health.heal"&&effect.scope!=="full-body"?effect.scope:[]),onePart=!!partly.length&&!partly.includes("moves-on");
  const healable=partly.length?await readBodyPartsInTransaction(tx,b.encounter,choice.targetIds.length?choice.targetIds:[a.id]):[];
  ensure(!selection.heal||healable.includes(selection.heal),"They have no such part to heal first.");
  const {life,castingCircumstance,terms,componentsUsed}=(frozen.authoredData.casting??{}) as Partial<SpellCastPlan>;
  const backlash=Array.isArray(frozen.authoredData.backlash)?{backlash:(frozen.authoredData.backlash as typeof frozen.effects).flatMap(({effect})=>effect?.kind==="health.damage"?effect.amount:[])}:{};
  const data={...picked,...backlash,...(selection.delay?{delay:selection.delay}:{}),...(terms&&Object.values(terms).some(Boolean)?{terms:{...terms,...(terms.components?{used:componentsUsed}:{})}}:{}),...(called?{called}:{}),...(selection.heal?{heals:selection.heal}:{}),...(life?{life:{...life,risked:!!selection.risk,...(castingCircumstance==="have-spell"?{}:{raw:true as const})}}:{}),
    ...(source.position?{position:selection.position}:{}),...(areas.length?{areas}:{}),...(placed&&Object.keys(placed.measured).length?{measured:placed.measured}:{}),...(choice.spellSelections?{targets:choice.targetIds}:{}),
    approval:ruling,range,key:source.key,name:source.name,target:target.id,...more,melee:choice.range?.attackMode==="melee",distance,cost:snap.initiativeCost,modifiers,
    resources:frozen.resourceCosts.map(r=>({name:r.kind==="life"?"Hit points, if it works":r.kind==="mana"?(r.resourceKey?r.resourceKey+" mana":"Mana"):r.resourceKey??r.kind,amount:r.amount})),
    effects:attack?[source.unarmed?"Base damage "+String(frozen.authoredData.damage)+" blunt":"Check for a hit, location, armor and damage"]:parts.map(({effect,instruction})=>{
      const side=instruction.affects==="allies"?" for allies":instruction.affects==="enemies"?" for enemies":"";
      switch(effect?.kind){
        case "condition.apply":return "Apply "+effect.name+side;
        case "modifier.apply":return effect.label+side;
        case "health.damage":return "Base damage "+effect.amount+(effect.application==="full-body"?" to every part of the body":"")+side;
        case "health.heal":return "Base healing "+effect.amount+(effect.scope==="full-body"?" in every injured part":effect.scope==="moves-on"?" in one part, and what is left moves on":" in one part")+side;
        case "manual":return manualPart(effect.title).name+side+" (by the G.O.D.)";
        default:return instruction.revival?"Back to life (by the G.O.D.)":"G.O.D. review";
      }
    }),
    targetNumber:targetNumber==null?null:calculateFinalPercentileTarget(targetNumber,modifiers.map(targetModifier)),
  };
  const review:Review={...data,review:createHash("sha256").update(JSON.stringify([b.token,a.id,data,frozen.identity,frozen.liveRevision,choice.spellSelections,choice.itemTargetIds])).digest("hex")};
  return {context,who,draft,review,aimable,healable,onePart};
}

export type Planned={id:number}&Awaited<ReturnType<typeof inspectSource>>;
export async function prepareSources(tx:Tx,c:Context,b:Battle,requests:Locked[]){
  const queue=[];
  for(const d of requests){
    const {source,use,target,path}=d.pick;
    if(source!=="authored"){ensure(!use);continue;}
    ensure(use&&target===undefined&&path===undefined);
    const prepared=await inspectSource(tx,c,b,d.actor,use);
    const review=prepared.review;
    ensure(review.review===use.review,"Your action changed. Review it before confirming.");
    const issue=prepared.preparation&&review.cost===0?null:initiativeAffordabilityIssue(review.cost,initiative(b,d.actor).currentInitiative);
    ensure(!issue,issue??"Insufficient Initiative.");
    ensure(!review.life||review.life.risked,"There isn't enough Mana for this.");
    d.review=review;
    queue.push({id:d.actor,...prepared});
  }
  return queue;
}
