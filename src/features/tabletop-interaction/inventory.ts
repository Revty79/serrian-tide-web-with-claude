import "server-only";
import {randomUUID} from "node:crypto";
import {and,asc,isNull,eq,sql} from "drizzle-orm";
import {item} from "@/db/item-schema";
import {catalogVisibilityPredicate} from "@/features/catalog-visibility/catalog-query";
import {campaignInventoryItem,campaignCharacterItem} from "@/db/realm-schema";
import {inventoryCustodyEvent,inventoryInstanceCustody,inventoryStackCustody} from "@/db/inventory-access-schema";
import {handleInventoryInTransaction} from "@/features/items/inventory-custody-service";
import {beginContainerMutation} from "@/features/items/inventory-containment-service";
import {assertExactInventoryAvailable,assertLooseStackAvailable} from "@/features/items/inventory-access-service";
import {assertCreatureVesselsUnboundInTransaction} from "@/features/creatures/creature-vessel-guards";
import {lockEquipmentStateCharacterInTransaction,validateEquipmentOwnershipMutationInTransaction,readCharacterEquipmentStateInTransaction,
  setInstanceEquipmentStateInTransaction,setStackEquipmentStateInTransaction,reconcileEquipmentAfterOwnershipMutationInTransaction} from "@/features/items/equipment-state-service";
import {publishCharacterStateInvalidationInTransaction} from "@/features/tabletop-operations/tabletop-live-events";
import {assertHandling,fighters,inFight} from "@/features/tabletop-battle/authority";
import {ensure,one,rows,type Tx,type Context} from "@/features/tabletop-session/authority";
import type {Intent,Lot,Target} from "./model";

export function catalog(tx:Tx,c:Context){
  return tx.select({id:item.id,name:item.name}).from(item).innerJoin(campaignInventoryItem,eq(campaignInventoryItem.itemId,item.id))
    .where(and(eq(campaignInventoryItem.campaignId,c.campaign),isNull(item.archivedAt),catalogVisibilityPredicate(item,c.user,"canon-and-mine")))
    .orderBy(asc(item.name),asc(item.id));
}
/** A copy `a` that stays with its owner: a container, or a gun that was loaded or readied. */
export const kept=sql`(a.loaded_rounds>0 or exists(select 1 from container_profiles where item_id=a.item_id)
  or exists(select 1 from campaign_character_firearm_state where item_instance_id=a.id)
  or exists(select 1 from firearm_magazine_attachment where weapon_instance_id=a.id or magazine_instance_id=a.id))`;
type Choice={item:number;instance:number|null;label:string;quantity:number};
export async function pack(tx:Tx,character:number){
  const [profile]=await rows<{version:number}>(tx,sql`select commerce_version as version from campaign_character_profile where character_id=${character}`);
  if(!profile)return {version:0,choices:[] as Choice[]};
  const choices=await rows<Choice>(tx,sql`select * from (
    select s.item_id item,null::integer as instance,i.name label,
      (s.quantity-coalesce((select sum(quantity) from inventory_stack_custody where character_id=s.character_id and item_id=s.item_id),0)
        -coalesce((select sum(quantity) from inventory_stack_location where character_id=s.character_id and item_id=s.item_id),0)
        -coalesce((select sum(quantity) from campaign_character_item_equipment_state where character_id=s.character_id and item_id=s.item_id),0))::int quantity
    from campaign_character_item s join items i on i.id=s.item_id where s.character_id=${character}
    union all
    select a.item_id,a.id,i.name,1 from campaign_character_item_instance a join items i on i.id=a.item_id
    where a.character_id=${character} and a.retired_at is null and a.equipment_state='inactive' and not ${kept}
    and not exists(select 1 from inventory_instance_custody where instance_id=a.id)
    and not exists(select 1 from inventory_instance_location where instance_id=a.id)
    ) q where quantity>0 order by label,item,instance`);
  return {version:profile.version,choices};
}
export type Carried=Choice&{
  /** Loaded, or with things in it: it can be dropped, and only they can pick it up. */
  own?:boolean};
