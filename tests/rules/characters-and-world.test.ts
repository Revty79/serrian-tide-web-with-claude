import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {getAttributeModifier,getAttributeRollTarget,getBaseInitiative,getCharacterBaseMagic,getCharacterHp,getCharacterHpBreakdown,
  getCharacterManaProfiles,getCharacterMovementBaseValue,getCharacterSkillRanks,getCreationPurchasedSkillMaximum,getEffectiveSkillPoints,
  getMovementInitiative,getPurchasedSkillMaximum,getSkillRank,getSkillRollTarget,getSkillUnlockThreshold,getSpecialAbilityRollTarget,
  getSpellAccessLevelForManaPool,canAccessSupernaturalSkillAtLevel,evaluateCharacterReadiness} from "@/features/characters/character-rules";
import {describeBrokenLimit,givenPastLimits} from "@/features/characters/creation-limits";
import {getPrintableCharacterSkillRows} from "@/features/characters/character-print";
import {buildCharacterAdvancementTree,canPlayerAdvanceSkillWithExperience,getExperienceSpendingLedger,getInitialAdvancementAllocations,
  getMaximumAffordableSkillPoints,getSkillAdvancementCost} from "@/features/characters/character-advancement-rules";
import {getAttributePointsPastMaximum,getMaximumQuintessenceAttributeIncrease,getQuintessenceCost,getQuintessenceSpendingLedger} from "@/features/characters/quintessence-rules";
import {spellRecords} from "@/features/characters/spell-level";
import {createContainer,createEmptySpell} from "@/features/spell-construction/utilities/spellFactory";
import {getCampaignMoneyBreakdown,getCanonicalCreditsFromHoldings} from "@/features/characters/currency-rules";
import {generateRandomCharacterDraft} from "@/features/characters/random-character";
import type {CharacterAggregate,CharacterDraft,CharacterRaceAggregate,CharacterSkillReference} from "@/features/characters/models";
import {specialAbilityScore,validSpecialAbilityScore} from "@/features/special-abilities/score";
import {resolveCalledCheckSource} from "@/features/tabletop-operations/called-check";
import {calculateContainerPhysics,emptyContainerPhysicalProfile,resolveContainedElapsedTime,type PhysicalGraph,type PhysicalItem} from "@/features/items/container-physics";
import {adjustSubstanceQuantity} from "@/features/items/container-rules";
import {getEffectiveShopPrice} from "@/features/shops/shop-builder";
import {resolveCreatureHpPoolMaximum,resolveCreatureTotalMaximumHp,resolveEffectiveCreatureStatistics} from "@/features/creatures/creature-size-rules";
import {calculateCreatureChallengeRating,type ChallengeRatingCreatureLike} from "@/features/creatures/challenge-rating";
import {applyRaceEvolutionTransition,appliedRaceEvolutionAdjustments,emptyRaceEvolutionTransition,removeRaceEvolutionAdjustments} from "@/features/races/race-evolution-transition";
import {emptyEvolutionRequirement,evaluateEvolutionGroups} from "@/features/evolutions/evolution-requirements";
import {emptyFormAccessRequirement,evaluateFormAccess} from "@/features/forms/form-access";
import {emptyRaceFormMechanics} from "@/features/races/race-form-mechanics";
import {resolveFormSkillInputs,resolveRaceFormMechanics} from "@/features/forms/effective-form-mechanics";
import {buildRecursiveSkillLibrary} from "@/features/skills/recursive-skill-library";
import {assertCampaignSkillAllocationChanges,createCampaignSkillAccess} from "@/features/campaigns/campaign-skill-access";
import {initial,type Lamp} from "@/features/tabletop-environment/model";
import {perspective,sight} from "@/features/tabletop-environment/sight";
import {canHandle,reset} from "@/features/tabletop-environment/hazard-policy";
import type {Hazard} from "@/features/tabletop-environment/hazard-model";
import type {Terrain} from "@/features/tabletop-map/terrain";
import type {Room} from "@/features/tabletop-map/model";

// Expected numbers are worked out by hand from the rules. A test marked `todo`
// waits for the owner's answer (docs/rules/rules-check-2026-12-31.md) and is expected to fail.

const keys=["STR","DEX","CON","INT","WIS","CHR"] as const;
const skill=(id:number,name:string,more:Partial<CharacterSkillReference>={}):CharacterSkillReference=>({id,name,classification:"standard",tier:1,
  primaryAttribute:"STR",secondaryAttribute:null,definition:"",spellLevel:null,manaCost:null,spellDocumentJson:null,...more});
const link=(skillId:number,value:number|null)=>({skillId,skillName:"",skillClassification:"standard",linkType:"Skill",value});
const race=(skillLinks:CharacterRaceAggregate["skillLinks"]=[],baseMagic=3,cap=60):CharacterRaceAggregate=>({race:{id:3,name:"Human",size:"Medium",baseMagic,
  ageMin:18,ageMax:80,ageRangeText:"",physicalDescription:"",racialQuirkName:"",quirkSuccessEffect:"",quirkFailureEffect:""},
  attributeCaps:keys.map(attributeKey=>({attributeKey,maxValue:cap})),movementModes:[{movementMode:"Walk",baseValue:2,notes:""}],skillLinks});
