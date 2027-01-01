import "server-only";
import {sql} from "drizzle-orm";
import {rows,ensure,type Tx,type Context} from "@/features/tabletop-session/authority";
import type {Access,Command,Mode,Scene} from "./model";

type Scope=Pick<Context,"scene"|"session"|"campaign">;
async function read<T>(tx:Tx,c:Scope,subject:string,initial:T){
  ensure(c.session&&c.scene);
  const [item]=await rows<{revision:number;data:T}>(tx,sql`select revision,details as data from tabletop_map_state
    where campaign_id=${c.campaign} and session_id=${c.session} and subject=${subject}`);
  return item??{revision:0,data:initial};
}
export function interactions(tx:Tx,c:Scope){
  return read<Scene>(tx,c,"scene:"+c.scene+":interactions",{targets:[],requests:[]});
}
type Choice={mode:Mode;passive:boolean};
type Settings={mode:Mode;passive?:boolean;preference?:Choice&{policy:number}};
const settings=(tx:Tx,c:Scope)=>read<Partial<Settings>>(tx,c,"scene:control:"+c.session,{});
export async function access(tx:Tx,c:Scope):Promise<Access>{
  const {revision,data}=await settings(tx,c);
  // The Campaign's choice is kept with the Session it was made in. The newest one counts for every Session without its own.
  const [latest]=await rows<{preference:Choice&{policy:number}}>(tx,sql`select details->'preference' preference from tabletop_map_state
    where campaign_id=${c.campaign} and subject like 'scene:control:%' and details ? 'preference'
    order by (details->'preference'->>'policy')::bigint desc limit 1`);
  const campaign=latest?.preference;
  return {mode:data.mode??campaign?.mode??"review",passive:data.passive??campaign?.passive??false,version:revision,policy:campaign?.policy??0};
}
export async function configureAccess(tx:Tx,c:Context,{mode,passive,campaign,policy,expected}:Extract<Command,{op:"mode"}>){
  const now=await access(tx,c);
  ensure(now.version===expected&&(!campaign||now.policy===policy),"The interaction settings changed. Refresh before saving.");
  const {data}=await settings(tx,c);
  await save(tx,c,expected,{mode,passive,preference:campaign?{mode,passive,policy:policy+1}:data.preference});
}
export async function save(tx:Tx,c:Context,expected:number,data:Scene|Settings){
  const subject="mode" in data?"scene:control:"+c.session:"scene:"+c.scene+":interactions";
  const value=JSON.stringify(data);
  ensure(Buffer.byteLength(value)<=2097152,"This Scene is full. Finish pending requests or use another Scene.");
  const saved=await rows(tx,expected?
    sql`update tabletop_map_state set details=${value}::jsonb,revision=revision+1,actor=${c.user}
      where campaign_id=${c.campaign} and session_id=${c.session} and subject=${subject} and revision=${expected} returning id`:
    sql`insert into tabletop_map_state(campaign_id,session_id,subject,actor,revision,details)
      values(${c.campaign},${c.session},${subject},${c.user},1,${value}::jsonb) on conflict do nothing returning id`);
  ensure(saved.length===1,"The Scene changed. Refresh and try again.");
}
export async function logEvent(tx:Tx,c:Context,caption:string,body:string,character=c.player){
  await tx.execute(sql`insert into tabletop_moment(campaign_id,session_id,actor,character_id,category,caption,body,anchor,created_at)
    values(${c.campaign},${c.session},${c.user},${character??null},'Exploration',${caption},${body},${"scene:"+c.scene},clock_timestamp())`);
}
