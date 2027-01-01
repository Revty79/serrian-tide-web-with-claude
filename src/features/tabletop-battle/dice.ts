import "server-only";
import {sql} from "drizzle-orm";
import {ensure,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {openRolls,shown} from "@/features/tabletop-multiplayer/reroll";
import {physical} from "@/features/tabletop-multiplayer/state";
import {settleRollInTransaction} from "@/features/tabletop-operations/roll-runtime-service";
import {actor,type Actor,type Battle,type Entry} from "./state";
import type {Order} from "./model";

/** What a player typed in counts once the G.O.D. has confirmed it, where the Session asks for that. */
export async function hold(tx:Tx,c:Context,b:Battle,a:Actor,dice:number|undefined,of:{action:number}|{reaction:number}|{roll:number}){
  if(dice===undefined||!a.player||await physical(tx,c.session!,a.player)!=="confirm")return;
  const [row]="roll" in of?[{id:of.roll}]:await rows<{id:number}>(tx,sql`select id from campaign_session_roll where encounter_id=${b.encounter}
    and ${"action" in of?sql`pending_action_id=${of.action} and reaction_id is null`:sql`reaction_id=${of.reaction}`} order by id desc limit 1`);
  if(row)(b.dice??=[]).push(row.id);
}

/** Every roll of the fight that doesn't count yet. The G.O.D. can correct each of them. A player sees their own that wait for the G.O.D. */
export async function fightRolls(tx:Tx,c:Context,b:Battle,viewer?:number){
  return (await openRolls(tx,c,b)).filter(r=>!r.check&&!r.second&&(!viewer||r.typed&&r.roller===viewer))
    .map(({roll,name,label,typed,first})=>({roll,name,label,waits:typed,...shown(first)}));
}

/** The G.O.D. confirms what a player threw, or puts a roll right that doesn't count yet. */
export async function ruleRoll(tx:Tx,c:Context,b:Battle,{roll,total,reason}:Extract<Order,{op:"roll"}>):Promise<Entry[]>{
  ensure(!c.player);
  const found=(await openRolls(tx,c,b)).find(r=>r.roll===roll&&!r.check);
  ensure(found,"That roll already counts.");
  ensure(!found.second,found.name+" is choosing between two rolls.");
  const before=found.first.resultTotal,now=total??before;
  ensure(found.typed||now!==before,"Type in a different number.");
  ensure(now===before||reason,"Say why the roll changes.");
  if(now!==before)await settleRollInTransaction(tx,{campaignId:c.campaign,sessionId:c.session!,userId:c.user},roll,now,reason!);
  b.dice=b.dice?.filter(id=>id!==roll);
  const a=actor(b,found.roller);
  return [{summary:now===before?a.name+"'s own dice count: "+found.label+" · "+now+".":"G.O.D. corrected a roll of "+a.name+": "+found.label+" · "+before+" → "+now+".",
    actors:[a.id],private:a.hidden,evidence:{roll,before,now,reason}}];
}
