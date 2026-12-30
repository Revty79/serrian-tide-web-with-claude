import "server-only";
import { sql } from "drizzle-orm";
import type { Transaction } from "./core";

/** What each added table means to an administrator who is about to delete an account. */
const NAMES: Record<string, string> = {
  website_owner: "Website ownership", member_profile: "Account status", member_portrait: "Portrait", staff_assignment: "Staff roles", admin_event: "Administrative history",
  community_preference: "Privacy choices", friendship: "Friends", member_block: "Blocked members",
  conversation_reader: "Read and muted conversations", member_presence: "Online status", member_notice: "Notices",
  message_report: "Community reports", member_restriction: "Community pauses",
  subscription: "Membership and hosting subscriptions", membership_term: "Membership", allowance: "Extra room",
  product: "Products they sell", product_file: "Files in the Shop", product_version: "Product versions", cart_item: "Shopping cart",
  store_order: "Orders", order_line: "Sales", entitlement: "Purchases they can open", refund: "Refunds", ledger_entry: "Creator earnings",
};
type Found = { name: string; table: string; column: string; rule: string };

/**
 * Every link from this project's own tables to one account. Read from the database itself, so a table added
 * later is never missed. Links that may not be removed stop the deletion, exactly as the original plan does.
 */
export async function accountRecords(tx: Transaction, userId: string) {
  const links = (await tx.execute<Found>(sql`
    select c.conname "name", t.relname "table", a.attname "column", c.confdeltype::text "rule"
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and n.nspname = 'platform' and c.confrelid = 'public.user'::regclass
    order by t.relname, a.attname`)).rows;
  const records = [];
  for (const { name, table, column, rule } of links) {
    const [{ count }] = (await tx.execute<{ count: number }>(sql`
      select count(*)::integer "count" from platform.${sql.identifier(table)} where ${sql.identifier(column)} = ${userId}`)).rows;
    // "Set null" keeps the record and only forgets who made it.
    const label = (NAMES[table] ?? table.replaceAll("_", " ")) + (rule === "n" ? " (kept without their name)" : "");
    records.push({ key: name, label, tableName: "platform." + table, columnName: column, count, blocking: rule !== "c" && rule !== "n" });
  }
  return records;
}
