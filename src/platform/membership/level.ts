import { sql, type SQL } from "drizzle-orm";
import { membershipPlan, membershipTerm } from "@/db/membership-schema";
import { userRole } from "@/db/authorization-schema";
import { websiteOwner } from "@/db/administration-schema";

// One account, one level: Player, G.O.D., Creator or Ascendant. The highest of these counts:
//   a membership in effect, paid for or given
//   G.O.D. access given by hand, which is the G.O.D. level without an end
//   the free Player plan
// The Website Owner always has the highest level.

/** The reason on what is left of a paid period after a plan change. It has no subscription any more, but it was paid for. */
export const PAID_REMAINDER = "Paid period before a plan change";

/** The plan ID of an account's level, for lists and searches. `account` is the column holding the account's ID. */
export const levelOf = (account: SQL) => sql<string>`(select p.id from ${membershipPlan} p
  where p.id = 'player'
    or exists (select 1 from ${websiteOwner} o where o.user_id = ${account})
    or (p.id = 'god' and exists (select 1 from ${userRole} r where r.user_id = ${account} and r.role = 'god' and not r.included))
    or exists (select 1 from ${membershipTerm} t where t.user_id = ${account} and t.plan_id = p.id and t.closed_at is null and t.starts_at <= now() and (t.ends_at is null or t.ends_at > now()))
  order by p.position desc limit 1)`;