const catalog=[skill(1,"Athletics"),skill(2,"Climbing",{tier:2}),skill(3,"Rope Work",{tier:3}),skill(4,"Swimming",{tier:2,primaryAttribute:"DEX"}),
  skill(5,"Awareness",{primaryAttribute:"WIS"}),skill(6,"Night Sight",{classification:"special ability",tier:null,primaryAttribute:null}),
  skill(7,"Spellcraft",{classification:"magic access",primaryAttribute:"WIS"}),skill(8,"Channeling",{classification:"sphere",primaryAttribute:"WIS"})];
const parents=[[2,1],[3,2],[4,1]].map(([skillId,relatedSkillId],sortOrder)=>({skillId,relatedSkillId,relationshipType:"parent",sortOrder}));
type Row={id:number;skillId:number;parent:number|null;points:number};
const draftRows=(rows:Row[])=>rows.map(r=>({draftId:r.id,skillId:r.skillId,parentDraftId:r.parent,points:r.points}));
const attributes=(more:Partial<CharacterDraft["attributes"]>={})=>({STR:25,DEX:25,CON:25,INT:25,WIS:25,CHR:25,...more});
const draft=(rows:Row[],more:Partial<CharacterDraft["attributes"]>={})=>({attributes:attributes(more),skillAllocations:draftRows(rows)}) as CharacterDraft;
const lineage=(rows:Row[],more:Partial<CharacterDraft["attributes"]>={},selected:CharacterRaceAggregate|null=null)=>({context:{characterId:9,npcKind:"race" as const},
  attributes:attributes(more),allocations:rows.map(r=>({id:r.id,characterId:9,skillId:r.skillId,parentAllocationId:r.parent,points:r.points})),
  skillCatalog:catalog,skillRelationships:parents,race:selected});
const checkTarget=(input:ReturnType<typeof lineage>,path:number[])=>{
  const r=resolveCalledCheckSource(input,{kind:"skill",endpointSkillId:path.at(-1)!,rootToEndpointSkillIds:path});
  assert.equal(r.status,"resolved");return r.status==="resolved"?r.originalTarget:null;
};
const aggregate=(more:Partial<CharacterAggregate>={},campaign:Partial<CharacterAggregate["campaign"]>={})=>({character:{id:9,campaignId:12,isNpc:false,npcKind:"race"},
  profile:{raceId:null,baseMagicSteps:0,fatePoints:null,creditsRemaining:100,experience:0,totalExperience:0},attributes:[],attributeReferenceCatalog:[],skillAllocations:[],items:[],itemInstances:[],
  currencyHoldings:[],campaign:{id:12,attributePoints:200,skillPoints:30,maxStartingSkill:10,pointsToUnlockNextTier:5,maxPointsInSkill:75,startingCreditAmount:100,
    currencySystem:"Credits",fatePointMethod:"Assigned",assignedFatePoints:3,allowedSystems:["Tier 1","Tier 2","Tier 3"],derivedCurrencies:[],...campaign},
  allowedRaces:[{id:3,name:"Human"}],selectedRace:race(),skillCatalog:catalog,skillRelationships:parents,personalSpellbook:[],authorizedItems:[],
  derivedAbilities:[],derivedAbilityOwnerships:[],derivedAbilityStatuses:[],effectiveDerivedAbilityIds:[],...more}) as unknown as CharacterAggregate;

/* Characters */

