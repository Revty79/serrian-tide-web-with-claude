import "server-only";
import {lockMember,readBody} from "@/features/tabletop-operations/combat-damage-outcome-service";
import {applyDirectCreatureHealthInTransaction} from "@/features/tabletop-operations/direct-creature-health-service";
import {reconcileCombatRecoveryInTransaction} from "@/features/tabletop-operations/combat-spell-recovery-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {changeHealthInTransaction} from "@/features/active-state/active-health-service";
import {applyAreaDamage,applyAreaHealing,applyFullBodyDamage,applyFullBodyHealing,applyMovingHealing} from "@/features/active-state/health-rules";
import {readIncomingEffectEncounterTargetInTransaction} from "@/features/incoming-effects/incoming-effect-target-service";
import {resolveIncomingEffect} from "@/features/incoming-effects/resolve-incoming-effect";
import {partAmounts,resolveWholeBodyDamage} from "@/features/incoming-effects/whole-body";
import {reconcileFormLifecycleInTransaction} from "@/features/forms/form-runtime-service";
import {publishCharacterStateInvalidationInTransaction} from "@/features/tabletop-operations/tabletop-live-events";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {absorbed} from "@/features/durability/rules";
import {gearWears,wearArmor} from "@/features/durability/wear-service";
import {runtime} from "./clock";
import {told} from "./wear";
import {syncConditions} from "./conditions";
import {actor,type Battle,type Entry} from "./state";
import type {Order} from "./model";

async function present(tx:Tx,c:Context,b:Battle,id:number){
  const a=actor(b,id);
  ensure(!c.player&&!b.sealed.length&&!b.responding&&!a.absent&&!a.waiting,"Choose someone who is here, once the others have made their choices.");
  const member=await lockMember(tx,b.encounter,id);
  return {a,kind:member.npcKind??"race",body:await readBody(tx,id,member)};
}

/** What someone in the fight has left, and every place that can be hurt. Creatures of this fight have nowhere else to look it up. */
export async function readWounds(tx:Tx,c:Context,b:Battle,id:number){
  const {body}=await present(tx,c,b,id),seen=new Set<string>();
  return {damage:body.totalDamage,maximum:body.totalMaximumHp,parts:body.pools.map(({key,name,damage,maximumHp})=>({key,name,damage,maximum:maximumHp})),
    places:body.locations.flatMap(({number,name,poolKey})=>{
      if(!poolKey||seen.has(name+poolKey))return [];
      seen.add(name+poolKey);
      return [{number,name}];
    })};
}

/** A Creature of this fight keeps its Health with the fight. Everyone else has a sheet. */
async function change(tx:Tx,c:Context,b:Battle,id:number,kind:string,o:{kind:"health.damage"|"health.heal";amount:number;part?:string;number?:number;moves?:boolean;parts?:Record<string,number>}){
  if(id<0){
    await applyDirectCreatureHealthInTransaction(tx,{encounterId:b.encounter,sceneId:b.scene,sessionId:c.session!,campaignId:c.campaign,participantId:id,
      effectKind:o.kind,amount:o.amount,application:o.moves?"moves-on":o.part?"area":"full-body",poolKey:o.part,hitLocationNumber:o.number,partAmounts:o.parts});
    return;
  }
  await changeHealthInTransaction(tx,id,kind,(state,anatomy)=>o.kind==="health.damage"?
    o.part?applyAreaDamage(state,anatomy,o.part,o.amount):applyFullBodyDamage(state,anatomy,o.amount,o.parts):
    o.moves?applyMovingHealing(state,anatomy,o.amount):o.part?applyAreaHealing(state,anatomy,o.part,o.amount):applyFullBodyHealing(state,o.amount));
}
/** Limbs and minds that come back, and Forms that Health holds, follow at once. */
async function settle(tx:Tx,c:Context,b:Battle,id:number){
  if(id>0){
    await reconcileFormLifecycleInTransaction(tx,{characterIds:[id],cause:"Health changed in a fight"});
    await publishCharacterStateInvalidationInTransaction(tx,id);
  }
  await reconcileCombatRecoveryInTransaction(tx,await runtime(tx,c,b.encounter),id);
  b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
  await syncConditions(tx,b);
}

/** Damage to one part that nothing protects. */
export async function hurt(tx:Tx,c:Context,b:Battle,{id,kind,...o}:{id:number;kind:string;amount:number;part:string;number?:number}){
  await change(tx,c,b,id,kind,{kind:"health.damage",...o});
  await settle(tx,c,b,id);
}

