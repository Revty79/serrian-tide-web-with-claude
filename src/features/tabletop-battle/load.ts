import "server-only";
import {sql} from "drizzle-orm";
import {carryingLoad,loadedMovement} from "@/features/characters/carrying";
import {readEffectiveFormInTransaction} from "@/features/forms/effective-form-service";
import {readInventoryPhysicsInTransaction} from "@/features/items/inventory-physical-service";
import {readCombatParticipantModifiersInTransaction} from "@/features/tabletop-operations/combat-modifier-timing-service";
import {rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {movement} from "./conditions";
import type {Actor,Battle} from "./state";

export type Burden={percent:number;note?:string;
  /** A weight or a capacity isn't recorded, so only the G.O.D. can say. */
  unknown?:boolean};

/** Creatures have no recorded weight or carrying capacity. */
async function body(tx:Tx,id:number){
  if(id<0)return;
  const [person]=await rows<{weight:number|null;strength:number|null}>(tx,sql`select p.weight,
    (select a.value from campaign_character_attribute a where a.character_id=c.id and a.attribute_key='STR') strength
    from campaign_character c join campaign_character_profile p on p.character_id=c.id where c.id=${id} and c.npc_kind<>'creature'`);
  return person;
}
async function capacity(tx:Tx,c:Context,id:number,strength:number|null){
  const form=await readEffectiveFormInTransaction(tx,id);
  const base=form?.kind==="race"?form.effective.attributes.STR:strength;
  if(base==null)return;
  const extra=(await readCombatParticipantModifiersInTransaction(tx,id,c.campaign))
    .filter(m=>m.channel==="attribute"&&m.targetKey==="STR").reduce((n,m)=>n+m.amount,0);
  const [row]=await rows<{most:number|null}>(tx,sql`select max_carry most from attribute_score_reference
    where attribute_key='STR' and score=${base+extra}`);
  return row?.most??undefined;
}

/** What someone carries, together with whoever they are holding on to (rulings 14, 34 and 35). */
export async function burden(tx:Tx,c:Context,b:Battle,a:Actor):Promise<Burden>{
  if(a.load)return {percent:a.load.movement,note:"The G.O.D. set this: "+a.load.reason};
  const captives=b.actors.filter(p=>p.heldBy===a.id&&!p.absent);
  // Without the numbers nothing slows someone down, except when they drag somebody along.
  const ask=(note:string):Burden=>captives.length?{percent:0,unknown:true,note}:{percent:100};
  const own=await body(tx,a.id);
  const most=own&&await capacity(tx,c,a.id,own.strength);
  if(most===undefined)return ask("How much "+a.name+" can carry isn't recorded.");
  let {known:carried,unknown:missing}=(await readInventoryPhysicsInTransaction(tx,a.id,{lock:false})).carriedWeight;
  for(const p of captives){
    const weight=(await body(tx,p.id))?.weight;
    if(weight==null)return ask("How much "+p.name+" weighs isn't recorded.");
    const gear=(await readInventoryPhysicsInTransaction(tx,p.id,{lock:false})).carriedWeight;
    carried+=weight+gear.known;missing=[...missing,...gear.unknown];
  }
  const load=carryingLoad(carried,most);
  const note=[load.percentOver?Number(load.percentOver.toFixed(1))+"% over what they can carry":"",
    load.betweenSteps?"between two steps, so the last full 10% counts":"",
    missing.length?"not weighed: "+missing.join(", "):""].filter(Boolean).join(" · ");
  return {percent:load.movementPercent,note:note||undefined};
}

/** Feet for each point of Initiative after what they carry. Their Initiative stays the same. */
export async function pace(tx:Tx,c:Context,b:Battle,a:Actor){
  const capacity=await movement(tx,c,a,b);
  const load=await burden(tx,c,b,a);
  return {capacity,load,speed:loadedMovement(capacity.baseMovement,load.percent)};
}
