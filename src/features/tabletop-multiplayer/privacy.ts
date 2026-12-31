import "server-only";
import {sql} from "drizzle-orm";
import {ensure,notify,roster,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import type {Operation} from "@/features/tabletop-session/commands";
import {append,latest} from "./state";
import type {RollPolicy,RollReach} from "./model";

// Kept in the audience log beside sheet sharing. A numeric subject is always
// one roll. These subjects are the G.O.D.'s setting and a player's standing choice.
const POLICY="roll-policy";
const own=(player:number)=>"rolls:"+player;

/** What the G.O.D. allows in this Session. The G.O.D. sees every roll either way. */
export async function rollPolicy(tx:Tx,session:number):Promise<{mode:RollPolicy;revision:number}>{
  const entry=await latest(tx,session,"audience",POLICY);
  return {mode:entry?.details.rolls??"choose",revision:entry?.revision??0};
}

/** Who a player wants to show the rolls the site makes for them. A new owner of the Character starts private. */
export async function standingReach(tx:Tx,session:number,player:number,owner:string){
  const entry=await latest(tx,session,"audience",own(player));
  const kept=entry?.actor===owner?entry.details:undefined;
  return {to:kept?.to??"private" as RollReach,people:kept?.people??[],revision:entry?.revision??0};
}

type Roller={id:number;player?:string|null};
/** How a roll the site makes for this person is recorded. */
export async function rollVisibility(tx:Tx,session:number,who:Roller){
  if(!who.player)return "god-only" as const;
  const {mode}=await rollPolicy(tx,session);
  if(mode!=="choose")return mode;
  return (await standingReach(tx,session,who.id,who.player)).to==="table"?"table" as const:"private" as const;
}

/** Shows new private rolls to the people their roller chose beforehand. */
export async function shareNewRolls(tx:Tx,at:{campaign:number;session:number},rolls:{id:number;roller:Roller}[]){
  if(!rolls.length||(await rollPolicy(tx,at.session)).mode!=="choose")return;
  for(const {id,roller} of rolls){
    if(!roller.player)continue;
    const {to,people}=await standingReach(tx,at.session,roller.id,roller.player);
    if(to==="people"&&people.length)await append(tx,{...at,user:roller.player,status:"active"},"audience",String(id),0,{people});
  }
}
export async function shareFightRolls(tx:Tx,at:{campaign:number;session:number},encounter:number,after:number,people:Roller[]){
  const made=await rows<{id:number;roller:number}>(tx,sql`select id,roller_character_id as roller from campaign_session_roll
    where encounter_id=${encounter} and session_id=${at.session} and id>${after} and visibility='private' order by id`);
  await shareNewRolls(tx,at,made.flatMap(({id,roller})=>people.filter(p=>p.id===roller).map(p=>({id,roller:p}))));
}
export async function lastFightRoll(tx:Tx,encounter:number){
  const [row]=await rows<{id:number|null}>(tx,sql`select max(id) as id from campaign_session_roll where encounter_id=${encounter}`);
  return row?.id??0;
}

/** The players at the table that a roll may be shown to. */
export async function viewers(tx:Tx,c:Context,ids:number[]){
  const people=(await roster(tx,c)).filter(p=>!p.npc&&p.id!==c.player&&ids.includes(p.id)).map(({id,owner})=>({id,owner}));
  ensure(people.length===ids.length,"A selected participant is no longer in this gathering.");
  return people;
}

export async function allowReach(tx:Tx,session:number,to:RollReach){
  const {mode}=await rollPolicy(tx,session);
  ensure(mode==="choose"||mode===to,mode==="table"?"The G.O.D. shows every roll to the table in this Session.":
    "The G.O.D. keeps rolls between the roller and the G.O.D. in this Session.");
}

export async function setRollReach(tx:Tx,c:Context,a:Extract<Operation,{kind:"rollPolicy"|"rollReach"}>){
  ensure(c.session&&c.status==="active");
  if(a.kind==="rollPolicy"){
    ensure(!c.player);
    await append(tx,c,"audience",POLICY,a.revision,{people:[],rolls:a.mode});
    await notify(tx,{campaign:c.campaign,session:c.session});
    return {message:"Saved. This applies to new rolls."};
  }
  ensure(c.player);
  await allowReach(tx,c.session,a.to);
  ensure(a.to!=="people"||a.characters.length>0,"Choose who may see your rolls.");
  const people=a.to==="people"?await viewers(tx,c,a.characters):[];
  await append(tx,c,"audience",own(c.player),a.revision,{people,to:a.to});
  await notify(tx,c,[c.player]);
  return {message:"Saved. This applies to your new rolls. The G.O.D. sees all of them."};
}
