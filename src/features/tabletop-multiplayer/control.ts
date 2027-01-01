import "server-only";
import { sql } from "drizzle-orm";
import { ensure, notify, one, roster, rows, type Context, type Tx } from "@/features/tabletop-session/authority";
import { recordParticipation } from "@/features/tabletop-session/chronicle";
import type { Operation } from "@/features/tabletop-session/commands";
import { admit } from "@/features/tabletop-session/launch";
import { decide } from "./rolls";
import { held, onHold, pauses } from "./holds";
import { append } from "./state";
import {shareSheet} from "./sheets";
import { setAudience } from "./audience";
import { setRollReach } from "./privacy";
import { withdraw } from "./departure";
import { isFighting } from "@/features/convergence/noncombat-service";

// The table, a Scene and a Character are paused apart. Resuming one leaves the others as they are.
async function pause(tx:Tx,c:Context&{session:number},a:Extract<Operation,{kind:"pause"}>){
  const {table,scenes,characters,revision}=await pauses(tx,c.session);
  const target=a.target??"table",id=target==="scene"?c.scene:a.character;
  const before=target==="table"?table:!!id&&(target==="scene"?scenes:characters).includes(id);
  ensure(revision===a.revision&&before!==a.paused,"This table changed. Check the current pause before continuing.");
  const change=(list:number[])=>a.paused?[...list,id!]:list.filter(p=>p!==id);
  if(target==="scene")ensure(id&&c.sceneStatus==="active","Choose an active Scene.");
  if(target==="character"&&a.paused)ensure((await roster(tx,c)).some(m=>m.id===id&&!m.npc),"Choose a Character in this Session.");
  await append(tx,c,"pause","table",revision,{paused:target==="table"?a.paused:table,
    scenes:target==="scene"?change(scenes):scenes,characters:target==="character"?change(characters):characters});
  await notify(tx,c);
  if(target==="table")return {message:a.paused?"Play paused across this Session.":"Play resumed. Pending choices are still open."};
  return {message:a.paused?"Paused. Everyone else can play on.":"Resumed. Other pauses stay as they are."};
}

export async function control(tx:Tx,c:Context,a:Extract<Operation,{kind:"sheetAccess"|"sheetPolicy"|"rollPolicy"|"rollReach"|"result"|"pause"|"physical"|"review"|"transfer"}>){
  const {session,campaign,scene}=c;
  ensure(session && c.status==="active");
  if(a.kind==="sheetAccess"||a.kind==="sheetPolicy")return shareSheet(tx,c,a);
  if(a.kind==="rollPolicy"||a.kind==="rollReach")return setRollReach(tx,c,a);
  if(a.kind==="result")return setAudience(tx,c,a);
  ensure(!c.player);
  if(a.kind==="review")return decide(tx,c,a.key,a.accept);
  if(a.kind==="pause")return pause(tx,{...c,session},a);
  if(a.kind==="physical"){
    const group=await roster(tx,c);
    const selected=group.find(p=>p.id===a.character && !p.npc);
    ensure(a.character ? selected : a.mode!=="inherit");
    await append(tx,c,"physical",selected?"player:"+selected.owner:"table",a.revision,{mode:a.mode});
    await notify(tx,c,selected?group.filter(m=>m.owner===selected.owner).map(m=>m.id):[]);
    return {message:"Physical roll setting saved."};
  }
  ensure(scene && scene!==a.destination && c.sceneStatus==="active");
  await one(tx,sql`select 1 from campaign_session_scene where id=${a.destination} and campaign_id=${campaign}
    and session_id=${session} and status='active' for update`);
  ensure((await roster(tx,c,scene)).some(m=>!m.npc && m.id===a.character));
  const waiting=await rows(tx,sql`select 1 from campaign_session_called_check_request
    where session_id=${session} and scene_id=${scene} and recipient_character_id=${a.character} and status='pending'
    union all select 1 from campaign_session_high_low_request where session_id=${session} and scene_id=${scene}
      and participant_character_id=${a.character} and status='pending'
    union all select 1 from tabletop_live_decision d where session_id=${session} and kind='submission'
      and details->>'player'=${String(a.character)} and details->>'scene'=${String(scene)}
      and not exists(select 1 from tabletop_live_decision r where r.session_id=d.session_id and r.kind='review' and r.subject=d.subject)`);
  ensure(!waiting.length,"Resolve open Scene checks and confirmations before transferring this Character.");
  // Somebody who has no part in a fight that is set aside can go and play elsewhere.
  ensure(!await held(tx,session,a.character,true,false),onHold);
  ensure(!await isFighting(tx,a.character,true),"They are in the fight that is set aside in this Scene. They go on when you come back to it.");
  await withdraw(tx,{campaignId:campaign,sessionId:session},scene,a.character);
  await recordParticipation(tx,campaign,session,c.user,a.character,"Removed from Scene",scene);
  await admit(tx,{...c,scene:a.destination},[a.character]);
  await notify(tx,c,[a.character]);
  return {message:"Participant transferred. Your focus stays here."};
}
