import { hashPassword } from "better-auth/crypto";
import { dropTestDatabase, openWritable, TEST_PREFIX } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { makeOriginal } from "./original-site.mjs";

export const ORIGINAL = { username: "OriginalOwner", password: "Original-Password-1", race: "Harborfolk", skill: "Harborcraft", other: "Left Behind" };

/** A database like the original site's: its administrator, a Race that needs a Skill, and another Skill. */
export async function originalDatabase(base) {
  const url = await createTestDatabase("journey_origin", base), pool = await openWritable(url, { testOnly: true });
  try {
    await makeOriginal(pool);
    await pool.query(`insert into "user" (id, name, email, username, display_username) values ('original-owner','Original Owner','original@example.test','originalowner','OriginalOwner')`);
    await pool.query("insert into account (id, issuer, account_id, provider_id, user_id, password, updated_at) values ('a1','local:credential','original-owner','credential','original-owner',$1,now())", [await hashPassword(ORIGINAL.password)]);
    await pool.query("insert into user_role (user_id, role) values ('original-owner','admin'),('original-owner','god'),('original-owner','player')");
    await pool.query("insert into skill (name, created_by_user_id) values ($1,'original-owner'),($2,'original-owner')", [ORIGINAL.skill, ORIGINAL.other]);
    await pool.query("insert into races (name, created_by_user_id) values ($1,'original-owner')", [ORIGINAL.race]);
    await pool.query("insert into race_skill_links (race_id, skill_id, link_type) select r.id, s.id, 'related' from races r, skill s where r.name=$1 and s.name=$2", [ORIGINAL.race, ORIGINAL.skill]);
  } finally { await pool.end(); }
  return { url, forget: () => dropTestDatabase(base, TEST_PREFIX + "journey_origin") };
}
