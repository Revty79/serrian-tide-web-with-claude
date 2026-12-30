import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { browseForStaff, listPromotions } from "@/platform/store/catalog";
import { offerProblem } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, day, Empty, Panel, styles } from "@/platform/ui/parts";
import { editPromotion } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Promotions | Serrian Tide" };
type Row = Awaited<ReturnType<typeof listPromotions>>[number];
/** The date box needs the same calendar day the server saved. */
const box = (value: Date | null) => value ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}` : "";

function Fields({ row, products }: { row?: Row; products: { id: string; title: string }[] }) {
  const saved = row?.promotion;
  return <>{saved && <input type="hidden" name="id" value={saved.id} />}<div className={styles.fields}>
    <label className={styles.field}>Name<input name="name" required maxLength={80} defaultValue={saved?.name} /><small>Customers see this on their order.</small></label>
    <label className={styles.field}>Percent off<input name="percent" type="number" min={1} max={100} required defaultValue={saved?.percent} /></label>
    <label className={styles.field}>Code<input name="code" maxLength={30} autoComplete="off" defaultValue={saved?.code ?? ""} /><small>Leave empty to apply it for everyone.</small></label>
    <label className={styles.field}>Applies to<select name="product" defaultValue={saved?.productId ?? ""}><option value="">Everything in the Shop</option>{products.map(product => <option key={product.id} value={product.id}>{product.title}</option>)}</select></label>
    <label className={styles.field}>First day<input name="start" type="date" defaultValue={box(saved?.startsAt ?? null)} /></label><label className={styles.field}>Last day<input name="end" type="date" defaultValue={box(saved?.endsAt ?? null)} /></label>
    <label className={styles.field}>Most orders<input name="uses" inputMode="numeric" defaultValue={saved?.maximumUses ?? ""} /><small>Leave empty for no limit.</small></label>
  </div></>;
}
export default async function PromotionsPage() {
  const member = await pageMember("store.promotions"), [rows, all] = await Promise.all([listPromotions(), browseForStaff()]), products = all.map(row => ({ id: row.product.id, title: row.product.title })), now = new Date();
  return <StorePage member={member} current="/admin/store/promotions">
    <Panel title="Promotions" note="One promotion applies to an order: the one that saves the customer the most. Discounts never stack.">{rows.length ? <ul className={styles.lines}>{rows.map(row => { const running = !offerProblem({ ...row.promotion, uses: row.uses }, now); return <li key={row.promotion.id}>
      <details className={styles.details}><summary>{row.promotion.name}, {row.promotion.percent}% off {row.product ?? "everything"} <Badge tone={running ? "good" : "plain"}>{running ? "Running" : row.promotion.active && row.promotion.startsAt > now ? "Scheduled" : "Not running"}</Badge> {row.promotion.code && <Badge tone="gold">{row.promotion.code}</Badge>} <span className={styles.quiet}>Used {row.uses}{row.promotion.maximumUses !== null ? ` of ${row.promotion.maximumUses}` : ""}{row.promotion.endsAt ? `, until ${day(row.promotion.endsAt)}` : ""}</span></summary>
        <ActionForm action={editPromotion}><Fields row={row} products={products} /><label className={styles.check}><input type="checkbox" name="active" defaultChecked={row.promotion.active} /><span>Turned on</span></label><div><Submit>Save</Submit></div></ActionForm></details></li>; })}</ul> : <Empty>No promotions yet.</Empty>}</Panel>
    <Panel title="New promotion"><ActionForm action={editPromotion} reset><Fields products={products} /><div><Submit tone="primary">Create promotion</Submit></div></ActionForm></Panel>
  </StorePage>;
}
