import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { amountOf, planIncludes } from "@/platform/membership/labels";
import { planScene, resourceScene } from "@/platform/membership/scenes";
import { listHosting, listPlans, memberDirectory, NOT_SOLD, RESOURCES, type Plan } from "@/platform/membership/service";
import { money } from "@/platform/store/money";
import { paymentProvider } from "@/platform/store/provider";
import { testRenewal } from "@/app/admin/store/actions";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { CardScene } from "@/platform/ui/card-scene";
import { EndGrant, GiveHosting, GivePlan } from "@/platform/ui/membership-forms";
import { Badge, day, Empty, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { shop } from "@/platform/ui/shop-parts";
import { editHosting, editPlan } from "./actions";

export const metadata: Metadata = { title: "Memberships | Serrian Tide" };
const dollars = (cents: number | null) => cents === null ? "" : (cents / 100).toFixed(2);

function PlanFields({ plan }: { plan: Plan }) {
  const free = plan.id === "player", sold = !NOT_SOLD.has(plan.id);
  return <ActionForm action={editPlan}><input type="hidden" name="id" value={plan.id} /><div className={styles.fields}>
    <label className={styles.field}>Name<input name="name" required maxLength={40} defaultValue={plan.name} /></label>
    <label className={styles.field}>Campaigns<input name="campaigns" inputMode="numeric" defaultValue={plan.campaigns ?? ""} /><small>{free ? "At least one. Empty means unlimited." : "Empty means unlimited."}</small></label>
    <label className={styles.field}>Worlds<input name="worlds" inputMode="numeric" defaultValue={plan.worlds ?? ""} /><small>Empty means unlimited.</small></label>
    <label className={styles.field}>Storage in GB<input name="storage" inputMode="decimal" required defaultValue={plan.storageBytes / 1_000_000_000} /></label>
    {sold && <><label className={styles.field}>Monthly price<input name="monthly" inputMode="decimal" defaultValue={dollars(plan.monthlyCents)} /></label><label className={styles.field}>Yearly price<input name="annual" inputMode="decimal" defaultValue={dollars(plan.annualCents)} /></label></>}
  </div><label className={styles.field}>Description<input name="description" maxLength={300} defaultValue={plan.description} /></label>
    <div><label className={styles.check}><input type="checkbox" name="publishing" defaultChecked={plan.publishing} /><span>Can sell in the Shop</span></label>
      {sold && <label className={styles.check}><input type="checkbox" name="subscribable" defaultChecked={plan.subscribable} /><span>People can buy it<small>Needs a price.</small></span></label>}{free ? <input type="hidden" name="active" value="on" /> : <><label className={styles.check}><input type="checkbox" name="active" defaultChecked={plan.active} /><span>In use</span></label></>}</div>
    <div><Submit tone="primary">Save plan</Submit></div></ActionForm>;
}

export default async function MembershipsPage() {
  const member = await pageMember("memberships.manage"), rules = member.permissions.has("store.rules");
  const [plans, hosting, directory, settings] = await Promise.all([listPlans(), listHosting(), memberDirectory(), readSettings()]), currency = settings["store.currency"], provider = paymentProvider();
  const given = directory.terms.filter(row => !row.term.subscriptionId), givable = plans.filter(plan => plan.id !== "player" && plan.active && (plan.subscribable || rules));
  return <Page title="Memberships" eyebrow="Plans & Hosting" scene="office-memberships" intro="Everyone has the free Player plan. Memberships add room for Campaigns, Worlds and artwork."
    steps={[{ title: "Memberships", content: "Give complimentary access, see who pays, and set what each plan includes." }]}>
    {!settings["hosting.enforceLimits"] && <Notice>Campaign and World limits are shown but not enforced. The Website Owner can turn them on in Shop rules. Storage always follows the plan.</Notice>}
    <Panel title="Plans"><div className={shop.plans}>{plans.map(plan => <section key={plan.id} className={shop.plan}><CardScene scene={planScene(plan.id)} /><div><h3>{plan.name} {!plan.active && <Badge>Not in use</Badge>}</h3><p className={styles.quiet}>{plan.description}</p></div>
      <ul>{planIncludes(plan).map(line => <li key={line}>{line}</li>)}</ul>
      <p className={shop.price}>{plan.id === "player" ? "Free" : [plan.monthlyCents !== null && `${money(plan.monthlyCents, currency)} monthly`, plan.annualCents !== null && `${money(plan.annualCents, currency)} yearly`].filter(Boolean).join(", ") || <span className={styles.quiet}>No price set</span>}</p>
      <p>{plan.id === "player" ? <Badge tone="good">Everyone</Badge> : plan.subscribable ? <Badge tone="good">On sale</Badge> : <Badge>Given by staff only</Badge>}</p></section>)}</div>
      {rules && <div className={styles.stack} style={{ marginTop: "1rem" }}>{plans.map(plan => <details key={plan.id} className={styles.details}><summary>Edit {plan.name}</summary><PlanFields plan={plan} /></details>)}</div>}</Panel>
    <Panel title="Extra hosting">{rules ? <div className={shop.plans}>{hosting.map(entry => <section key={entry.resource} className={shop.plan}><CardScene scene={resourceScene[entry.resource]} /><h3>{RESOURCES[entry.resource]}</h3><ActionForm action={editHosting}><input type="hidden" name="resource" value={entry.resource} />
      <label className={styles.field}>{entry.resource === "storage" ? "GB in each unit" : "How many in each unit"}<input name="units" inputMode="decimal" required defaultValue={entry.resource === "storage" ? entry.units / 1_000_000_000 : entry.units} /></label><label className={styles.field}>Monthly price<input name="monthly" inputMode="decimal" defaultValue={dollars(entry.monthlyCents)} /><small>Empty means it isn’t sold.</small></label>
      <label className={styles.check}><input type="checkbox" name="active" defaultChecked={entry.active} /><span>In use</span></label><Submit>Save</Submit></ActionForm></section>)}</div>
      : <ul className={styles.lines}>{hosting.map(entry => <li key={entry.resource}><span>{amountOf(entry.resource, entry.units)}</span><span>{entry.monthlyCents === null ? "Not sold" : `${money(entry.monthlyCents, currency)} monthly`}</span></li>)}</ul>}</Panel>
    <div className={styles.columns}><Panel title="Give a membership"><GivePlan plans={givable} /></Panel><Panel title="Give extra hosting"><GiveHosting /></Panel></div>
    <Panel title="Given by staff">{given.length + directory.extras.filter(row => !row.allowance.subscriptionId).length ? <Table label="Given by staff" head={["Member", "What", "Until", "Reason", ""]}>
      {given.map(row => <tr key={row.term.id}><td>{row.name}<small>@{row.username}</small></td><td>{row.plan}</td><td>{row.term.endsAt ? day(row.term.endsAt) : "No end"}</td><td>{row.term.reason}</td><td><EndGrant id={row.term.id} kind="plan" /></td></tr>)}
      {directory.extras.filter(row => !row.allowance.subscriptionId).map(row => <tr key={row.allowance.id}><td>{row.name}<small>@{row.username}</small></td><td>{amountOf(row.allowance.resource, row.allowance.amount)} extra</td><td>{row.allowance.endsAt ? day(row.allowance.endsAt) : "No end"}</td><td>{row.allowance.reason}</td><td><EndGrant id={row.allowance.id} kind="hosting" /></td></tr>)}
    </Table> : <Empty>Nobody has a complimentary membership.</Empty>}</Panel>
    <Panel title="Paid memberships" note={provider?.test && rules ? "Test payments are on, so you can try a renewal, a failed payment or the end of billing." : undefined}>{directory.subscriptions.length ? <Table label="Paid memberships" head={["Member", "What", "Status", "Paid until", { label: "Price", right: true }, ...(provider?.test && rules ? ["Try"] : [])]}>
      {directory.subscriptions.map(({ subscription: entry, plan, name, username }) => <tr key={entry.id}><td>{name}<small>@{username}</small></td><td>{entry.kind === "plan" ? plan : `Extra ${RESOURCES[entry.resource!]}, ${entry.quantity}`}</td><td>{entry.status === "past_due" ? <Badge tone="bad">Payment failed</Badge> : entry.cancelAtPeriodEnd ? <Badge>Won’t renew</Badge> : <Badge tone="good">Active</Badge>}</td><td>{day(entry.periodEnd)}</td><td data-align="right">{money(entry.priceCents, entry.currency)}<small>{entry.interval === "month" ? "monthly" : "yearly"}</small></td>
        {provider?.test && rules && <td><ActionForm action={testRenewal} className={styles.row}><input type="hidden" name="provider" value={entry.provider} /><input type="hidden" name="reference" value={entry.providerReference} /><input type="hidden" name="cents" value={entry.nextPriceCents ?? entry.priceCents} /><input type="hidden" name="currency" value={entry.currency} />
          <select name="event" aria-label={`Test event for ${name}`} style={{ width: "auto" }}><option value="subscription.renewed">Renews</option><option value="subscription.payment-failed">Payment fails</option><option value="subscription.ended">Billing ends</option></select><Submit small>Send</Submit></ActionForm></td>}</tr>)}
    </Table> : <Empty>Nobody pays for a membership yet.</Empty>}</Panel>
  </Page>;
}