test("an Attribute check needs 100 minus the score, and the modifier is +0 from 21 to 29",()=>{
  assert.equal(getAttributeRollTarget(35),65);
  for(const [score,modifier] of [[1,-5],[5,-4],[10,-3],[15,-2],[20,-1],[21,0],[29,0],[30,1],[34,1],[35,2],[50,5]])assert.equal(getAttributeModifier(score),modifier,`score ${score}`);
});
test("Health is Constitution times 2 plus a quarter for each step, plus the modifier, rounded up",()=>{
  assert.deepEqual([getCharacterHp(25),getCharacterHp(30),getCharacterHp(20),getCharacterHp(10)],[50,61,39,17]);
  assert.equal(getCharacterHp(25,1),57); // 25 × 2.25 = 56.25
  assert.deepEqual(getCharacterHpBreakdown(61).pools.map(p=>p.hp),[7,10,10,10,10,19]); // 10%, four at 15%, 30%, each rounded up
});
test("Base Initiative is 1 plus a fifth of Dexterity, and movement multiplies it",()=>{
  assert.deepEqual([4,5,25,30].map(getBaseInitiative),[1,2,6,7]);
  assert.equal(getMovementInitiative(25,2),12);
  assert.equal(getMovementInitiative(25,getCharacterMovementBaseValue(2,2)),15); // two steps: 2.5 × 6
});
test("Base Magic and Base Movement start from the Race and gain a quarter for each step",()=>{
  assert.equal(getCharacterBaseMagic(3,2),3.5);assert.equal(getCharacterBaseMagic(null,1),.25);assert.equal(getCharacterMovementBaseValue(3,1),3.25);
});
test("a first tier Skill adds the Attribute modifier; deeper tiers add their points to the parent's rank",()=>{
  assert.equal(getSkillRank(0,5,40,2),0);
  assert.equal(getSkillRank(10,1,null,1),11);assert.equal(getSkillRollTarget(30,11),59);
  assert.equal(getSkillRank(5,1,11,2),16);assert.equal(getSkillRollTarget(30,16),54);
});
test("the sheet, the printed sheet and the table all use the same Skill target",()=>{
  const rows=[{id:1,skillId:1,parent:null,points:10},{id:2,skillId:2,parent:1,points:5},{id:3,skillId:3,parent:2,points:2},{id:4,skillId:4,parent:1,points:4}];
  const more={STR:30,DEX:40},people=race([link(2,3)]),d=draft(rows,more);
  // Athletics 10+1=11 → 59. Climbing 11+5+3=19 → 51. Rope Work 19+2=21 → 49. Swimming uses Dexterity: 11+4=15 → 45.
  const expected=[59,51,49,45],ranks=getCharacterSkillRanks(d,catalog,people);
  assert.deepEqual(rows.map(r=>ranks.get(r.id)),[11,19,21,15]);
  assert.deepEqual(getPrintableCharacterSkillRows(aggregate(),d,people).map(r=>r.target),expected);
  const input=lineage(rows,more,people);
  assert.deepEqual([[1],[1,2],[1,2,3],[1,4]].map(path=>checkTarget(input,path)),expected);
});
test("an untrained Skill falls back to its nearest trained parent, then to the Attribute",()=>{
  assert.equal(checkTarget(lineage([{id:1,skillId:1,parent:null,points:10}],{STR:30}),[1,2]),59);
  assert.equal(checkTarget(lineage([],{STR:30}),[1,2]),70);
});
test("points from a Race count towards the Skill's number and use up part of its maximum",()=>{
  const people=race([link(1,8)]);
  assert.equal(getEffectiveSkillPoints(5,people,1),13);
  assert.equal(getPurchasedSkillMaximum(catalog[0],75,8),67);
  assert.equal(getCreationPurchasedSkillMaximum(catalog[0],10,75,8),10);  // the starting limit is on points bought
  assert.equal(getCreationPurchasedSkillMaximum(catalog[0],10,75,70),5);
});
test("a new Character may not go over a Race cap, the points allowed, or open a tier too soon",()=>{
  const full=(more:Partial<CharacterDraft["attributes"]>,rows:Row[])=>{
    const profile={raceId:3,age:20,sex:"x",heightFeet:5,heightInches:1,weight:9,skinColor:"x",eyeColor:"x",hairColor:"x",deity:"x",definingMarks:"x",
      personality:"x",goals:"x",secrets:"x",backstory:"x",motivations:"x",fatePoints:3,baseMagicSteps:0};
    return evaluateCharacterReadiness({...draft(rows,more),name:"Ash",profile,items:[],itemInstances:[],currencyHoldings:[]} as unknown as CharacterDraft,
      aggregate({},{attributePoints:150,skillPoints:12}),race([],3,40));
  };
  const good=[{id:1,skillId:1,parent:null,points:7},{id:2,skillId:2,parent:1,points:5}];
  assert.ok(full({},good).attributesComplete);assert.ok(full({},good).skillsComplete);
  assert.ok(!full({STR:41,DEX:9},good).attributesComplete);   // over the cap
  assert.ok(!full({STR:26},good).attributesComplete);         // 151 points
  assert.ok(!full({},[{...good[0],points:4},{...good[1],points:8}]).skillsComplete); // 4 does not open tier 2 (5 needed)
  assert.ok(!full({},[{...good[0],points:11},{...good[1],points:1}]).skillsComplete); // over the starting limit of 10
  assert.ok(!full({},[{id:2,skillId:2,parent:null,points:12}]).skillsComplete);       // tier 2 without its parent
  // The page and the server say which Skill it is, and why.
  assert.deepEqual(full({},[{...good[0],points:4},{...good[1],points:8}]).skillIssues,["Climbing needs 5 points in Athletics first."]);
  assert.deepEqual(full({},[{...good[0],points:11},{...good[1],points:1}]).skillIssues,["Athletics has 11 points. 10 is the most at the start."]);
  assert.deepEqual(full({},[{id:2,skillId:2,parent:null,points:12}]).skillIssues,["Climbing: The Skill path is missing, cyclic, or no longer matches the Skill library."]);
});
test("a sheet isn't saved past the points, the Race's maximum or the prices, unless the G.O.D. sets the limits aside",()=>{
  const people=race([],3,40),saved=(more:Partial<CharacterDraft["attributes"]>)=>aggregate({attributes:Object.entries({...draft([],more).attributes}).map(([attributeKey,value])=>({characterId:9,attributeKey,value})) as CharacterAggregate["attributes"]},{attributePoints:150,skillPoints:12});
  const refused=(limits:"creation"|"maximum"|"none",more:Partial<CharacterDraft["attributes"]>,rows:Row[]=[],stored:Partial<CharacterDraft["attributes"]>={})=>
    describeBrokenLimit(limits,{...draft(rows,more),items:[],itemInstances:[],currencyHoldings:[]} as unknown as CharacterDraft,saved(stored),people,{skillIssues:[],frameworkIssues:[]});
  const points=(n:number)=>[{id:1,skillId:1,parent:null,points:n}];
  assert.equal(refused("creation",{}),null);
  assert.equal(refused("creation",{STR:26}),"Character Attributes exceed the Campaign Attribute Point budget.");
  assert.equal(refused("creation",{STR:41,DEX:9}),"STR exceeds the selected Race maximum.");
  assert.equal(refused("creation",{},points(13)),"Character Skill allocations exceed the Campaign Skill Point budget.");
  assert.equal(refused("none",{STR:90},points(99)),null);
  // A finished Character has grown past the starting points. Only the Race's maximum holds, and what Quintessence bought past it stays.
  assert.equal(refused("maximum",{STR:40,DEX:40},points(99)),null);
  assert.equal(refused("maximum",{STR:41}),"Strength stops at 40 for this Race. Only Quintessence goes past it.");
  assert.equal(refused("maximum",{STR:43},[],{STR:43}),null);
  assert.equal(refused("maximum",{STR:44},[],{STR:43}),"Strength stops at 43 for this Race. Only Quintessence goes past it.");
});
test("what the G.O.D. gives past the limits stays with a Character that is still being made",()=>{
  const people=race([],3,40),profile={raceId:3,age:20,sex:"x",heightFeet:5,heightInches:1,weight:9,skinColor:"x",eyeColor:"x",hairColor:"x",deity:"x",definingMarks:"x",
    personality:"x",goals:"x",secrets:"x",backstory:"x",motivations:"x",fatePoints:3,baseMagicSteps:0};
  const sheet=(more:Partial<CharacterDraft["attributes"]>,points:number)=>({...draft([{id:1,skillId:1,parent:null,points}],more),name:"Ash",profile,items:[],itemInstances:[],currencyHoldings:[]}) as unknown as CharacterDraft;
  const stored=(at:CharacterDraft,given:CharacterAggregate["profile"]["creationGiven"]=null,campaign={attributePoints:150,skillPoints:10})=>{
    const a=aggregate({attributes:Object.entries(at.attributes).map(([attributeKey,value])=>({characterId:9,attributeKey,value})) as CharacterAggregate["attributes"],
      skillAllocations:[{id:1,characterId:9,skillId:1,parentAllocationId:null,points:at.skillAllocations[0].points}] as CharacterAggregate["skillAllocations"]},campaign);
    return {...a,profile:{...a.profile,creationGiven:given}};
  };
  // 5 Attribute Points, a Strength past the Race, and a Skill past the start. Inside the limits there is nothing to keep.
  const gift=sheet({STR:45,DEX:10},12),given=givenPastLimits(gift,stored(sheet({},10)),people);
  assert.deepEqual(given,{attributePoints:5,skillPoints:2,attributes:{STR:45},skills:{1:12}});
  assert.equal(givenPastLimits(sheet({},10),stored(sheet({},10)),people),null);
  // Its player goes on from there, moves the points around, and can finish it.
  const after=stored(gift,given),refused=(next:CharacterDraft,from=after)=>describeBrokenLimit("creation",next,from,people,evaluateCharacterReadiness(next,from,people));
  assert.equal(refused(gift),null);assert.equal(refused(sheet({STR:40,DEX:15},12)),null);
  assert.equal(refused(sheet({STR:45,DEX:11},12)),"Character Attributes exceed the Campaign Attribute Point budget.");
  assert.equal(refused(sheet({STR:46,DEX:9},12)),"STR exceeds the selected Race maximum.");
  assert.equal(refused(sheet({STR:45,DEX:10},13)),"Character Skill allocations exceed the Campaign Skill Point budget.");
  const ready=(next:CharacterDraft,limits?:"none",from=after)=>{const {attributesComplete,skillsComplete}=evaluateCharacterReadiness(next,from,people,limits);return [attributesComplete,skillsComplete];};
  assert.deepEqual(ready(gift),[true,true]);assert.deepEqual(ready(sheet({},10)),[false,false]);
  // Without the gift none of it holds, unless the G.O.D. finishes it with the limits set aside.
  assert.deepEqual(ready(gift,undefined,stored(gift)),[false,false]);assert.deepEqual(ready(gift,"none",stored(gift)),[true,true]);
  // What isn't used yet stays. Once the G.O.D. takes points away, only what is still past the limits does.
  const unused=stored(sheet({STR:40,DEX:12},12),given);
  assert.equal(givenPastLimits(sheet({STR:40,DEX:12},12),unused,people)?.attributePoints,5);
  assert.equal(givenPastLimits(sheet({STR:40,DEX:11},12),unused,people)?.attributePoints,1);
  // A Campaign that gives fewer points later gives fewer to everyone.
  assert.equal(refused(sheet({STR:40,DEX:15},12),stored(gift,given,{attributePoints:140,skillPoints:10})),"Character Attributes exceed the Campaign Attribute Point budget.");
});
test("a random Character spends exactly the Campaign's points and breaks none of its limits",()=>{
  let seed=7;const random=()=>(seed=(seed*48271)%2147483647)/2147483647;
  const a=aggregate(),people=race([link(5,4)]);
  const base={...draft([]),name:"",profile:{...a.profile},items:[],itemInstances:[],currencyHoldings:[]} as unknown as CharacterDraft;
  for(let n=0;n<150;n++){
    const {draft:made}=generateRandomCharacterDraft(a,people,base,{name:"",raceId:3,focus:"balanced",magic:"none",equipment:"mixed",temperament:"bold"},random);
    const result=evaluateCharacterReadiness(made,a,people);
    assert.equal(result.attributesUsed,200);assert.equal(result.skillPointsUsed,30);assert.ok(result.attributesComplete&&result.skillsComplete);
  }
});

