import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { AuthenticatedNavigation } from "@/app/authenticated-navigation";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { amountOf, planIncludes } from "@/platform/membership/labels";
import { planScene, resourceScene } from "@/platform/membership/scenes";
import { listHosting, listPlans, membershipOf, membershipRecords, RESOURCES, usageOf } from "@/platform/membership/service";
import { money } from "@/platform/store/money";
import { paymentProvider } from "@/platform/store/provider";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { CardScene } from "@/platform/ui/card-scene";
import { Badge, bytes, day, Meter, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { shop } from "@/platform/ui/shop-parts";
import { changeRenewal, openMyTools, startHosting, startPlan, switchPlan } from "./actions";

export const metadata: Metadata = { title: "Membership | Serrian Tide" };
const EVERY = { month: "each month", year: "each year" } as const;

export default async function MembershipPage() {
  const member = await pageMember();
  const [membership, usage, plans, hosting, records, settings] = await Promise.all([membershipOf(member.id), usageOf(member.id), listPlans(), listHosting(), membershipRecords(member.id), readSettings()]);
  const now = new Date(), currency = settings["store.currency"], provider = paymentProvider(), selling = settings["store.open"] && !!provider;
  const active = records.subscriptions.filter(entry => entry.status !== "ended" && entry.periodEnd > now), paid = active.find(entry => entry.kind === "plan");
  const planName = (id: string | null) => plans.find(plan => plan.id === id)?.name ?? "";
  const offered = plans.filter(plan => plan.id === "player" || plan.id === membership.plan.id || plan.active && plan.subscribable), extras = hosting.filter(entry => entry.active && entry.monthlyCents);
  const rates = (plan: (typeof plans)[number]) => ([["month", plan.monthlyCents], ["year", plan.annualCents]] as const).filter((entry): entry is ["month" | "year", number] => !!entry[1]);
  const { term } = membership, tools = member.roles.includes("god");
  return <><AuthenticatedNavigation context={null} roles={member.roles} username={member.username} />
    <Page title="Your Membership" eyebrow={membership.plan.name} scene="office-memberships" intro="Everyone can play for free. A membership adds room for your own Campaigns, Worlds and artwork.">
      {!settings["hosting.enforceLimits"] && !membership.owner && <Notice>{tools ? "Campaign and World limits aren’t on yet, so you can keep creating as usual." : "Memberships haven’t started yet. Until then, staff decide who can run Campaigns."}</Notice>}
      {settings["hosting.enforceLimits"] && !tools && membership.limits.campaigns !== 0 && <Panel title="Run your own Campaign" note={`Your plan includes ${membership.limits.campaigns === null ? "Campaigns" : amountOf("campaigns", membership.limits.campaigns)} of your own. Open The Heavens to be its G.O.D.`}><ActionForm action={openMyTools}><div><Submit tone="primary">Open The Heavens</Submit></div></ActionForm></Panel>}
      {provider?.test && <Notice tone="warn">Test payments are on. No money will be charged.</Notice>}
      <div className={styles.columns}>
        <Panel title={<>{membership.plan.name} <Badge tone="gold">Your plan</Badge></>} note={term ? term.endsAt ? `${term.source === "subscription" ? "Paid through" : "Given to you until"} ${day(term.endsAt)}` : "Yours for life" : membership.owner ? "You run this site, so nothing is limited" : membership.plan.id === "player" ? "Free for everyone" : "Given to you by staff, with no end"}>
          <div className={styles.stack}>
            <Meter label="Campaigns" used={usage.campaigns} limit={membership.limits.campaigns} show={String} />
            <Meter label="Worlds" used={usage.worlds} limit={membership.limits.worlds} show={String} />
            <Meter label="Storage" used={usage.storage} limit={membership.limits.storage} show={bytes} />
            <p className={styles.quiet}>Archived Campaigns and Worlds don’t count, and neither do Worlds you bought. Nothing you made is ever deleted because a membership ends.</p>
          </div>
        </Panel>
        {active.length > 0 && <Panel title="Renewals"><ul className={styles.lines}>{active.map(entry => <li key={entry.id}>
          <span><span className={styles.strong}>{entry.kind === "plan" ? planName(entry.planId) : `Extra ${RESOURCES[entry.resource!]}`}</span>
            <span className={styles.quiet} style={{ display: "block" }}>{entry.cancelAtPeriodEnd ? `Ends ${day(entry.periodEnd)}` : entry.nextPlanId ? `Changes to ${planName(entry.nextPlanId)} on ${day(entry.periodEnd)}, ${money(entry.nextPriceCents!, entry.currency)} ${EVERY[entry.nextInterval!]}` : `Renews ${day(entry.periodEnd)}, ${money(entry.priceCents, entry.currency)} ${EVERY[entry.interval]}`}</span>
            {entry.status === "past_due" && <Badge tone="bad">Last payment failed</Badge>}</span>
          <ActionForm action={changeRenewal} className={styles.row}><input type="hidden" name="id" value={entry.id} /><input type="hidden" name="renews" value={String(entry.cancelAtPeriodEnd)} />{entry.cancelAtPeriodEnd ? <Submit small>Keep renewing</Submit> : <Submit small confirm="Stop renewing?">Cancel renewal</Submit>}</ActionForm>
        </li>)}</ul></Panel>}
      </div>
      <Panel title="Memberships">
        <div className={shop.plans}>{offered.map(plan => { const current = plan.id === membership.plan.id; return <section key={plan.id} className={shop.plan} data-current={current}><CardScene scene={planScene(plan.id)} />
          <div><h3>{plan.name} {current && <Badge tone="gold">Current</Badge>}</h3><p className={styles.quiet}>{plan.description}</p></div>
          <ul>{planIncludes(plan).map(line => <li key={line}>{line}</li>)}</ul>
          {plan.id === "player" ? <p className={shop.price}>Free</p> : !plan.subscribable || !rates(plan).length ? <p className={styles.quiet}>Given by staff</p>
            : <div className={styles.stack}><p className={shop.price}>{rates(plan).map(([every, cents]) => `${money(cents, currency)} ${EVERY[every]}`).join(" or ")}</p>
              {!selling ? <p className={styles.quiet}>Not available to buy right now.</p>
                : paid ? !(paid.planId === plan.id && rates(plan).length === 1 && !paid.nextPlanId) && <ActionForm action={switchPlan}><input type="hidden" name="id" value={paid.id} /><input type="hidden" name="plan" value={plan.id} />
                  <label className={styles.field}>From your next renewal<select name="interval">{rates(plan).map(([every]) => <option key={every} value={every}>{every === "month" ? "Monthly" : "Yearly"}</option>)}</select></label><Submit small>{paid.planId === plan.id ? "Change billing" : `Switch to ${plan.name}`}</Submit></ActionForm>
                : <ActionForm action={startPlan}><input type="hidden" name="request" value={randomUUID()} /><input type="hidden" name="plan" value={plan.id} />
                  <label className={styles.field}>Billing<select name="rate">{rates(plan).map(([every, cents]) => <option key={every} value={`${every}:${cents}`}>{every === "month" ? "Monthly" : "Yearly"}, {money(cents, currency)}</option>)}</select></label><Submit tone="primary">Choose {plan.name}</Submit></ActionForm>}</div>}
        </section>; })}</div>
        {offered.length === 1 && <p className={styles.quiet} style={{ marginTop: "1rem" }}>Paid memberships aren’t on sale yet.</p>}
      </Panel>
      {extras.length > 0 && <Panel title="Extra hosting" note="Added to any plan, billed monthly. Cancel whenever you like."><div className={shop.plans}>{extras.map(entry => <section key={entry.resource} className={shop.plan}><CardScene scene={resourceScene[entry.resource]} />
        <h3>{amountOf(entry.resource, entry.units)}</h3><p className={shop.price}>{money(entry.monthlyCents!, currency)} each month</p>
        {selling ? <ActionForm action={startHosting}><input type="hidden" name="request" value={randomUUID()} /><input type="hidden" name="resource" value={entry.resource} /><input type="hidden" name="cents" value={entry.monthlyCents!} />
          <label className={styles.field}>How many<input name="quantity" type="number" min={1} max={100} defaultValue={1} required /></label><Submit>Add hosting</Submit></ActionForm> : <p className={styles.quiet}>Not available to buy right now.</p>}
      </section>)}</div></Panel>}
      {records.terms.length + records.extras.length > 0 && <Panel title="History" actions={<Link className={`${styles.button} ${styles.small}`} href="/shop/orders">Receipts</Link>}><Table label="Membership history" head={["What", "From", "Until", "Why"]}>
        {records.terms.map(({ term: entry, plan }) => <tr key={entry.id}><td>{plan} membership</td><td>{day(entry.startsAt)}</td><td>{entry.closedAt ? day(entry.closedAt) : entry.endsAt ? day(entry.endsAt) : "No end"}</td><td>{entry.reason}</td></tr>)}
        {records.extras.map(entry => <tr key={entry.id}><td>{amountOf(entry.resource, entry.amount)} extra</td><td>{day(entry.startsAt)}</td><td>{entry.closedAt ? day(entry.closedAt) : entry.endsAt ? day(entry.endsAt) : "No end"}</td><td>{entry.reason}</td></tr>)}
      </Table></Panel>}
    </Page></>;
}
