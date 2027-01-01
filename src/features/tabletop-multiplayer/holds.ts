import "server-only";
import {AsyncLocalStorage} from "node:async_hooks";
import {sql} from "drizzle-orm";
import {ensure,one,rows,type Context,type Tx} from "@/features/tabletop-session/authority";
import {canCommit,type LiveStamp} from "./model";
import {latest} from "./state";

export const onHold="Play is on hold. You can still talk and read your sheet.";

/** What the G.O.D. has paused: the whole table, single Scenes or single Characters. `aside` are the Scenes that wait with a fight that is set aside. */
export async function pauses(tx:Tx,session:number){
  const entry=await latest(tx,session,"pause","table");
  const {paused=false,scenes=[],characters=[]}=entry?.details??{};
  const aside=(await rows<{scene:number}>(tx,sql`select (details->>'scene')::int as scene from tabletop_map_state where session_id=${session} and subject like 'scene:battle-aside:%'`)).map(({scene})=>scene);
  return {table:paused,scenes,characters,aside,revision:entry?.revision??0};
}

/** Whether a Character has to wait, for a pause or until the G.O.D. decides something they set off.
 * Reads where they are now, because a sheet or an inventory names no Scene. */
export async function held(tx:Tx,session:number,character:number,events=true,fights=true){
  const {table,characters,aside,...paused}=await pauses(tx,session),scenes=[...paused.scenes,...fights?aside:[]];
  if(table||characters.includes(character))return true;
  if(!scenes.length&&!events)return false;
  const found=await rows(tx,sql`select 1 from campaign_session_scene_member m
    join campaign_session_scene s on s.id=m.scene_id and s.session_id=m.session_id and s.status='active'
    left join tabletop_map_state t on t.session_id=m.session_id and t.subject='scene:'||m.scene_id||':interactions'
    where m.session_id=${session} and m.character_id=${character} and (${JSON.stringify(scenes)}::jsonb @> to_jsonb(m.scene_id)
      or ${events} and t.details->'events' @> ${JSON.stringify([{actor:{id:character}}])}::jsonb) limit 1`);
  return found.length>0;
}

/** For the live windows. A Player sees every pause that reaches their Character. */
export async function pauseState(tx:Tx,session:number,character?:number,events=true){
  const {table,revision}=await pauses(tx,session);
  return {paused:table||!!character&&await held(tx,session,character,events),revision};
}

// The same parent row serializes a pause, a resume and the whole game action.
// Read the version in a second statement after a possible lock wait.
export async function guardPlay(tx:Tx,session:number,stamp:LiveStamp,character?:number,events=true){
  ensure(stamp && stamp.session===session,"The Session changed. Refresh before acting.");
  await one(tx,sql`select 1 from campaign_session where id=${session} and status='active' for update`);
  const {table,revision}=await pauses(tx,session);
  ensure(canCommit(table,revision,stamp.revision),table ? "The G.O.D. paused play. Chat and inspection remain available." :
    "Play changed while this request was open. Review the table before trying again.");
  if(character)ensure(!await held(tx,session,character,events),onHold);
}

/** The G.O.D. can rule and correct during any pause, from an up-to-date window. */
export async function guardRuling(tx:Tx,c:Context){
  ensure(c.session&&!c.player);
  await one(tx,sql`select 1 from campaign_session where id=${c.session} and campaign_id=${c.campaign} and status='active' for update`);
  ensure((await pauses(tx,c.session)).revision===(c.playRevision??0),"The pause changed. Refresh before ruling.");
}

// Sheets, equipment and inventory share the writers a ruling uses. A ruling is
// tied to its own transaction, so nothing else can borrow it.
const rulings=new AsyncLocalStorage<{xid:string;characters:readonly number[]}>();
const transaction=(tx:Tx)=>one<{xid:string}>(tx,sql`select pg_current_xact_id()::text xid`);

/** Runs a change that reaches Characters on hold: a correction or an outcome the G.O.D. decided.
 * The caller has checked that it is the G.O.D.'s to make. */
export async function asRuling<T>(tx:Tx,characters:readonly number[],work:()=>Promise<T>){
  return rulings.run({...await transaction(tx),characters},work);
}

/** Keeps a Character on hold from acting through their sheet or another page. */
export async function guardCharacter(tx:Tx,character:number){
  const ruling=rulings.getStore();
  if(ruling?.characters.includes(character)&&ruling.xid===(await transaction(tx)).xid)return;
  const live=await rows<{id:number}>(tx,sql`select s.id from campaign_session s
    join campaign_session_roster r on r.session_id=s.id where s.status='active' and r.character_id=${character}`);
  for(const {id} of live)ensure(!await held(tx,id,character),onHold);
}

export async function checkCloseout(tx:Tx,session:number,scene?:number){
  await one(tx,sql`select id from campaign_session where id=${session} for update`);
  const {table,scenes,characters,aside}=await pauses(tx,session);
  ensure(!(scene?aside.includes(scene):aside.length),"A fight is set aside. Come back to it and finish it before closing its Scene or the Session.");
  ensure(!table&&!characters.length&&!(scene?scenes.includes(scene):scenes.length),"Resume play before closing a Scene or Session.");
  const open=await rows(tx,sql`select 1 from tabletop_map_state where session_id=${session}
    and subject like ${scene?"scene:"+scene+":interactions":"scene:%:interactions"}
    and (jsonb_array_length(coalesce(details->'events','[]'::jsonb))>0 or jsonb_array_length(coalesce(details->'requests','[]'::jsonb))>0) limit 1`);
  ensure(!open.length,"Decide what is still waiting on the map before closing play.");
  const pending=await rows(tx,sql`select 1 from tabletop_live_decision d
    where d.session_id=${session} and d.kind='submission'
      and (${scene??null}::int is null or d.details->>'scene'=${String(scene)})
      and not exists(select 1 from tabletop_live_decision r where r.session_id=d.session_id
        and r.kind='review' and r.subject=d.subject) limit 1`);
  ensure(!pending.length,"Confirm or decline the waiting physical entries before closing play.");
}