/* Advancement */

test("a Skill point costs the Skill's current number in Experience, and the first point costs 10",()=>{
  assert.equal(getSkillAdvancementCost(0,3),13);assert.equal(getSkillAdvancementCost(10,3),33);assert.equal(getSkillAdvancementCost(25,1),25);
  assert.equal(getMaximumAffordableSkillPoints(10,32,75),2);assert.equal(getMaximumAffordableSkillPoints(74,999,75),1);
});
test("the cost counts points given by the Race",()=>{
  const a=aggregate({selectedRace:race([link(1,8)]),skillAllocations:[{id:1,characterId:9,skillId:1,skillName:"",skillClassification:"standard",skillTier:1,primaryAttribute:"STR",
    parentAllocationId:null,points:4,createdAt:"",updatedAt:""}]});
  assert.equal(buildCharacterAdvancementTree(a,getInitialAdvancementAllocations(a)).find(e=>e.skill.id===1)!.currentSkillNumber,12);
});
test("spending Experience never goes below zero and is added to the amount spent in the Character's life",()=>{
  assert.deepEqual(getExperienceSpendingLedger(50,140,33),{experience:17,totalExperience:173});
  assert.throws(()=>getExperienceSpendingLedger(32,0,33));
});
test("a Special Ability cannot be started with Experience, only improved once the Character has it",()=>{
  assert.equal(canPlayerAdvanceSkillWithExperience(catalog[5],0),false);assert.ok(canPlayerAdvanceSkillWithExperience(catalog[5],0,true));
});
test("Quintessence: 5 for an Attribute point, 10 for a Fate Point, 25 for a quarter step, 1 for 10 Experience",()=>{
  assert.deepEqual((["attribute","fatePoints","hpMultiplier","baseMovement","baseMagic","experience"] as const).map(kind=>getQuintessenceCost(kind,2)),[10,20,50,50,50,2]);
  assert.deepEqual(getQuintessenceSpendingLedger({purchaseType:"experience",quantity:3,quintessence:5,totalQuintessence:1,experience:7,totalExperience:9}),
    {quintessence:2,totalQuintessence:4,experience:37,totalExperience:9});
});
test("past the maximum an Attribute point costs 10 Quintessence, whenever you like and without an end",()=>{
  const price=(currentAttributeValue:number,quantity:number)=>
    getQuintessenceCost("attribute",quantity,getAttributePointsPastMaximum({currentAttributeValue,quantity,maximum:50}));
  assert.deepEqual([price(49,1),price(50,1),price(48,3),price(70,2)],[5,10,20,20]);
  assert.equal(getMaximumQuintessenceAttributeIncrease({quintessence:23,currentAttributeValue:48,maximum:50}),3);
});
test("a Special Ability's score is its best investment plus the Race's, and it needs 100 minus that score",()=>{
  const score=specialAbilityScore(6,[{skillId:6,points:20},{skillId:6,points:30}],[{skillId:6,value:7}]);
  assert.equal(score,37);assert.equal(getSpecialAbilityRollTarget(score),63);
  assert.ok(validSpecialAbilityScore(100));assert.ok(!validSpecialAbilityScore(101));
});
test("mana is the Skill's number times Base Magic, and it decides which Spells can be learned",()=>{
  const rows=draftRows([{id:1,skillId:7,parent:null,points:1},{id:2,skillId:8,parent:null,points:5}]);
  assert.equal(getCharacterManaProfiles({skillAllocations:rows},catalog,race())[0].manaPool,15);
  assert.deepEqual([0,1,11,12,31,32,71,72,141,142].map(getSpellAccessLevelForManaPool),
    [null,"Apprentice","Apprentice","Novice","Novice","Master","Master","High Master","High Master","Grand Master"]);
  const spell=(spellLevel:string|null)=>skill(20,"Ember",{classification:"spell",tier:null,spellLevel});
  assert.ok(canAccessSupernaturalSkillAtLevel(spell("Novice"),catalog[6],"Novice"));
  assert.ok(!canAccessSupernaturalSkillAtLevel(spell("Master"),catalog[6],"Novice"));
  assert.equal(getSkillUnlockThreshold(catalog[6],5),1);assert.equal(getSkillUnlockThreshold(catalog[0],5),5);
});
test("a Spell written on the site is learned at the level its construction gives, an official one at its recorded level",()=>{
  // Target 1 + damage 3 and 2 for each more point + Short range 4. Novice is 11 to 20, Master is 21 to 50.
  const written=(points:number)=>({skillId:20,extensionType:"spell-construction",dataJson:JSON.stringify({...createEmptySpell(),
    containers:[{...createContainer(),id:"target",rangeRuleId:"short",effects:[{id:"damage",ruleId:"damage",quantity:points,description:"Burns"}]}]})});
  assert.deepEqual(spellRecords([written(3)]).get(20),{spellLevel:"Novice",manaCost:12});
  assert.deepEqual(spellRecords([written(15)]).get(20),{spellLevel:"Master",manaCost:36});
  const official={skillId:20,extensionType:"spell-import-source",dataJson:JSON.stringify({spreadsheetReference:{masteryLabel:"Apprentice",statedSpellCost:"9"}})};
  assert.deepEqual(spellRecords([written(15),official]).get(20),{spellLevel:"Apprentice",manaCost:9});
  const ember=skill(20,"Ember",{classification:"spell",tier:null,...spellRecords([written(3)]).get(20)});
  assert.ok(canAccessSupernaturalSkillAtLevel(ember,catalog[6],"Novice"));assert.ok(!canAccessSupernaturalSkillAtLevel(ember,catalog[6],"Apprentice"));
});

