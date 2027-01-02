"use server";
import {z} from "zod";
import {db} from "@/db";
import {sql} from "drizzle-orm";
import {entries} from "./timeline";
import {mayAct,recognized,type Battle} from "./state";
import {requireSession} from "@/lib/server-access";
import {envelope} from "@/features/tabletop-session/commands";
import {authorize,ensure,one,rows} from "@/features/tabletop-session/authority";
import {inWords,told} from "@/features/tabletop-session/refusal";
import {endReview} from "./rewards";
import {inspectRecords} from "./corrections";
import {readWounds} from "./wounds";
import {readGear} from "./wear";
import {guardFight} from "./commands";
import {current,history} from "./records";
import {windows,prepareResponses} from "./response";
import {inventory,checkHandling} from "./inventory";
import {deeds,usually} from "./deeds";
import {withBattleRules} from "./authority";
import {optionsForRuling} from "./source-ruling";
import {groups} from "./magic";
import {candidate,matching,list,inspectSource} from "./source";
import {guardPlay} from "@/features/tabletop-multiplayer/holds";
import {proposal} from "./automation";
import {selection} from "./model";

const query=envelope.pick({campaign:true,session:true,scene:true,player:true,playRevision:true}).extend({
  token:z.uuid(),records:z.literal(true).optional(),wounds:z.literal(true).optional(),pieces:z.literal(true).optional(),rulings:z.literal(true).optional(),spellKey:selection.shape.key.optional(),gear:z.literal(true).optional(),deeds:z.literal(true).optional(),actor:z.int(),opportunity:z.int().positive().optional(),choice:selection.optional()
}).strict();
export async function reviewAction(input:unknown){
  const {user}=await requireSession();
  try{
    const {token,records,wounds,pieces,rulings,spellKey,gear,deeds:other,actor:id,choice,opportunity,...scope}=query.parse(input);
    const look=()=>db.transaction(async tx=>{
      const c=await authorize(tx,{user:user.id,...scope},scope.player?"player":"owner",true);
      const b=(await current(tx,c,true))?.data;
      ensure(b&&b.token===token&&c.scene===b.scene&&c.status==="active"&&c.sceneStatus==="active"&&!b.reconciled);
      if(records){
        ensure(!c.player&&!b.ended);
        const {data,review}=await inspectRecords(tx,c,b,id);
        return {kind:"records" as const,review,...data};
      }
      if(wounds){
        ensure(!c.player&&!b.ended);
        return {kind:"wounds" as const,...await readWounds(tx,c,b,id)};
      }
      if(pieces)return {kind:"pieces" as const,...await readGear(tx,c,b,id)};
      if(rulings){
        const {options,choices}=await optionsForRuling(tx,c,b,id);
        return {kind:"rulings" as const,options:options.map(({key,name,missing,target})=>({key,name,missing,target})),
          checks:choices.map(({key,name})=>({key,name}))};
      }
      const a=b.actors.find(a=>a.id===id);
      ensure(a&&(c.player?c.player===id&&a.player===c.user:!a.player));
      const pending=await windows(tx,b,c);
      if(opportunity){
        const response=pending.find(w=>w.id===opportunity&&w.responder===id&&!w.requiresReview);
        ensure(response&&!b.paused);
        const {choices,reach}=await withBattleRules(tx,c,b,()=>prepareResponses(tx,c,b,response));
        return {kind:"responses" as const,reach,choices:choices.map(({key,label,cost,rolls})=>({key,label,cost,rolls}))};
      }
      ensure(!b.ended&&!pending.length);
      if(other){
        ensure(mayAct(b,id));
        const {options,bag}=await withBattleRules(tx,c,b,()=>deeds(tx,c,b,id));
        return {kind:"deeds" as const,bag,options:options.map(({key,group,label,deed,max,carried,cost,confirm,blocked})=>({key,group,label,max,carried,cost,confirm,blocked,usual:c.player?undefined:b.usual?.[usually(deed)]}))};
      }
      if(gear||choice?.gear){
        const {context,who}=await list(tx,c,b,id);
        if(choice?.gear){
          const result=await withBattleRules(tx,c,b,()=>checkHandling(tx,b,context,who,id,choice));
          if(result.kind==="cost")return {kind:"cost" as const,key:result.move.requestKey,name:result.name};
          return {kind:"review" as const,review:result.review};
        }
        const {options,containers}=await inventory(tx,id,who.userId,b.encounter);
        return {kind:"gear" as const,containers:containers.filter(c=>c.open),
          options:options.map(({key,name,details,max,instanceId})=>({key,name,max,instanceId,
            unavailable:details.kind!=="handle"&&details.cost===null,stow:details.kind==="handle"&&details.operation==="stow",fill:details.kind==="fill"}))};
      }
      if(spellKey){
        const {options,who}=await list(tx,c,b,id);
        const source=options.find(s=>s.key===spellKey&&(s.kind==="spell"||s.ref.startsWith("item-power:"))&&!s.unavailable);
        ensure(source);
        return {kind:"spell" as const,...await withBattleRules(tx,c,b,()=>groups(tx,id,who.userId,source.ref))};
      }
      if(choice){
        if(a.player&&!choice.spell){
          const {measure}=await candidate(tx,c,b,id,choice);
          const record=measure&&matching(b,measure);
          if(measure&&!record?.accepted)return {kind:"measure" as const,measure:{...measure,about:undefined},waiting:!!record&&record.accepted===undefined,rejection:record?.reason};
        }
        const {review,aimable,healable,onePart}=await withBattleRules(tx,c,b,()=>inspectSource(tx,c,b,id,choice));
        // The G.O.D. may have said that it also hits someone this player doesn't know about.
        const others=a.player?review.others?.filter(id=>recognized(b.actors.find(p=>p.id===id)!,a)):review.others;
        return {kind:"review" as const,review:{...review,others:others?.length?others:undefined},aimable,healable,onePart};
      }
      const {options}=await list(tx,c,b,id);
      return {kind:"options" as const,options:options.map(({key,kind,ref,position,name,instanceId,rangeMode,modes,distanceUnit,handedness,unavailable,preparation,uses,blast})=>
        ({key,kind,position,grouped:kind==="spell"||ref.startsWith("item-power:"),name,instanceId,rangeMode,handedness,unavailable,uses,modes,distanceUnit,wide:blast||rangeMode==="aoe",preparation:preparation?{stock:preparation.stock,max:preparation.single}:undefined}))};
    });
    return await (scope.player?look():inWords(look));
  }catch(error){
    return {kind:"error" as const,message:told(error,"Unable to prepare this action. Review the active equipment, timing and check with the G.O.D.")};
  }
}

