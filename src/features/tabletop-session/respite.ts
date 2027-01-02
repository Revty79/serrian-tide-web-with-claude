import "server-only";
import {randomUUID} from "node:crypto";
import {sql} from "drizzle-orm";
import {healBurnedHpInTransaction,healFullBodyInTransaction,readActiveHealthInTransaction,readBurnedHpInTransaction,restoreHealthInTransaction} from "@/features/active-state/active-health-service";
import {readActiveManaInTransaction,restoreActiveManaInTransaction} from "@/features/active-state/active-mana-service";
import {splitMoney} from "@/features/characters/currency-rules";
import {isFighting} from "@/features/convergence/noncombat-service";
import {reconcileFormLifecycleInTransaction} from "@/features/forms/form-runtime-service";
import {adjustOwnerInventoryInTransaction} from "@/features/items/owner-inventory-service";
import {carryOut,handOver,versions,witness} from "@/features/tabletop-interaction/commands";
import {carries,catalog,free,pack} from "@/features/tabletop-interaction/inventory";
import {coinage,inCoins,purse} from "@/features/tabletop-interaction/market";
import {interactions,logEvent,save} from "@/features/tabletop-interaction/records";
import {asRuling,guardRuling} from "@/features/tabletop-multiplayer/holds";
import {giveCharacterMoneyInTransaction,handOverMoneyInTransaction} from "@/features/tabletop-operations/shop-commerce-service";
import {publishCharacterStateInvalidationInTransaction} from "@/features/tabletop-operations/tabletop-live-events";
import {authorize,ensure,notify,one,roster,rows,type Context,type Member,type Principal,type Tx} from "./authority";
import type {Operation,Result} from "./commands";
import {inWords} from "./refusal";

/** Who is here. Nothing of this is for a fight, where Health, Mana and things have their own ways. */
async function gathered(tx:Tx,c:Context){
  ensure(c.session&&c.scene&&!c.player&&c.status==="active"&&c.sceneStatus==="active","Choose an active Scene first.");
  await guardRuling(tx,c);
  const cast=await roster(tx,c,c.scene);
  for(const {id} of cast)ensure(!await isFighting(tx,id),"There is a fight here. Finish it first.");
  return (id:number)=>{
    const found=cast.find(m=>m.id===id);
    ensure(found,"Someone is no longer in this Scene. Refresh and choose again.");
    return found;
  };
}
async function changed(tx:Tx,c:Context,ids:number[],cause:string){
  await reconcileFormLifecycleInTransaction(tx,{characterIds:ids,cause});
  for(const id of ids)await publishCharacterStateInvalidationInTransaction(tx,id);
  await notify(tx,c,ids);
}
const kindOf=async(tx:Tx,id:number)=>(await one<{kind:string}>(tx,sql`select npc_kind as kind from campaign_character where id=${id}`)).kind;

/** Time passes. No rule says what comes back, so the G.O.D. enters it. */
export async function rest(tx:Tx,c:Context,a:Extract<Operation,{kind:"rest"}>):Promise<Result>{
  const here=await gathered(tx,c),people=a.characters.map(here);
  ensure(people.length,"Choose who rests.");
  ensure(a.health||a.mana||a.given,"Enter what comes back.");
  const told:string[]=[];
  await asRuling(tx,a.characters,()=>inWords(async()=>{
    for(const {id,name} of people){
      const back:string[]=[];
      if(a.given){
        const given=Math.min(a.given,await readBurnedHpInTransaction(tx,id));
        if(given){await healBurnedHpInTransaction(tx,id,given);back.push(given+" of the hit points given for Mana");}
      }
      if(a.health){
        const kind=await kindOf(tx,id),lost=async()=>(await readActiveHealthInTransaction(tx,id,kind)).state.totalDamage,before=await lost();
        if(a.health==="all")await restoreHealthInTransaction(tx,id);
        else if(before)await healFullBodyInTransaction(tx,id,kind,a.health);
        const healed=before-await lost();
        if(healed)back.push(healed+" Health");
      }
      if(a.mana)for(const {system,manaSpent} of (await readActiveManaInTransaction(tx,id)).pools){
        const amount=a.mana==="all"?manaSpent:Math.min(a.mana,manaSpent);
        if(amount>0){await restoreActiveManaInTransaction(tx,{characterId:id,system,amount});back.push(amount+" Mana ("+system+")");}
      }
      const said=back.length?back.join(", ")+" back":"Nothing was missing";
      await logEvent(tx,c,"Rest",said+(a.note?" · "+a.note:""),id);
      told.push(name+" · "+said+".");
    }
    await changed(tx,c,a.characters,"Rest");
  }));
  return {message:told.join(" ")};
}

