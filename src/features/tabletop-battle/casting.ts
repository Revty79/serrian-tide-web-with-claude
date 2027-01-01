import "server-only";
import {eq} from "drizzle-orm";
import {campaignSessionEncounterActionDeclaration as declaration} from "@/db/tabletop-operations-schema";
import type {PractitionerLevel} from "@/features/spell-construction/models/rules";
import {resolveCharacterSkillLineageSelection} from "@/features/items/character-weapon-governance";
import {loadCharacterSkillLineageInputInTransaction} from "@/features/items/character-weapon-governance-service";
import {parseLockedActionDeclarationSnapshot} from "@/features/tabletop-operations/action-declaration";
import {defendWhileCasting} from "@/features/tabletop-operations/combat-casting";
import {isCasting} from "@/features/tabletop-operations/initiative-runtime";
import {readRollModifiersInTransaction} from "@/features/active-state/roll-modifiers-service";
import {calculateFinalPercentileTarget,resolvePercentileCheck} from "@/features/tabletop-operations/percentile-resolution";
import {governingSkillIds} from "@/features/tabletop-operations/roll-mechanical-snapshot";
import {readEffectiveRollSnapshotInTransaction,recordRollInTransaction} from "@/features/tabletop-operations/roll-runtime-service";
import {loadInitiativeEngineInTransaction} from "@/features/tabletop-operations/runtime-integration-service";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {endWork} from "./contact";
import {throwing} from "@/features/tabletop-multiplayer/dice";
import {hold} from "./dice";
import {giveLifeForManaInTransaction,readLifeToGiveInTransaction} from "@/features/active-state/active-mana-service";
import type {Order} from "./model";
import {actor,type Battle,type Entry} from "./state";

/** The Spell this person is casting, and how well they can defend meanwhile. */
export async function casting(tx:Tx,c:Context,b:Battle,id:number,opportunity:number){
  const span=b.engine.pendingActions.find(p=>p.actorCharacterId===id&&isCasting(p));
  const work=span&&b.work.find(w=>w.id===span.id);
  if(!work?.declaration)return;
  const [row]=await tx.select({locked:declaration.lockedSnapshotJson}).from(declaration).where(eq(declaration.id,work.declaration));
  const spell=parseLockedActionDeclarationSnapshot(row?.locked).authoredSource?.authoredData as
    {casting?:{caster?:{practitionerLevel?:PractitionerLevel}}}|undefined;
  const input=id>0?await loadCharacterSkillLineageInputInTransaction(tx,id):undefined;
  const owned=input?.allocations.filter(a=>input.skillCatalog.some(s=>s.id===a.skillId&&s.name.trim().toLowerCase()==="combat casting"))??[];
  const skill=input&&owned.length===1?resolveCharacterSkillLineageSelection(input,{kind:"skill",allocationId:owned[0].id}):null;
  const modifiers=skill?await readRollModifiersInTransaction(tx,id,{kind:"other",skillIds:governingSkillIds(skill.rollGoverningSourceSnapshot)}):[];
  const target=skill?calculateFinalPercentileTarget(skill.source.originalTarget,modifiers):null;
  const roll=b.casting?.[opportunity];
  const rolled=roll?(await readEffectiveRollSnapshotInTransaction(tx,{campaignId:c.campaign,userId:c.user,readAs:"god-owner",canRecordGodOnly:false},roll)).mechanicalSnapshot?.resolution.outcome:undefined;
  return {work,skill,modifiers,target,...defendWhileCasting(spell?.casting?.caster?.practitionerLevel??null,skill?100-skill.source.originalTarget:null,rolled)};
}

/** Hit points or Constitution for Mana, in the middle of a fight. It costs no Initiative. */
export async function giveLife(tx:Tx,b:Battle,o:Extract<Order,{op:"giveLife"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(a.id>0&&!a.absent&&!a.waiting&&!a.unable,a.name+" can't do that now.");
  const life=await readLifeToGiveInTransaction(tx,a.id);
  ensure(life.mana.pools.some(p=>p.system===o.system),"There is no "+o.system+" Mana to add to.");
  ensure(o.amount<=((o.kind==="constitution"?life.constitution:life.hitPointsLeft)??0),"They don't have that much left to give.");
  const given=await giveLifeForManaInTransaction(tx,{characterId:a.id,system:o.system,kind:o.kind,amount:o.amount});
  const pool=given.mana.pools.find(p=>p.system===o.system);
  return [{summary:a.name+" gave "+o.amount+(o.kind==="constitution"?" Constitution":o.amount===1?" hit point":" hit points")+" for Mana.",actors:[a.id],private:a.hidden,
    evidence:{order:o,hitPointsLeft:given.health.total.remainingHp,mana:pool?.currentMana}}];
}

/** Gives up the Spell, or rolls Combat Casting to keep it going. The defense itself is chosen afterwards. */
export async function interruptedCaster(tx:Tx,c:Context,b:Battle,id:number,opportunity:number,choice:"stop-casting"|"combat-casting",dice?:number):Promise<Entry[]>{
  const spell=await casting(tx,c,b,id,opportunity),a=actor(b,id);
  ensure(spell,"That Spell has already ended.");
  if(choice==="stop-casting"){
    if(b.casting)delete b.casting[opportunity];
    await endWork(tx,c,b,spell.work,true,"Given up to defend.");
    b.engine=await loadInitiativeEngineInTransaction(tx,b.encounter);
    return [{summary:a.name+" gave up "+spell.work.label+" to defend.",actors:[id],evidence:{work:spell.work.id}}];
  }
  ensure(spell.canRoll&&spell.skill&&spell.target!==null);
  const roll=await recordRollInTransaction(tx,{campaignId:c.campaign,userId:c.user,readAs:a.player?"player":"god-owner",canRecordGodOnly:!a.player,characterId:a.player?id:null},
    {sessionId:c.session!,sceneId:b.scene,encounterId:b.encounter,rollerCharacterId:id,purposeKind:"ability",
      ...await throwing(tx,c,a,dice),label:"Combat Casting",mechanical:{governingSource:spell.skill.rollGoverningSource,modifiers:spell.modifiers}});
  const {outcome}=resolvePercentileCheck({originalTarget:spell.target,resultTotal:roll.resultTotal});
  (b.casting??={})[opportunity]=roll.id;
  await hold(tx,c,b,a,dice,{roll:roll.id});
  return [{summary:a.name+" rolled "+roll.resultTotal+" for Combat Casting. "+(outcome==="success"?"They can defend and keep casting.":"It didn't help this time."),
    actors:[id],evidence:{roll:roll.id,target:spell.target,outcome}}];
}