const preview=envelope.pick({campaign:true,session:true,scene:true,playRevision:true}).extend({revision:z.int().positive()}).strict();
export async function reviewNext(input:unknown){
  const {user}=await requireSession();
  try{
    const {revision,...scope}=preview.parse(input);
    return await inWords(()=>db.transaction(async tx=>{
      const c=await authorize(tx,{user:user.id,...scope},"owner",true);
      ensure(c.session);
      await guardPlay(tx,c.session,{session:c.session,revision:c.playRevision??0});
      const saved=await current(tx,c,true);
      ensure(saved&&saved.revision===revision&&!saved.data.reconciled,"The table changed. Review the current decision.");
      const b=saved.data;
      await guardFight(tx,c,b);
      const p=await withBattleRules(tx,c,b,()=>proposal(tx,c,b,revision));
      if(p.kind==="wait")return p;
      const {kind,level,summary,fingerprint}=p;
      return {kind,level,summary,fingerprint,token:b.token};
    }));
  }catch(error){
    return {kind:"wait" as const,reason:told(error,"Review the current action, conditions and source manually.")};
  }
}

export async function reviewEnd(input:unknown){
  const {user}=await requireSession();
  try{
    const {token,...scope}=envelope.pick({campaign:true,session:true,scene:true}).extend({token:z.uuid()}).strict().parse(input);
    return await inWords(()=>db.transaction(async tx=>{
      const c=await authorize(tx,{user:user.id,...scope},"owner",true);
      const b=(await current(tx,c,true))?.data;
      ensure(b&&b.token===token&&!b.reconciled&&c.scene===b.scene&&b.ended&&c.sceneStatus==="active"&&c.status==="active");
      return {kind:"review" as const,...await endReview(tx,c,b)};
    }));
  }catch(error){
    return {kind:"error" as const,message:told(error,"Check the encounter before reviewing rewards.")};
  }
}

const previous=envelope.pick({campaign:true,session:true,scene:true,player:true}).extend({encounter:z.int().positive().optional()}).strict();
export async function pastFights(input:unknown){
  const {user}=await requireSession();
  try{
    const {encounter,...scope}=previous.parse(input);
    return await db.transaction(async tx=>{
      const c=await authorize(tx,{user:user.id,...scope},scope.player?"player":"owner");
      ensure(c.session&&c.scene&&c.status==="active"&&c.sceneStatus==="active");
      const fights=await rows<{id:number;title:string}>(tx,sql`select e.id,e.title
        from campaign_session_encounter e join tabletop_map_state s on s.subject='scene:combat-end:'||e.id
        and s.session_id=e.session_id and s.campaign_id=e.campaign_id
        where e.status='completed' and e.encounter_type='combat' and e.session_id=${c.session} and e.scene_id=${c.scene}
        and e.campaign_id=${c.campaign} and s.details->>'reconciled'='true'
        ${c.player?sql`and s.details->'actors' @> ${JSON.stringify([{id:c.player,player:c.user}])}::jsonb`:sql``}
        order by e.completed_at desc,e.id desc`);
      if(!encounter)return {kind:"list" as const,fights};
      const selected=fights.find(f=>f.id===encounter);
      ensure(selected);
      const {actors}=await one<{actors:Battle["actors"]}>(tx,sql`select details->'actors' as actors from tabletop_map_state
        where campaign_id=${c.campaign} and session_id=${c.session} and subject=${"scene:combat-end:"+encounter}`);
      const events=entries(await history(tx,c,encounter),actors,c.player);
      return {kind:"history" as const,events,title:selected.title};
    },{isolationLevel:"repeatable read",accessMode:"read only"});
  }catch{return {kind:"error" as const,message:"Unable to open this record. Review the selected Scene and Character."};}
}
