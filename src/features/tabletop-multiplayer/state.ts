import "server-only";
import { sql } from "drizzle-orm";
import { ensure, rows, type Context, type Tx } from "@/features/tabletop-session/authority";
import { physicalMode, type Channel, type Channels, type Decision } from "./model";

export async function latest<K extends Channel>(tx:Tx, session:number, kind:K, subject:string) {
  const [value] = await rows<Decision<K>>(tx,sql`select revision,details,actor,subject,created_at::text as at
    from tabletop_live_decision where session_id=${session} and kind=${kind} and subject=${subject}
    order by revision desc limit 1`);
  return value as Decision<K> | undefined;
}

export async function append<K extends Channel>(tx:Tx,c:Context,kind:K,subject:string,expected:number,details:Channels[K]){
  ensure(c.session && c.status==="active");
  const before=await latest(tx,c.session,kind,subject);
  ensure((before?.revision??0)===expected,"Another window changed this choice. Refresh and review it before saving.");
  await tx.execute(sql`insert into tabletop_live_decision(campaign_id,session_id,actor,kind,subject,revision,details)
    values(${c.campaign},${c.session},${c.user},${kind},${subject},${expected+1},${JSON.stringify(details)}::jsonb)`);
}

export async function physical(tx:Tx,session:number,user:string){
  const base=await latest(tx,session,"physical","table");
  const personal=await latest(tx,session,"physical","player:"+user);
  return physicalMode(base?.details.mode,personal?.details.mode);
}
