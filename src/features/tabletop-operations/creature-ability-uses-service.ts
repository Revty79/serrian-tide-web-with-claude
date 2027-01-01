import "server-only";
import { sql } from "drizzle-orm";
import { rows, type Tx } from "@/features/tabletop-session/authority";
import type { AbilityUse } from "@/features/creatures/ability-limits";

const restored = "use-restored";

/** Every time these participants began a limited Creature Ability and didn't get it back. An action they gave up counts too. */
export async function readCreatureAbilityUsesInTransaction(tx: Tx, where: { participant: number; ability: string } | { encounter: number }) {
  return rows<AbilityUse & { actor: number; name: string }>(tx, sql`select d.id, d.encounter_id encounter, d.scene_id scene,
    (d.locked_snapshot_json->'context'->>'roundNumber')::int round, d.actor_character_id actor, d.locked_snapshot_json->>'label' as name
    from campaign_session_encounter_action_declaration d
    where d.committed_at is not null and d.locked_snapshot_json->'source'->>'kind' = 'creature-ability'
      and jsonb_array_length(coalesce(nullif(d.locked_snapshot_json->'authoredSource'->'authoredData'->'authoring'->'useLimits', 'null'), '[]')) > 0
      and ${"encounter" in where ? sql`d.encounter_id = ${where.encounter}` : sql`d.actor_character_id = ${where.participant}
        and d.locked_snapshot_json->'authoredSource'->>'identity' = ${`creature-ability:${where.ability}`}`}
      and not exists (select 1 from campaign_session_encounter_action_declaration_event e where e.declaration_id = d.id and e.event_kind = ${restored})
    order by d.id`);
}

/** The G.O.D. lets someone use it once more. */
export async function restoreCreatureAbilityUseInTransaction(tx: Tx, encounter: number, participant: number, use: number, user: string, reason: string) {
  const found = (await readCreatureAbilityUsesInTransaction(tx, { encounter })).find(({ id, actor }) => id === use && actor === participant);
  if (!found) throw new Error("There is no such use to give back. Look at the table again.");
  await tx.execute(sql`insert into campaign_session_encounter_action_declaration_event
    (declaration_id, encounter_id, scene_id, session_id, campaign_id, from_status, to_status, event_kind, reason, actor_user_id)
    select id, encounter_id, scene_id, session_id, campaign_id, status, status, ${restored}, ${reason}, ${user}
    from campaign_session_encounter_action_declaration where id = ${use}`);
  return found.name;
}