/** What someone can let go of: what lies loose in their pack, and what they have in hand. From a body also what it wears. */
export async function carries(tx:Tx,id:number,worn=false):Promise<Carried[]>{
  const {choices}=await pack(tx,id),{instances,stacks}=await readCharacterEquipmentStateInTransaction(tx,id);
  // An attached magazine goes with its gun.
  const copies=await rows<{id:number;own:boolean}>(tx,sql`select id,${kept} as own from campaign_character_item_instance a where character_id=${id} and retired_at is null and (${worn} or equipment_state<>'worn')
    and not exists(select 1 from inventory_instance_custody where instance_id=a.id) and not exists(select 1 from inventory_instance_location where instance_id=a.id)
    and not exists(select 1 from firearm_magazine_attachment where magazine_instance_id=a.id)`);
  const result:Carried[]=[...choices];
  for(const {id:instance,own} of copies){
    const i=instances.find(i=>i.instanceId===instance);
    if(i&&!result.some(r=>r.instance===instance))result.push({item:i.itemId,instance,label:i.itemName+(i.state==="inactive"?"":i.state==="worn"?" · worn":" · in hand"),quantity:1,...own?{own}:{}});
  }
  for(const s of stacks){
    const ready=s.equippedQuantity+s.wieldedQuantity+(worn?s.wornQuantity:0),loose=result.find(r=>r.item===s.itemId&&r.instance===null);
    if(!ready)continue;
    if(loose)loose.quantity+=ready;
    else result.push({item:s.itemId,instance:null,label:s.itemName+(s.equippedQuantity+s.wieldedQuantity?" · in hand":" · worn"),quantity:ready});
  }
  return result;
}
/** What is in hand, or worn by a body, is let go of first. Returns it with the version of the inventory it then belongs to. */
export async function free(tx:Tx,id:number,{item,instance,amount}:Omit<NonNullable<Intent["cargo"]>,"inventory">,worn=false){
  const loose=(await pack(tx,id)).choices.find(i=>i.item===item&&i.instance===instance)?.quantity??0;
  if(loose<amount){
    const {stacks,instances}=await readCharacterEquipmentStateInTransaction(tx,id);
    ensure((await carries(tx,id,worn)).some(i=>i.item===item&&i.instance===instance&&i.quantity>=amount),"They no longer have that at hand.");
    if(instance){
      if(instances.find(i=>i.instanceId===instance)!.state!=="inactive")await setInstanceEquipmentStateInTransaction(tx,{characterId:id,instanceId:instance,state:"inactive"});
    }else{
      const stack=stacks.find(s=>s.itemId===item)!;
      let missing=amount-loose;
      for(const [state,quantity] of [["wielded",stack.wieldedQuantity],["equipped",stack.equippedQuantity],["worn",worn?stack.wornQuantity:0]] as const){
        const n=Math.min(missing,quantity);missing-=n;
        if(n)await setStackEquipmentStateInTransaction(tx,{characterId:id,itemId:item,state,quantity:quantity-n});
      }
    }
  }
  return {item,instance,amount,inventory:(await pack(tx,id)).version};
}
const note=(lot:string)=>"Scene deposit "+lot;
/** Returns what was put there, in words. */
export async function deposit(tx:Tx,c:Context,t:Target,a:NonNullable<Intent["cargo"]>){
  ensure(c.player&&c.scene);
  const bag=await pack(tx,c.player);
  const choice=bag.choices.find(k=>k.item===a.item&&k.instance===a.instance);
  ensure(choice&&a.amount<=choice.quantity&&a.inventory===bag.version,"Choose available loose, inactive inventory.");
  if(a.instance)await assertCreatureVesselsUnboundInTransaction(tx,[a.instance]);
  const id=randomUUID();
  await assertHandling(tx,c.player);
  await handleInventoryInTransaction(tx,c.user,{characterId:c.player,operation:"drop",quantity:a.amount,sceneId:c.scene,
    expectedCommerceVersion:a.inventory,itemId:a.item,instanceId:a.instance,requestKey:id,note:note(id)},inFight(),undefined,id);
  const custody=a.instance?null:(await one<{id:number}>(tx,sql`select id from inventory_stack_custody
    where character_id=${c.player} and item_id=${a.item} and scene_id=${c.scene} and note=${note(id)}`)).id;
  t.lots.push({id,custody,character:c.player,item:a.item,instance:a.instance,quantity:a.amount,label:choice.label});
  return choice.label+" × "+a.amount;
}
/** A loaded gun or a pack with everything in it isn't handed over, but it can be dropped. Only its owner picks it up again. */
export async function letFall(tx:Tx,c:Context,t:Target,a:NonNullable<Intent["cargo"]>){
  ensure(c.player&&c.scene&&a.instance);
  await assertCreatureVesselsUnboundInTransaction(tx,[a.instance]);
  await assertHandling(tx,c.player);
  await handleInventoryInTransaction(tx,c.user,{characterId:c.player,operation:"drop",quantity:1,sceneId:c.scene,
    expectedCommerceVersion:a.inventory,itemId:a.item,instanceId:a.instance,requestKey:randomUUID()},inFight());
  await leave(tx,c,t,c.player,{item:a.item,instance:a.instance,quantity:1});
  return t.lots.at(-1)!.label;
}
/** What someone let fall without choosing a place for it lies there now, for anyone to pick up. */
export async function leave(tx:Tx,c:Context,t:Target,character:number,fallen:{item:number;instance:number|null;quantity:number}){
  const {item:what,instance,quantity}=fallen,id=randomUUID();
  const mine=sql`character_id=${character} and item_id=${what} and scene_id=${c.scene} and status='dropped' and coalesce(note,'') not like 'Scene deposit %'`;
  const {custody,label}=await one<{custody:number|null;label:string}>(tx,instance?
    sql`update inventory_instance_custody set note=${note(id)} where instance_id=${instance} and ${mine} returning null::integer as custody,(select name from items where id=${what}) as label`:
    sql`update inventory_stack_custody set note=${note(id)} where id=(select max(id) from inventory_stack_custody where quantity=${quantity} and ${mine})
      returning id as custody,(select name from items where id=${what}) as label`);
  t.lots.push({id,custody,character,item:what,instance,quantity,label});
}
/** What was shot lies here now. Arrows that are as good as new lie together. */
export async function lay(tx:Tx,c:Context,t:Target,{character,item:what,instance,label,key}:{character:number;item:number;instance:number|null;label:string;key:string}){
  ensure(c.session&&c.scene);
  const same=instance?undefined:t.lots.find(l=>l.character===character&&l.item===what&&l.custody&&l.label===label),id=same?.id??randomUUID();
  const place={sessionId:c.session,sceneId:c.scene,note:note(id),actorUserId:c.user};
  if(same){
    await one(tx,sql`update inventory_stack_custody set quantity=quantity+1,updated_at=now() where id=${same.custody} and quantity=${same.quantity} and note=${note(id)} returning id`);
    same.quantity++;
  }else{
    let custody:number|null=null;
    if(instance)await tx.insert(inventoryInstanceCustody).values({instanceId:instance,characterId:character,itemId:what,status:"dropped",...place});
    else [{id:custody}]=await tx.insert(inventoryStackCustody).values({characterId:character,itemId:what,quantity:1,status:"dropped",...place}).returning({id:inventoryStackCustody.id});
    t.lots.push({id,custody,character,item:what,instance,quantity:1,label});
  }
  await tx.insert(inventoryCustodyEvent).values({characterId:character,itemId:what,instanceId:instance,quantity:1,operation:"shot",previousStatus:"loaded",newStatus:"dropped",requestKey:key,evidence:{allocation:id},...place});
}
async function releaseTo(tx:Tx,c:Context,lot:Lot,quantity:number,version:number){
  const from=lot.character,to=c.player;ensure(to&&from!==to);
  // The depositor authorized this allocation only. Lock both Characters in a
  // stable order, then check the actual custody record before changing ownership.
  for(const id of [from,to].sort((a,b)=>a-b)){
    await one(tx,sql`select 1 from campaign_character where campaign_id=${c.campaign} and id=${id} and archived_at is null for update`);
    await assertHandling(tx,id);
    await lockEquipmentStateCharacterInTransaction(tx,id);
  }
  await beginContainerMutation(tx,c.user,{characterId:to,expectedCommerceVersion:version},inFight());
  const stacks=await tx.select().from(campaignCharacterItem).where(eq(campaignCharacterItem.characterId,from)).for("update");
  const match=sql`character_id=${from} and item_id=${lot.item} and session_id=${c.session} and scene_id=${c.scene}
    and status='dropped' and note=${note(lot.id)}`;
  const copy=lot.instance;
  if(copy){
    ensure(quantity===1);
    await assertCreatureVesselsUnboundInTransaction(tx,[copy]);
    ensure(!(await rows(tx,sql`select 1 from campaign_character_item_instance a where id=${copy} and ${kept}`)).length,
      "That is loaded or has things in it. Only its owner can pick it up.");
    await one(tx,sql`delete from inventory_instance_custody where instance_id=${copy} and ${match} returning instance_id`);
    await assertExactInventoryAvailable(tx,from,copy);
  }else{
    const where=sql`id=${lot.custody} and quantity=${lot.quantity} and ${match}`;
    await one(tx,quantity===lot.quantity?sql`delete from inventory_stack_custody where ${where} returning id`:
      sql`update inventory_stack_custody set quantity=quantity-${quantity} where ${where} returning id`);
    await assertLooseStackAvailable(tx,from,lot.item,quantity);
  }
  await validateEquipmentOwnershipMutationInTransaction(tx,{characterId:from,removedInstanceIds:copy?[copy]:[],
    nextStackQuantities:stacks.map(r=>r.itemId===lot.item&&!copy?{...r,quantity:r.quantity-quantity}:r)});
  if(copy){
    // Keep charge state and exact identity. An outstanding composite ownership
    // reference refuses this entire transfer, including custody release.
    await one(tx,sql`update campaign_character_item_instance set character_id=${to},updated_at=now()
      where id=${copy} and character_id=${from} and item_id=${lot.item} and equipment_state='inactive'
      and retired_at is null and loaded_rounds=0 returning id`);
  }else{
    const stack=stacks.find(s=>s.itemId===lot.item);
    ensure(stack&&stack.quantity>=quantity);
    const owner=sql`character_id=${from} and item_id=${lot.item}`;
    await tx.execute(stack.quantity===quantity?sql`delete from campaign_character_item where ${owner}`:
      sql`update campaign_character_item set quantity=quantity-${quantity} where ${owner}`);
    await tx.execute(sql`insert into campaign_character_item as s(character_id,item_id,quantity,unit_cost_credits)
      values(${to},${lot.item},${quantity},${stack.unitCostCredits})
      on conflict(character_id,item_id) do update set unit_cost_credits=
      (s.quantity*s.unit_cost_credits+excluded.quantity*excluded.unit_cost_credits)/(s.quantity+excluded.quantity),quantity=s.quantity+excluded.quantity`);
  }
  for(const characterId of [from,to]){
    await reconcileEquipmentAfterOwnershipMutationInTransaction(tx,characterId);
    await one(tx,sql`update campaign_character_profile set commerce_version=commerce_version+1,updated_at=now()
      where character_id=${characterId} returning character_id`);
    await tx.insert(inventoryCustodyEvent).values({characterId,itemId:lot.item,instanceId:copy,quantity,operation:"transfer",
      previousStatus:"dropped",newStatus:characterId===to?"carried":"transferred",requestKey:randomUUID(),
      actorUserId:c.user,sessionId:c.session,sceneId:c.scene,evidence:{from,to,allocation:lot.id}});
    await publishCharacterStateInvalidationInTransaction(tx,characterId);
  }
  const {reconcileFormLifecycleInTransaction}=await import("@/features/forms/form-runtime-service");
  await reconcileFormLifecycleInTransaction(tx,{characterIds:await fighters(tx,[from,to]),cause:"Scene inventory transfer"});
}
/** Returns what was taken, in words. */
export async function take(tx:Tx,c:Context,t:Target,a:Pick<Intent,"lot"|"amount"|"inventory">){
  const lot=t.lots.find(l=>l.id===a.lot),quantity=a.amount;
  ensure(c.player&&lot&&quantity&&quantity<=lot.quantity&&a.inventory!==undefined);
  if(lot.character!==c.player)await releaseTo(tx,c,lot,quantity,a.inventory);
  else{
    await one(tx,lot.instance?
      sql`select 1 from inventory_instance_custody where instance_id=${lot.instance} and note=${note(lot.id)} for update`:
      sql`select 1 from inventory_stack_custody where id=${lot.custody} and quantity=${lot.quantity} and note=${note(lot.id)} for update`);
    await assertHandling(tx,c.player);
    await handleInventoryInTransaction(tx,c.user,{operation:"recover",itemId:lot.item,instanceId:lot.instance,characterId:c.player,
      quantity,custodyId:lot.custody??undefined,sceneId:c.scene,expectedCommerceVersion:a.inventory,requestKey:randomUUID()},inFight(),undefined,lot.id);
  }
  lot.quantity-=quantity;t.lots=t.lots.filter(l=>l.quantity>0);
  return lot.label+" × "+quantity;
}