/** A fall, a fire or anything else that hurts someone without an attack. What protects them counts, unless the G.O.D. says nothing does. */
export async function injure(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"injure"}>):Promise<Entry[]>{
  const {a,kind,body}=await present(tx,c,b,o.actor);
  ensure(a.unable!=="dead",a.name+" is already dead.");
  const place=o.location===undefined?undefined:body.locations.find(l=>l.number===o.location&&l.poolKey);
  ensure(place||o.location===undefined,"Choose a part of their body.");
  let damage=o.amount,healing=0,parts:Record<string,number>|undefined,worn:Record<string,number>={};
  if(o.protected){
    const input={effect:{label:o.name,amount:o.amount,harmful:true},hitLocationKey:place?String(place.number):null,
      target:await readIncomingEffectEncounterTargetInTransaction(tx,await runtime(tx,c,b.encounter),a.id),
      source:{damageType:o.type??null,magical:false,sourceKind:null,weaponFamily:"none" as const,itemProperties:[],itemTags:[],mechanicalEffectKind:"health.damage" as const,conditionName:null}};
    const found=place?resolveIncomingEffect(input):resolveWholeBodyDamage(input);
    worn=absorbed(found).worn;
    const open=found.issues.every(({code})=>code==="part-protection")?found.parts?.filter(({damage})=>damage===null)??[]:[];
    if(open.length){
      ensure(o.partly!==undefined,"Armor covers only some of this part of "+a.name+": "+open.map(({poolKey,name})=>body.pools.find(({key})=>key===poolKey)?.name??name).join(", ")+". Say how much gets through there.");
      parts=Object.fromEntries(found.parts!.map(({poolKey,damage})=>[poolKey,damage??o.partly!]));
      damage=Math.max(...Object.values(parts));
    }else{
      ensure(found.finalEffect||o.type,a.name+"'s armor protects differently against each kind of damage, or something else about them does. Choose the kind first.");
      ensure(found.finalEffect,a.name+" · "+found.issues.map(({message})=>message).join(" ")+" Enter what gets through, and take the tick off their protection.");
      damage=found.finalEffect.damage;healing=found.finalEffect.healing;parts=partAmounts(found);
    }
  }
  if(damage||healing){
    await change(tx,c,b,a.id,kind,{kind:damage?"health.damage":"health.heal",amount:damage||healing,part:place?.poolKey??undefined,number:place?.number,parts});
    await settle(tx,c,b,a.id);
  }
  const where=place?place.name:"every part of the body";
  const does=healing?"heals "+healing+" · "+where:!damage?"nothing gets through":
    parts?body.pools.map(({key,name})=>name+" "+(parts![key]??damage)).join(", "):damage+" damage · "+where;
  const wear=a.id>0&&await gearWears(tx,c.campaign)?await wearArmor(tx,a.id,worn,"injure:"+b.token,b.encounter):[];
  return [{summary:a.name+" · "+o.name+" · "+does+".",actors:[a.id],evidence:{order:o,damage,healing,parts},private:a.hidden},...wear.flatMap(w=>told(b,w))];
}

/** The G.O.D. gives someone Health back. Nobody rises from the dead by it. */
export async function mend(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"mend"}>):Promise<Entry[]>{
  const {a,kind,body}=await present(tx,c,b,o.actor);
  const inParts=body.pools.reduce((sum,{damage})=>sum+damage,0),hurt=Math.max(body.totalDamage,inParts);
  ensure(hurt>0,a.name+" isn't hurt.");
  const part=body.pools.find(({key})=>key===o.part);
  ensure(part||o.way!=="part","Choose a part of their body.");
  const all=o.amount===undefined;
  await change(tx,c,b,a.id,kind,{kind:"health.heal",amount:o.amount??hurt,moves:all||o.way==="moves-on",part:all||o.way!=="part"?undefined:part!.key});
  await settle(tx,c,b,a.id);
  const after=(await present(tx,c,b,a.id)).body.totalDamage,back=Math.max(0,body.totalDamage-after);
  return [{summary:a.name+" · "+(after?back+" Health back.":"All their Health back.")+(a.unable==="dead"?" They are still dead.":""),
    actors:[a.id],evidence:{order:o,damage:{was:body.totalDamage,now:after}},private:a.hidden}];
}