/* Money, shops and packs */

const coin=(id:number,name:string,creditsPerUnit:number)=>({id,campaignId:12,name,description:"",creditsPerUnit,sortOrder:id});
test("a balance is shown in the largest coins first and never rounded away",()=>{
  const coins=[coin(1,"Gold",100),coin(2,"Silver",10)];
  const even=getCampaignMoneyBreakdown(230,"Derived Currency",coins);
  assert.deepEqual(even.entries.map(e=>e.quantity),[2,3]);assert.equal(even.leftover,null);
});
test("the coins and what is left over are always worth the whole balance",()=>{
  // The owner's answer of December 31, 2026: change below the smallest coin is kept and shown.
  const worth=(credits:number,coins:ReturnType<typeof coin>[])=>{
    const {entries,leftover}=getCampaignMoneyBreakdown(credits,"Derived Currency",coins);
    return [getCanonicalCreditsFromHoldings(coins,entries.map(e=>({currencyId:e.id,quantity:e.quantity}))),leftover?.credits??0];
  };
  assert.deepEqual(worth(122,[coin(1,"Gold",100),coin(2,"Silver",10)]),[120,2]);
  assert.deepEqual(worth(99.85,[coin(1,"Mark",1)]),[99,.85]);
  assert.deepEqual(worth(30,[coin(1,"Crown",25),coin(2,"Mark",10)]),[25,5]);
});
test("a Shop's own price replaces the Item's, even at zero, and no price means not for sale",()=>{
  assert.equal(getEffectiveShopPrice(40,25),25);assert.equal(getEffectiveShopPrice(40,0),0);assert.equal(getEffectiveShopPrice(40,null),40);assert.equal(getEffectiveShopPrice(null,null),null);
});
const thing=(itemId:number,name:string,weightLb:number|null,volumeL:number|null,container:Partial<PhysicalItem["container"]&object>|null=null):PhysicalItem=>({itemId,name,weightLb,volumeL,
  longestDimensionCm:10,container:container&&{...emptyContainerPhysicalProfile(),...container}});
