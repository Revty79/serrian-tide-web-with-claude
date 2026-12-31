import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { paymentProvider } from "@/platform/store/provider";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Facts, Panel, styles } from "@/platform/ui/parts";
import { saveRules } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Shop Rules | Serrian Tide" };

export default async function RulesPage() {
  const member = await pageMember("store.rules"), rules = await readSettings(), provider = paymentProvider(), access = rules["store.refundRemovesAccess"];
  return <StorePage member={member} current="/admin/store/rules"><div className={styles.split}>
    <Panel title="Shop rules" note="Anything left empty is undecided, and the site won’t guess."><ActionForm action={saveRules}>
      <label className={styles.check}><input type="checkbox" name="open" defaultChecked={rules["store.open"]} /><span>Take new orders<small>Turn off to pause buying. Everyone keeps what they own.</small></span></label>
      <div className={styles.fields}>
        <label className={styles.field}>Commission on creator sales, in percent<input name="commission" inputMode="decimal" defaultValue={rules["store.commissionBps"] === null ? "" : rules["store.commissionBps"] / 100} /><small>Paid creator products can’t be sold until this is set. Your own goal is that creators keep about 90% or more after costs. Past sales keep the commission they had.</small></label>
        <label className={styles.field}>Days to ask for a refund<input name="days" inputMode="numeric" defaultValue={rules["store.refundWindowDays"] ?? ""} /><small>Empty means customers can always ask. You still decide each one.</small></label>
        <label className={styles.field}>After a refund<select name="access" defaultValue={access === null ? "ask" : access ? "remove" : "keep"}><option value="ask">Decide each time</option><option value="remove">Always remove it from their Library</option><option value="keep">Always let them keep it</option></select></label>
      </div>
      <label className={styles.check}><input type="checkbox" name="limits" defaultChecked={rules["hosting.enforceLimits"]} /><span>Enforce membership limits<small>Stops members from adding or restoring Campaigns and Worlds past their plan. Storage always follows the plan. Nothing that already exists is touched.</small></span></label>
      <div><Submit tone="primary">Save rules</Submit></div>
    </ActionForm></Panel>
    <Panel title="Payments"><Facts items={[["Provider", provider?.label ?? "Not set up"], ["Currency", rules["store.currency"]]]} /><p className={styles.quiet} style={{ marginTop: ".8rem" }}>The payment provider is chosen on the server, so nobody can switch it from a web page.</p></Panel>
  </div></StorePage>;
}
