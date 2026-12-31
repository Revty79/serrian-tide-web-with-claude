import "server-only";
import { sql } from "drizzle-orm";
import { ensure, notify, one, roster, rows, type Context, type Tx } from "@/features/tabletop-session/authority";
import { revealedCombatRollPredicate } from "@/features/tabletop-operations/declaration-checkpoint-service";
import type { Operation } from "@/features/tabletop-session/commands";
import { allowReach, viewers } from "./privacy";
import { append, latest } from "./state";
import type { Audience } from "./model";

// A player's own rolls, and those the G.O.D. advanced for their Character in a
// fight. A simultaneous choice stays sealed until everyone has chosen.
const shareable=sql`h.player_user_id is not null and not h.is_npc and h.archived_at is null
  and (r.recorded_by_user_id=h.player_user_id or exists(select 1 from campaign_session_encounter e join campaign k on k.id=e.campaign_id
    where e.id=r.encounter_id and e.encounter_type='combat' and k.created_by_user_id=r.recorded_by_user_id))
  and ${revealedCombatRollPredicate(sql`r.pending_action_id`,sql`r.reaction_id`)}`;

export async function setAudience(tx:Tx,c:Context,a:Extract<Operation,{kind:"result"}>){
  ensure(c.player && c.session && c.status==="active");
  await one(tx,sql`select r.id from campaign_session_roll r join campaign_character h on h.id=r.roller_character_id and h.campaign_id=r.campaign_id
    where r.id=${a.roll} and r.session_id=${c.session} and r.campaign_id=${c.campaign} and r.visibility='private'
    and r.roller_character_id=${c.player} and h.player_user_id=${c.user} and ${shareable} for update of r`);
  if(a.characters.length)await allowReach(tx,c.session,"people");
  const before=await latest(tx,c.session,"audience",String(a.roll));
  const people=await viewers(tx,c,a.characters);
  await append(tx,c,"audience",String(a.roll),a.revision,{people});
  const present=await roster(tx,c);
  const previous=before?.details.people.filter(p=>present.some(m=>!m.npc && p.id===m.id && p.owner===m.owner))??[];
  await notify(tx,c,[c.player,...previous.map(p=>p.id),...people.map(p=>p.id)]);
  return {message:people.length?"Shared only the result with the selected participants.":"Access withdrawn. The original roll stays private."};
}

// Only grant the percentile receipt. Do not serialize the full row, original notes,
// target, sheet, check or reasons for an amendment into the recipient's page.
export type ResultCard = {
  id:number; sessionId:number; roller:string; original:number; method:"entered"|"random"; at:string;
  corrections:number[]; voided:boolean; mine:boolean; label:string|null; public:boolean; audience:Audience|null; revision:number;
};
export async function results(tx:Tx,c:Context) {
  if(!c.session || !c.player)return [];
  const viewer=JSON.stringify([{id:c.player,owner:c.user}]);
  const cards=await rows<ResultCard>(tx,sql`
    with owned as (
      select r.id,r.created_at,r.method,r.result_total,r.status,h.name,r.visibility,r.label,
        r.roller_character_id=${c.player} and h.player_user_id=${c.user} as mine,
        a.revision,a.details
      from campaign_session_roll r
        join campaign_character h on h.id=r.roller_character_id and h.campaign_id=r.campaign_id
        left join lateral (select revision,details from tabletop_live_decision d
          where d.session_id=r.session_id and d.kind='audience' and d.subject=r.id::text
          and d.actor=h.player_user_id order by d.revision desc limit 1) a on true
      where r.session_id=${c.session} and r.campaign_id=${c.campaign} and r.visibility in ('private','table') and ${shareable}
    )
    select o.id,${c.session}::int as "sessionId",o.name as roller,o.result_total as original,o.method,o.created_at::text as at,
      array(select (m.mechanical_snapshot->'resolution'->>'resultTotal')::int from campaign_session_roll_amendment m
        where m.roll_id=o.id and m.kind='correction' order by m.id) as corrections,
      (o.status='voided' or exists(select 1 from campaign_session_roll_amendment m where m.roll_id=o.id and m.kind='void')) as voided,
      o.mine,case when o.mine then o.label end as label,o.visibility='table' as public,
      case when o.mine then o.details end as audience,case when o.mine then coalesce(o.revision,0) else 0 end as revision
    from owned o where (o.visibility='private' and (o.mine or o.details->'people' @> ${viewer}::jsonb))
      or (o.visibility='table' and not o.mine)
    order by o.id desc limit 200`);
  return cards.map(({audience,...card})=>({...card,selected:audience?.people.map(p=>p.id)??[]}));
}

export async function notifyGrantees(tx:Tx,session:number,roll:number,campaign:number){
  const entry=await latest(tx,session,"audience",String(roll));
  if(!entry?.details.people.length)return;
  const list=await roster(tx,{session,campaign});
  const allowed=list.filter(m=>entry.details.people.some(p=>p.owner===m.owner && p.id===m.id)).map(p=>p.id);
  if(allowed.length)await notify(tx,{campaign,session},allowed);
}