/** Money and things change hands at once: new ones, what lies here, and what an NPC has on them. */
export async function handOut(tx:Tx,c:Context,a:Extract<Operation,{kind:"handOut"}>):Promise<Result>{
  const here=await gathered(tx,c),people=a.characters.map(here);
  ensure(a.things.length||a.money,"Choose what to hand out.");
  const received=new Map<Member,string[]>(),gets=(who:Member,what:string)=>received.set(who,[...received.get(who)??[],what]);
  const npc=(id:number)=>{const from=here(id);ensure(from.npc,"Only an NPC's things can be handed out. A player decides about their own.");return from;};
  const receivers=(to?:number)=>{
    const found=to?[here(to)]:people;
    ensure(found.length,"Choose who gets it.");
    return found;
  };
  const touched=new Set<number>([...a.characters,...a.things.flatMap(t=>[...t.to?[t.to]:[],...t.from==="person"?[t.npc]:[]]),...a.money?.from?[a.money.from]:[]]);
  const state=await interactions(tx,c),{data}=state,prior=versions(data);
  await asRuling(tx,[...touched],()=>inWords(async()=>{
    const version=async(id:number)=>(await pack(tx,id)).version;
    for(const t of a.things){
      if(t.from==="library"){
        const name=(await catalog(tx,c)).find(i=>i.id===t.item)?.name;
        ensure(name,"That Item isn't in this Campaign.");
        for(const who of receivers(t.to)){
          await adjustOwnerInventoryInTransaction(tx,c.user,{operation:"grant",characterId:who.id,itemId:t.item,quantity:t.amount,expectedCommerceVersion:await version(who.id)});
          gets(who,name+" × "+t.amount);
        }
        continue;
      }
      const who=here(t.to),receiver={...c,player:who.id};
      if(t.from==="person"){
        const from=npc(t.npc);
        ensure(from.id!==who.id,from.name+" already has that.");
        gets(who,await handOver(tx,{...c,player:from.id},receiver,await free(tx,from.id,t,true))+" · from "+from.name);
      }else{
        const source=data.targets.find(s=>s.id===t.target),lot=source?.lots.find(l=>l.id===t.lot);
        ensure(source&&lot&&lot.quantity>=t.amount,"That no longer lies here. Refresh and choose again.");
        const {name}=source,label=lot.label;
        await carryOut(tx,receiver,data,source,who,{action:"Take",lot:t.lot,amount:t.amount,inventory:await version(who.id)},()=>true);
        gets(who,label+" × "+t.amount+" · "+name);
      }
    }
    if(a.money){
      const {credits,split,from}=a.money,money=await coinage(tx,c.campaign),all=receivers();
      ensure(all.every(p=>from?p.id!==from:!p.npc),from?"Choose someone else to give money to.":"Money is handed out to players' Characters. Untick the NPCs.");
      const parts=split?splitMoney(credits,all.length,money.coins.map(m=>m.creditsPerUnit)):all.map(()=>credits);
      const giver=from?npc(from):undefined;
      for(const [i,who] of all.entries()){
        if(!parts[i])continue;
        const shared={campaignId:c.campaign,amountCredits:parts[i],reason:a.reason,submissionKey:randomUUID()};
        if(giver)await handOverMoneyInTransaction(tx,{...shared,fromCharacterId:giver.id,toCharacterId:who.id},c.user);
        else await giveCharacterMoneyInTransaction(tx,{...shared,characterId:who.id},{userId:c.user,roles:["god"]});
        gets(who,inCoins(money,parts[i])+(giver?" · from "+giver.name:""));
      }
    }
    for(const [who,what] of received)await logEvent(tx,c,"Received",what.join(", ")+" · "+a.reason,who.id);
    await witness(tx,c,data,prior);
    if(a.things.some(t=>t.from==="scene"))await save(tx,c,state.revision,data);
    await changed(tx,c,[...touched],"Handed out");
  }));
  return {message:[...received].map(([{name},what])=>name+" · "+what.join(", ")+".").join(" ")};
}

/** What the G.O.D. needs to know for a rest and for handing things out. */
export async function respite(tx:Tx,p:Principal){
  const c=await authorize(tx,p,"owner");
  ensure(c.session&&c.scene&&c.status==="active"&&c.sceneStatus==="active","Choose an active Scene first.");
  const cast=await roster(tx,c,c.scene),money=await coinage(tx,c.campaign),people=[],bodies=[];
  let fighting=false;
  for(const {id,name,npc} of cast){
    fighting||=await isFighting(tx,id);
    const {view}=await readActiveHealthInTransaction(tx,id,await kindOf(tx,id));
    const skills=await rows<{name:string}>(tx,sql`select distinct s.name from campaign_character_skill_allocation a join skill s on s.id=a.skill_id
      where a.character_id=${id} and a.points>0 and s.classification='magic regeneration' order by s.name`);
    const {credits,text}=await purse(tx,money,id);
    people.push({id,name,npc,purse:text,skills:skills.map(s=>s.name),given:await readBurnedHpInTransaction(tx,id),
      health:{now:view.total.remainingHp,of:view.total.maximumHp,lost:view.total.damage,parts:view.tracks.filter(t=>t.damage).map(t=>t.name+" "+t.damage)},
      mana:(await readActiveManaInTransaction(tx,id)).pools.map(m=>({system:m.system,now:m.currentMana,of:m.maximumMana}))});
    if(npc)bodies.push({id,name,purse:credits?text:"",things:(await carries(tx,id,true)).filter(t=>!t.own)});
  }
  return {people,bodies:bodies.filter(b=>b.things.length||b.purse),fighting,money,items:await catalog(tx,c),
    here:(await interactions(tx,c)).data.targets.filter(t=>t.lots.length).map(t=>({id:t.id,name:t.name,lots:t.lots.map(({id,label,quantity})=>({id,label,quantity}))}))};
}
export type Respite=Awaited<ReturnType<typeof respite>>;