const packed=(quantity:number):PhysicalGraph=>({instances:[{instanceId:1,itemId:1,containerInstanceId:null}],
  stacks:[{itemId:3,ownedQuantity:quantity,looseQuantity:0,allocations:[{containerInstanceId:1,quantity}]}]});
test("a pack weighs itself plus what is inside, and refuses more than it can hold",()=>{
  const items=[thing(1,"Backpack",3,10,{maxWeightLb:20}),thing(3,"Ration",1,.5)];
  const load=(n:number)=>calculateContainerPhysics(packed(n),items);
  assert.equal(load(20).carriedWeight.known,23);assert.deepEqual(load(20).containers[0].problems,[]);assert.match(load(21).containers[0].problems.join(),/weight capacity/);
  assert.match(calculateContainerPhysics(packed(1),[items[0],thing(3,"Ration",null,.5)]).containers[0].problems.join(),/not authored/);
  assert.equal(calculateContainerPhysics(packed(20),[thing(1,"Bag",3,10,{containedWeightBehavior:"contents-weightless"}),items[1]]).carriedWeight.known,3);
});
test("time in a pack inside a pack multiplies, and a stopped pack stops everything in it",()=>{
  const graph:PhysicalGraph={stacks:[],instances:[{instanceId:1,itemId:1,containerInstanceId:null},{instanceId:2,itemId:2,containerInstanceId:1}]};
  const items=(inner:"slowed"|"suspended")=>[thing(1,"Chest",3,10,{timeBehavior:"accelerated",timeMultiplier:4}),thing(2,"Box",1,1,{timeBehavior:inner,timeMultiplier:inner==="slowed"?.5:null})];
  assert.equal(resolveContainedElapsedTime(graph,items("slowed"),2,10,{}).elapsed,20);assert.equal(resolveContainedElapsedTime(graph,items("suspended"),2,10,{}).elapsed,0);
});
test("a waterskin never gives more than it holds or takes more than it fits",()=>{
  assert.equal(adjustSubstanceQuantity(2,.5,"draw",3),1.5);assert.equal(adjustSubstanceQuantity(2,1,"add",3),3);
  assert.throws(()=>adjustSubstanceQuantity(2,2.5,"draw",3));assert.throws(()=>adjustSubstanceQuantity(2,1.5,"add",3));
});

/* Races, evolutions and Forms */

