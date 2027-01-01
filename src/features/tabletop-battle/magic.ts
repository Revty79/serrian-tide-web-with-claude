import "server-only";
import {and,eq} from "drizzle-orm";
import {itemPower,itemPowerConstruction,itemPowerEffect,itemPowerSource} from "@/db/item-schema";
import {skillExtension} from "@/db/skill-schema";
import {parseSpellDocument} from "@/features/spell-construction/spellDocumentCodec";
import {resolveItemPowerConstruction} from "@/features/items/item-powers";
import {analyzeSpellTargetGroups,spellReach,type SpellReach} from "@/features/spell-construction/spell-target-groups";
import {castingTerms,type CastingTerms} from "@/features/spell-construction/casting-terms";
import {prepareCharacterSpellCastInTransaction} from "@/features/characters/character-spell-runtime-service";
import {resolveSpellCastTargetSelection} from "@/features/characters/character-spell-runtime";
import {rangeLimit} from "@/features/spell-construction/combat-range";
import {stepVector} from "@/features/tabletop-map/travel";
import {index} from "@/features/tabletop-map/model";
import {ensure,type Tx} from "@/features/tabletop-session/authority";
import {directed,type Grid,type Spot} from "./area";
import {landing} from "./landing";
import {actor,type Actor,type Area,type Picked,type TargetGroup,type Battle} from "./state";
import type {Site} from "./admission";

type Authored=ReturnType<typeof analyzeSpellTargetGroups>["groups"][number];
const describe=(g:Authored):TargetGroup=>({id:g.id,label:g.label,range:[g.rangeLabel,g.shapeLabel].filter(Boolean).join(" · ")||null,
  area:g.kind==="aoe",self:g.selfTargeted,capacity:g.capacity,rule:g.rangeRuleId,limit:rangeLimit(g.rangeRuleId),shape:g.shape,
  centered:g.kind==="aoe"&&g.rangeRuleId==="self"});

type Spec={groups:TargetGroup[];reach:SpellReach;terms:CastingTerms};
const nobody:SpellReach={leaveOut:0,add:0,sides:[]};

async function itemGroups(tx:Tx,power:number):Promise<Spec>{
  const [source]=await tx.select({document:itemPowerConstruction.documentJson,learned:skillExtension.dataJson,level:itemPower.fixedPowerLevel})
    .from(itemPower).leftJoin(itemPowerConstruction,eq(itemPowerConstruction.itemPowerId,itemPower.id))
    .leftJoin(itemPowerSource,eq(itemPowerSource.itemPowerId,itemPower.id))
    .leftJoin(skillExtension,and(eq(skillExtension.skillId,itemPowerSource.sourceSkillId),eq(skillExtension.extensionType,"spell-construction")))
    .where(and(eq(itemPower.id,power),eq(itemPower.trigger,"activated")));
  ensure(source);
  const list:TargetGroup[]=[];
  let reach=nobody,terms:CastingTerms={};
  const document=source.document??source.learned;
  const [effect]=await tx.select({id:itemPowerEffect.id}).from(itemPowerEffect).where(eq(itemPowerEffect.itemPowerId,power)).limit(1);
  if(!document||effect)list.push({id:"",label:"Item target",range:null,area:false,self:false,capacity:1});
  if(document){
    const magic=resolveItemPowerConstruction(parseSpellDocument(document),source.level);
    ensure(magic.adapter.valid,"Check the item’s Magic before using it.");
    reach=spellReach(magic.spell);
    // An Item costs no Mana, so its components lower nothing.
    terms={...castingTerms(magic.spell),components:undefined};
    for(const g of analyzeSpellTargetGroups(magic.spell,magic.adapter.effects).groups){
      ensure(g.id);
      list.push(describe(g));
    }
  }
  return {groups:list,reach,terms};
}

export async function groups(tx:Tx,id:number,user:string,ref:string):Promise<Spec>{
  if(/^item-power:\d+$/.test(ref))return itemGroups(tx,Number(ref.slice(11)));
  ensure(/^(catalog|table):\d+$/.test(ref));
  const [kind,key]=ref.split(":");
  const result=await prepareCharacterSpellCastInTransaction(tx,{
    casterCharacterId:id,source:kind==="table"?{kind,tableSpellId:Number(key)}:{kind:"catalog",allocationId:Number(key)},
    selections:{targetGroups:{},applications:{}}
  },user,true);
  return {groups:result.authoredTargetGroups.map(describe),reach:result.plan.reach,terms:result.plan.terms};
}

