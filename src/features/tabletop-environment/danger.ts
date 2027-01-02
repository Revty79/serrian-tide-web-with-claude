import "server-only";
import {sql} from "drizzle-orm";
import {applyDirectCreatureHealthInTransaction} from "@/features/tabletop-operations/direct-creature-health-service";
import {applyLocalizedDamageInTransaction,damageFullBodyInTransaction} from "@/features/active-state/active-health-service";
import {publishCharacterStateInvalidationInTransaction} from "@/features/tabletop-operations/tabletop-live-events";
import {readFallen} from "@/features/tabletop-operations/fallen-service";
import {ensure,one,type Context,type Tx} from "@/features/tabletop-session/authority";
import {handling,includes,type Audience,type Scene} from "@/features/tabletop-interaction/model";
import {access,logEvent} from "@/features/tabletop-interaction/records";
import {asRuling} from "@/features/tabletop-multiplayer/holds";
import {ownerOf} from "@/features/tabletop-map/records";
import {type Point} from "@/features/tabletop-map/model";
import {queue} from "./adjudication";
import {type Hazard} from "./hazard-model";
import {grant,overlap} from "./hazard-policy";

export async function fire(tx:Tx,c:Context,h:Hazard,people:Audience[],cause:string,encounter?:number){
  ensure(h.state==="Armed"&&h.by===await ownerOf(tx,c.campaign));
  const exposed=people.filter(m=>!includes(h.bypassed,m));
  if(!exposed.length)return false;
  h.hits++;h.version++;
  if(h.once||h.limit&&h.hits>=h.limit)h.state="Triggered";
  for(const m of exposed){
    if(h.reveal)grant(h.readers,m);
    let evidence="G.O.D. resolves the effect";
    if(h.damage&&m.id>0){
      const record=await one<{kind:string}>(tx,sql`select npc_kind kind from campaign_character
        where id=${m.id} and campaign_id=${c.campaign} and archived_at is null
        and (is_npc or player_user_id=${m.owner}) for update`);
      // Amounts are explicitly adjudicated final amounts, never raw attacks.
      // Keep anatomy validation and the same Character combat-writer guard.
      const [was]=await readFallen(tx,[m.id]);
      try{
        await asRuling(tx,[m.id],()=>tx.transaction(async t=>{
          if(h.location!==undefined)await applyLocalizedDamageInTransaction(t,{characterId:m.id,amount:h.damage!,hitLocationNumber:h.location,
            injuryName:h.publicName,injuryNotes:"Environmental injury"},record.kind);
          else await damageFullBodyInTransaction(t,m.id,record.kind,h.damage!);
        }));
        evidence=h.damage+" damage · "+(h.location!==undefined?"hit location "+h.location:"full body");
        const [fell]=await readFallen(tx,[m.id]);
        if(fell&&fell.reason!==was?.reason)evidence+=" · "+fell.name+": "+fell.reason;
        await publishCharacterStateInvalidationInTransaction(tx,m.id);
      }catch(error){
        if(!(error instanceof Error)||!/is not part of this anatomy|has no .*anatomy/i.test(error.message))throw error;
        evidence="No damage applied. G.O.D. must review the active anatomy.";
      }
    }
    if(h.damage&&m.id<0){
      ensure(c.scene&&c.session&&encounter);
      await applyDirectCreatureHealthInTransaction(tx,{encounterId:encounter,sceneId:c.scene,sessionId:c.session,campaignId:c.campaign,
        participantId:m.id,effectKind:"health.damage",amount:h.damage,application:h.location!==undefined?"area":"full-body",hitLocationNumber:h.location});
      evidence="Creature "+m.id+" · "+h.damage+" damage";
    }
    await logEvent(tx,c,h.kind+" · "+h.name,cause+" · "+evidence+" · "+h.reason,m.id>0?m.id:undefined);
  }
  return true;
}

export type Arrival=Audience&{from?:Point;to:Point;width?:number;height?:number;destination?:Point};

/** Traps for those who just landed, all together: a trap goes off once and reaches everyone in its area.
 * The G.O.D. decides first unless they left it to the site. Whoever is stopped stays put until they are released. */
export async function enterHazards(tx:Tx,c:Context,data:Scene,map:string,arrivals:Arrival[],reached:(h:Hazard)=>Audience[],encounter?:number){
  const entered=new Set<number>(),stopped=new Set<number>();
  const armed=(data.hazards??[]).filter(h=>h.field?.map===map&&h.trigger==="entry"&&h.state==="Armed");
  if(!armed.length)return {entered,stopped};
  // A hazard set by an earlier G.O.D. does nothing. This one can remove it and place it again.
  const owner=await ownerOf(tx,c.campaign),{mode}=await access(tx,c);
  for(const h of armed){
    const crossing=arrivals.filter(m=>{
      const size={width:m.width??1,height:m.height??1};
      return overlap(h,m.to,size)&&!(m.from&&overlap(h,m.from,size))&&!includes(h.bypassed,m);
    });
    const control=handling(h.control,mode);
    if(h.by!==owner||!crossing.length||control==="manual")continue;
    const names=crossing.map(m=>m.to.x+", "+m.to.y).join(" and ");
    if(control==="automatic"&&!await fire(tx,c,h,reached(h),"Entered at "+names,encounter))continue;
    for(const m of crossing){
      entered.add(m.id);
      if(control==="automatic"&&!h.stop)continue;
      stopped.add(m.id);
      // The G.O.D. moves everyone but the Players, so a stop is enough there once it has gone off.
      if(control==="review"||m.owner)await queue(tx,c,data,h,m,m.to,control==="review"?"entry":"applied",{destination:m.destination,encounter});
    }
  }
  return {entered,stopped};
}