const individual=(STR:number,hpMultiplierSteps=0)=>({attributes:keys.map(attributeKey=>({attributeKey,value:attributeKey==="STR"?STR:25})),hpMultiplierSteps,baseMovementSteps:1,baseMagicSteps:0});
test("a Race Evolution leaves actual Attributes alone, changes the steps as written, and is refused below zero",()=>{
  const path=(value:number)=>({...emptyRaceEvolutionTransition(),attributes:[{key:"STR" as const,operation:"add" as const,value:10}],hpMultiplierSteps:{operation:"add" as const,value}});
  const after=applyRaceEvolutionTransition(path(2),individual(45,1));
  assert.deepEqual(after.attributes,individual(45).attributes);assert.equal(after.hpMultiplierSteps,3);assert.equal(after.baseMovementSteps,1);
  assert.throws(()=>applyRaceEvolutionTransition(path(-2),individual(45,1)));
});
test("a Return takes back only what the Evolution gave, so later advancement stays",()=>{
  const gain=appliedRaceEvolutionAdjustments(individual(30,2),individual(40,0)); // +10 Strength, −2 steps
  const back=removeRaceEvolutionAdjustments(individual(48,3),gain);
  assert.equal(back.attributes[0].value,38);assert.equal(back.hpMultiplierSteps,5);
  assert.throws(()=>removeRaceEvolutionAdjustments(individual(9,3),gain));
});
test("an Evolution needs every requirement in one group, or all of another; a written ruling waits for the G.O.D.",()=>{
  const facts={owner:"race" as const,age:19,currentExperience:7,totalExperience:42,context:{owner:"race" as const,attributes:{},skillPoints:new Map([[1,5]]),possessedSkillIds:new Set([1,5])},
    forms:[],ownerPresent:false,ownerItemIds:null,individualItemIds:new Set<number>(),conditionNames:[]};
  const need=(type:"age"|"skill"|"manual",groupNumber:number,more:object,sortOrder=0)=>({...emptyEvolutionRequirement(`${type}${groupNumber}`,groupNumber,type),sortOrder,...more});
  const status=(...requirements:ReturnType<typeof need>[])=>evaluateEvolutionGroups({mode:"requirements",requirements},facts).status;
  const old=need("age",0,{requiredValue:30}),trained=need("skill",1,{skillId:1,operator:"gte",requiredValue:5});
  assert.equal(status(old),"not-eligible");assert.equal(status(old,trained),"eligible");
  assert.equal(status(old,need("skill",0,{skillId:1,operator:"gte",requiredValue:5},1)),"not-eligible");
  assert.equal(status(need("manual",0,{manualCategory:"milestone",notes:"Crossed the reef"})),"god-review");
});
test("a Form checks the Character's normal self and never its own gains",()=>{
  const rule=(requiredValue:number)=>({mode:"requirements" as const,requirements:[{...emptyFormAccessRequirement("might",0,"attribute"),attributeKey:"STR" as const,requiredValue}]});
  const context={owner:"race" as const,attributes:{STR:30},possessedSkillIds:new Set<number>()};
  assert.equal(evaluateFormAccess(rule(30),context).status,"available");assert.equal(evaluateFormAccess(rule(31),context).status,"locked");
});
test("a Form changes Attributes for as long as it lasts and leaves the saved Character alone",()=>{
  const mechanics=emptyRaceFormMechanics();mechanics.attributeAdjustments.STR=15;mechanics.attributeAdjustments.INT=-5;
  const saved=attributes({STR:30}),form=resolveRaceFormMechanics(race(),saved,mechanics);
  assert.equal(form.attributes.STR,45);assert.equal(form.attributes.INT,20);assert.equal(form.movement[0].baseValue,2);assert.equal(saved.STR,30);
  assert.deepEqual(resolveFormSkillInputs([],[{skillId:5,linkType:"Skill",value:10} as never],catalog).map(r=>[r.skillId,r.points]),[[5,0]]);
});
test("a Campaign can bar a Skill path; old points on it stay but cannot change",()=>{
  const library=buildRecursiveSkillLibrary(catalog,parents.map((row,index)=>({...row,id:index+1})));
  const access=createCampaignSkillAccess(library,["Tier 1","Tier 2","Tier 3"],[{skillId:2,pathKey:"1>2"}]);
  assert.ok(access.resolve([1]).allowed);assert.ok(!access.resolve([1,2]).allowed);assert.ok(!access.resolve([1,2,3]).allowed);assert.ok(access.resolve([1,4]).allowed);
  assert.ok(!access.resolve([7]).allowed); // Spellcraft is off in this Campaign
  const row=(points:number)=>[{id:1,skillId:1,parentAllocationId:null,points:9},{id:2,skillId:2,parentAllocationId:1,points}];
  assert.doesNotThrow(()=>assertCampaignSkillAllocationChanges(access,row(4),row(4)));
  assert.throws(()=>assertCampaignSkillAllocationChanges(access,row(4),row(5)));assert.throws(()=>assertCampaignSkillAllocationChanges(access,row(4),row(4).slice(0,1)));
});

/* Creatures */

