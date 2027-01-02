import "server-only";
import {regain} from "@/features/durability/ammunition";
import {wearOfPlan,type Arrow,type Strain} from "@/features/durability/attack-wear";
import {durabilityText,strikingPart} from "@/features/durability/rules";
import {pieceLeft,setDurability,wearDown,type Wear} from "@/features/durability/wear-service";
import {readCharacterEquipmentStateInTransaction} from "@/features/items/equipment-state-service";
import {lockMember,readBody} from "@/features/tabletop-operations/combat-damage-outcome-service";
import {ensure,type Context,type Tx} from "@/features/tabletop-session/authority";
import {scatter} from "./deeds";
import {actor,type Battle,type Entry} from "./state";
import type {Order} from "./model";
import {hurt} from "./wounds";

/** What a piece lost is for its owner and the G.O.D. Everyone sees it break. */
export function told(b:Battle,w:Wear):Entry[]{
  const a=actor(b,w.characterId),entry={actors:[a.id],private:a.hidden,evidence:w};
  return [{...entry,summary:a.name+" · "+w.name+" · "+w.lost+" Durability lost, "+w.left+" of "+w.of+" left.",personal:true},
    ...w.broke?[{...entry,summary:a.name+" · "+w.name+" breaks."}]:[]];
}

/** An attack, a shot or a Spell is over: what it used wears, and armor hurts whoever struck it with their own body (owner's rulings of January 1, 2027). */
export async function wearAfter(tx:Tx,c:Context,b:Battle,plan:number):Promise<Entry[]>{
  const {worn,recoil,strain,arrows}=await wearOfPlan(tx,{campaignId:c.campaign,encounterId:b.encounter,planId:plan}),logs=worn.flatMap(w=>told(b,w));
  if(strain)(b.strains??=[]).push(strain);
  if(arrows?.length)logs.push(...await landArrows(tx,c,b,arrows));
  for(const {actor:id,target,attack,amount,parts} of recoil){
    const a=actor(b,id),member=await lockMember(tx,b.encounter,id),body=await readBody(tx,id,member);
    const part=body.pools.find(({key})=>parts.includes(key))??strikingPart(attack,body.pools);
    if(!part||a.unable==="dead")continue;
    await hurt(tx,c,b,{id,kind:member.npcKind??"race",amount,part:part.key,number:body.locations.find(({poolKey})=>poolKey===part.key)?.number});
    logs.push({summary:a.name+" · hurt by the armor they struck · "+amount+" damage · "+part.name+".",actors:[id,target],private:a.hidden,evidence:{attack,amount,part:part.key,target}});
  }
  return logs;
}

/** Arrows and bolts that were shot lie where they went, each with its own wear. */
async function landArrows(tx:Tx,c:Context,b:Battle,arrows:Arrow[]):Promise<Entry[]>{
  const logs:Entry[]=[],lying:Parameters<typeof scatter>[4]=[],[{actor:id,target}]=arrows,a=actor(b,id);
  for(const {item,instance,name,loss,cost,cause} of arrows){
    const {instanceId,wear}=await regain(tx,{characterId:id,itemId:item,instanceId:instance,loss,cost,cause,encounterId:b.encounter});
    if(wear)logs.push(...told(b,wear));
    const left=instanceId?wear??await pieceLeft(tx,instanceId):null;
    lying.push({character:id,item,instance:instanceId,label:name+(left?" · "+durabilityText(left):""),key:cause});
  }
  const there=await scatter(tx,c,b,target,lying);
  logs.push({summary:a.name+" · "+lying.map(({label})=>label).join(", ")+(there?" · on the ground where the shot went. Anyone can pick it up.":" · back in the pack."),actors:[id],personal:true,private:a.hidden,evidence:{arrows}});
  return logs;
}

/** A shot that was a critical failure: the G.O.D. says what it cost the bow, crossbow or gun. */
export async function strain(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"strain"}>):Promise<Entry[]>{
  const s=b.strains?.find(({id})=>id===o.id);
  ensure(!c.player&&s,"That is decided already.");
  b.strains=b.strains!.filter(other=>other!==s);
  const w=await wearDown(tx,{characterId:s.actor,instanceId:s.instance},o.amount,s.id,"A critical failure",b.encounter),a=actor(b,s.actor);
  return w?told(b,w):[{summary:a.name+" · "+s.name+" · no Durability lost.",actors:[a.id],personal:true,private:a.hidden,evidence:o}];
}

/** What their weapons and armor have left. Creatures of a fight carry no Items. */
export async function readGear(tx:Tx,c:Context,b:Battle,id:number){
  ensure(!c.player&&actor(b,id));
  if(id<0)return {pieces:[]};
  const {stacks,instances}=await readCharacterEquipmentStateInTransaction(tx,id);
  return {pieces:[...instances.flatMap(i=>i.durability?[{key:"instance:"+i.instanceId,item:i.itemId,instance:i.instanceId as number|null,name:i.itemName,state:i.state as string,...i.durability}]:[]),
    ...stacks.flatMap(s=>s.durability?[{key:"stack:"+s.itemId,item:s.itemId,instance:null,name:s.itemName+(s.ownedQuantity>1?" · one of "+s.ownedQuantity:""),
      state:s.wieldedQuantity?"wielded":s.wornQuantity?"worn":"inactive",...s.durability}]:[])].sort((a,b)=>Number(a.state==="inactive")-Number(b.state==="inactive"))};
}

/** The G.O.D. sets what a piece has left. */
export async function mendGear(tx:Tx,c:Context,b:Battle,o:Extract<Order,{op:"durability"}>):Promise<Entry[]>{
  const a=actor(b,o.actor);
  ensure(!c.player&&a.id>0);
  const w=await setDurability(tx,{characterId:a.id,itemId:o.item,instanceId:o.instance,left:o.left,reason:o.reason,userId:c.user,encounterId:b.encounter});
  return [{summary:a.name+" · "+w.name+" · "+w.left+" of "+w.of+" Durability now.",actors:[a.id],personal:true,private:a.hidden,evidence:{order:o,was:w.was}}];
}
export type {Strain};