export function selectSpell(id:number,groups:TargetGroup[],inputs:number[][]){
  const direct=groups.filter(g=>!g.area);
  ensure(inputs.length===direct.length,"Review every target group.");
  const entries=direct.map((g,i)=>{
    const {issue,selected}=resolveSpellCastTargetSelection({...g,selfTargeted:g.self},id,inputs[i]);
    ensure(!issue&&selected.length,"Check the number of targets for "+g.label+".");
    return [g.id,selected] as const;
  });
  return {targetIds:[...new Set(entries.flatMap(([,ids])=>ids))],
    itemTargetIds:entries.find(([key])=>!key)?.[1],
    spellSelections:{targetGroups:Object.fromEntries(entries.filter(([key])=>key)),applications:{}}};
}

/** Checks who the caster leaves out of an area or adds to the Spell. Only what the Spell was made with counts. */
export function pickPeople({leaveOut:allowed,add:more,sides}:SpellReach,{leaveOut=[],add=[]}:Picked):Picked{
  ensure(leaveOut.length<=allowed,allowed?"Leave out up to "+allowed+" with Exclude Target.":"This Spell has no Exclude Target.");
  ensure(add.length<=more,more?"Add up to "+more+" with Include Target.":"This Spell has no Include Target.");
  const ids=[...leaveOut,...add.map(a=>a.id)];
  ensure(new Set(ids).size===ids.length,"Choose each person only once.");
  ensure(sides.length<2||add.every(a=>a.as),"Say who counts as an ally and who as an enemy.");
  return {...leaveOut.length?{leaveOut}:{},...add.length?{add:add.map(({id,as})=>({id,
    ...sides.length?{as:sides.length>1?as:sides[0]==="allies"?"ally" as const:"enemy" as const}:{}}))}:{}};
}

/** Checks the range of a Spell on the map and where its areas start. Returns the areas and
 * the distances that meet their range. The G.O.D. still confirms what the map can't tell. */
export function aim(a:Actor,b:Battle,s:NonNullable<Site>,groups:TargetGroup[],chosen:Record<string,readonly number[]>,spots:Spot[]=[]){
  const {width,height}=s.area;
  const measured:Record<string,number>={};
  const visible=a.at&&a.player?s.vision(a.at,{id:a.id,owner:a.player}):undefined;
  function measure(g:TargetGroup,key:number|"area",to?:Spot["at"]){
    if(!g.rule||!a.at||!to)return;
    const {x,y}=stepVector(a.at,to,width,s.wrap);
    const feet=Math.hypot(x,y)*s.field.feet;
    ensure(g.limit==null||feet<=g.limit+1e-6,"Out of range. "+g.range+" reaches "+g.limit+" ft.");
    // "Touch" and "Melee Reach" have no exact distance in the rules. The next square always counts.
    const near=Math.max(Math.abs(x),Math.abs(y))<=1;
    if(g.limit!=null||g.rule==="line-of-sight"||near&&["touch","melee-reach"].includes(g.rule))measured[g.id+":"+key]=Number(feet.toFixed(3));
  }
  for(const g of groups)if(!g.area)for(const id of chosen[g.id]??[])measure(g,id,actor(b,id).at);
  const zones=groups.filter(g=>g.area);
  ensure(spots.length<=zones.length);
  const areas=zones.map((g,i):Area=>{
    ensure(a.at);
    if(!g.shape)return g;
    const {at,toward}=spots[i]??{};
    const spot={at:g.centered?a.at:at,toward};
    ensure(spot.at,"Choose where this lands on the map.");
    for(const p of [spot.at,toward])ensure(!p||p.x<width&&p.y<height,"Choose a square on this map.");
    ensure(!visible||visible.has(index(spot.at,width)),"Choose a visible square.");
    ensure(!directed(g.shape)||toward&&(toward.x!==spot.at.x||toward.y!==spot.at.y),"Choose which way it points.");
    measure(g,"area",spot.at);
    return {...g,spot:{at:spot.at,...directed(g.shape)?{toward}:{}}};
  });
  return {areas,measured};
}

export function areas(b:Battle,caster:number,groups:Area[],inputs:(number[]|{size?:number})[],grid?:Grid,picked?:Picked){
  ensure(groups.length===inputs.length,"Confirm everyone in each area, even when it is empty.");
  return Object.fromEntries(groups.map((g,i)=>{
    const ids=landing(b,caster,g,inputs[i],grid,picked);
    ensure(ids,!g.shape?.missing||!g.spot?"Choose who is in the area.":"The rules don’t say how "+(g.shape.missing==="degrees"?"wide this cone":"large this area")+" is. Enter it first.");
    ensure(ids.length===new Set(ids).size&&ids.every(id=>b.actors.some(a=>a.id===id&&!a.absent&&!a.waiting)),
      "Choose each present participant only once per area.");
    return [g.id,ids];
  }));
}