const beast=(size:string,values:Record<string,number>)=>({core:{size},attributes:Object.entries(values).map(([attributeKey,value])=>({attributeKey,value}))});
test("a Creature's Size multiplies every Attribute, and Health then follows the Character rule",()=>{
  const large=beast("Large",{Strength:40,Constitution:40});
  assert.equal(resolveEffectiveCreatureStatistics(large).attributeValues.Strength,50);
  assert.equal(resolveCreatureTotalMaximumHp(large),105); // 50 × 2 + 5
  assert.equal(resolveCreatureTotalMaximumHp(large,-200),0);assert.equal(resolveCreatureHpPoolMaximum(105,15),16);
  assert.equal(resolveEffectiveCreatureStatistics(beast("Small",{Dexterity:30})).attributeValues.Dexterity,22.5);
});
const canon=(path:string)=>JSON.parse(readFileSync(`data/canon/${path}`,"utf8"));
const seed=canon("source/serrian-tide-creature-seed.json"),rewards=canon("serrian-tide-cr-xp-canon.json").rewards as {challengeRating:number;killXp:number}[];
const references=seed.challengeReference.map((r:{challengeRating:number})=>({...r,killXp:rewards.find(x=>x.challengeRating===r.challengeRating)!.killXp}));
const rated=(more:Partial<ChallengeRatingCreatureLike>)=>calculateCreatureChallengeRating({core:{challengeRatingAdjustment:0},attacks:[],movement:[],hitLocations:[],abilities:[],defenses:[],...more},references);
test("Challenge Rating averages accuracy and damage, takes the better of that and defence, then adds special abilities",()=>{
  // The best attack is the lowest number because checks roll over. 75 is CR 8 and damage 5 is CR 13: 10.5 → 11.
  const creature={attacks:[{attackPercentage:75,damage:"5"},{attackPercentage:90,damage:"1"}],movement:[{initiative:24}],hitLocations:[{naturalArmor:0,soak:4}]};
  assert.equal(rated(creature).calculatedRating,11);
  const special=rated({...creature,abilities:[{crImpact:"Moderate"}],defenses:[{crImpact:"Major"}],core:{challengeRatingAdjustment:4}});
  assert.equal(special.calculatedRating,20);assert.equal(special.finalRating,24);assert.equal(special.killXp,75);
  assert.equal(rated({...creature,core:{challengeRatingAdjustment:49}}).finalRating,50);
});

/* Sight, light and hazards */

const me={id:1,owner:"one"},friend={id:2,owner:"two"};
// One row of ten squares. Sight reaches a chosen distance, or the whole row when none is set.
const hall:Terrain={width:10,height:1,inside:p=>p.x>=0&&p.x<10&&p.y===0,wrap:x=>x,cell:()=>({clear:true,opaque:false,barrier:false}),
  visible:(p,range=10)=>new Set(Array.from({length:10},(_,x)=>x).filter(x=>Math.abs(x-p.x)<=range))} as Terrain;
const at=(x:number,owner:string)=>({x,y:0,map:"hall",step:1,facing:"south" as const,seen:{},owner});
const board:Room={entry:"hall",locations:{1:at(1,"one"),2:at(8,"two")}};
const lamp=(source:Lamp["source"],x:number,range:number,on=true):Lamp=>({id:`${source}${x}`,version:1,source,label:source,range,at:{x,y:0},on,reason:"test"});
const seen=(state=initial())=>[...sight(hall,board.locations[1],me,state).direct].sort((a,b)=>a-b);
test("in the dark only lit squares and night sight show, and Darkness beats a light",()=>{
  const state={...initial(),dark:true};
  assert.deepEqual(seen(state),[1]);
  assert.deepEqual(seen({...state,lamps:[lamp("Torch",5,1)]}),[1,4,5,6]);
  assert.deepEqual(seen({...state,lamps:[lamp("Torch",5,1,false)]}),[1]);
  assert.deepEqual(seen({...state,lamps:[lamp("Torch",5,1),lamp("Darkness",6,0)]}),[1,4,5]);
  assert.deepEqual(seen({...state,senses:{1:{owner:"one",range:10,night:2,reason:"cat eyes"}}}),[0,1,2,3]);
  assert.deepEqual(seen({...state,senses:{1:{owner:"someone else",range:10,night:2,reason:"cat eyes"}}}),[1]);
});
test("shared sight shows more ground but never gives a line of sight for an action",()=>{
  const state=initial();state.fog.share=true;state.senses={1:{owner:"one",range:1,night:0,reason:""},2:{owner:"two",range:1,night:0,reason:""}};
  const view=perspective(hall,board,me,[me,friend],state);
  assert.deepEqual([...view.shown].sort((a,b)=>a-b),[0,1,2,7,8,9]);assert.deepEqual([...view.direct].sort((a,b)=>a-b),[0,1,2]);
});
test("manual fog shows only what the G.O.D. reveals",()=>{
  const state=initial();state.fog.mode="manual";assert.deepEqual(seen(state),[1]);
  state.areas=[{x:4,y:0,end:{x:5,y:0},show:true}];assert.deepEqual(seen(state),[1,4,5]);
});
test("each way of handling a trap is tried once by each Character until the G.O.D. resets it",()=>{
  const trap={id:"t",by:"god",name:"Plate",state:"Armed",attempts:[{actor:me,verb:"Disarm",status:"Failed"}],bypassed:[],readers:[],hits:1} as unknown as Hazard;
  assert.equal(canHandle(trap,me,"Disarm"),false);assert.ok(canHandle(trap,me,"Bypass"));assert.ok(canHandle(trap,friend,"Disarm"));
  reset(trap);assert.ok(canHandle(trap,me,"Disarm"));assert.equal(trap.hits,0);
});
