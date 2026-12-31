import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { alsoIncluded, browseForStaff, describeContents, reviewQueue } from "@/platform/store/catalog";
import { price } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { ProductStatusBadge } from "@/platform/ui/product-status";
import { Badge, bytes, day, Empty, Facts, moment, Panel, styles, Table } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { AlsoIncluded, Cover, RecordLines, shop } from "@/platform/ui/shop-parts";
import { decide, suspend } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Product Reviews | Serrian Tide" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const member = await pageMember("store.review"), { search } = await searchParams;
  const [queue, products, settings] = await Promise.all([reviewQueue(), browseForStaff(search), readSettings()]), currency = settings["store.currency"];
  const waiting = await Promise.all(queue.map(async row => ({ ...row, contents: await describeContents(row.version.contents), along: await alsoIncluded(row.product.sellerId, row.version.contents) })));
  return <StorePage member={member} current="/admin/store/reviews">
    {!waiting.length && <Panel title="Waiting for review"><Empty>Nothing is waiting.</Empty></Panel>}
    <SceneGrid className={styles.stack} scenes={waiting.map(row => row.version.id).join()}>{waiting.map(({ version, product, seller, contents, along }) => <Panel key={version.id} title={version.listing.title} actions={<Badge tone="warn">{product.liveVersionId ? `Update, version ${version.number}` : "New product"}</Badge>}>
      <div className={styles.split}>
        <article className={styles.stack}>
          <Facts items={[["Creator", seller], ["Price", price(product.priceCents, currency)], ["Sent", moment(version.submittedAt)]]} />
          <p>{version.listing.summary}</p><p className={shop.prose}>{version.listing.description}</p>
          <h3>What customers receive</h3><RecordLines entries={contents} open /><AlsoIncluded records={along} /><ul className={styles.lines}>{contents.filter(entry => entry.item.type !== "record").map((entry, index) => <li key={index}><span>{entry.item.type === "file" ? <a href={`/api/store/files/${entry.item.fileId}`}>{entry.name}</a> : entry.name}{entry.bytes ? <span className={styles.quiet}> {bytes(entry.bytes)}</span> : null}</span><Badge tone="violet">{entry.kind}</Badge></li>)}</ul>
          {version.notes && <p className={styles.quiet}>What’s new: {version.notes}</p>}
          <div style={{ maxWidth: "20rem" }}><Cover product={version.listing} /></div>
        </article>
        <div className={styles.stack}>
          {product.sellerId === member.id ? <p className={styles.quiet}>Someone else needs to review your own product.</p> : <>
            <ActionForm action={decide}><input type="hidden" name="version" value={version.id} /><input type="hidden" name="decision" value="approve" /><Submit tone="primary" confirm="Publish it now?">Approve</Submit></ActionForm>
            <ActionForm action={decide}><input type="hidden" name="version" value={version.id} /><input type="hidden" name="decision" value="return" /><label className={styles.field}>What needs to change<textarea name="note" required minLength={3} maxLength={1000} /></label><div><Submit>Return to creator</Submit></div></ActionForm></>}
        </div>
      </div>
    </Panel>)}</SceneGrid>
    <Panel title="All published products"><form className={styles.toolbar}><label className={styles.field}>Search<input type="search" name="search" defaultValue={search} placeholder="Product or creator" /></label><button type="submit" className={styles.button}>Search</button></form>
      {products.length ? <Table label="Published products" head={["Product", "Creator", "Status", "Updated", ""]}>{products.map(row => <tr key={row.product.id}><td>{row.product.title}{row.product.status === "suspended" && <small>{row.product.reviewNote}</small>}</td><td>{row.product.official ? "Serrian Tide" : row.seller}</td><td><ProductStatusBadge status={row.product.status} /></td><td>{day(row.product.updatedAt)}</td>
        <td><details className={styles.details}><summary>{row.product.status === "suspended" ? "Restore" : "Suspend"}</summary><ActionForm action={suspend}><input type="hidden" name="product" value={row.product.id} /><input type="hidden" name="suspended" value={String(row.product.status !== "suspended")} /><label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} /></label><div><Submit small tone={row.product.status === "suspended" ? undefined : "danger"}>{row.product.status === "suspended" ? "Put back on sale" : "Suspend product"}</Submit></div></ActionForm></details></td></tr>)}</Table> : <Empty>No products match.</Empty>}</Panel>
  </StorePage>;
}
