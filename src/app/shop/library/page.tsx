import type { Metadata } from "next";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { readLibrary } from "@/platform/store/catalog";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, day, Empty, Page, Panel, styles } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { Cover, RecordLines, shop } from "@/platform/ui/shop-parts";
import { retryDelivery } from "../actions";

export const metadata: Metadata = { title: "My Library | Serrian Tide" };

export default async function LibraryPage() {
  const member = await pageMember(), items = await readLibrary(member.id);
  return <Page title="My Library" eyebrow="Yours to Keep" scene="office-inventory" intro="Everything you own from the Shop, including updates. It stays here even if you end a membership.">
    {!items.length && <Panel><Empty>Nothing here yet. <Link href="/shop">Browse the Shop</Link></Empty></Panel>}
    <SceneGrid className={styles.stack} scenes={items.map(row => row.entitlement.id).join()}>{items.map(row => <Panel key={row.entitlement.id}><article className={shop.item} style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      <Cover product={row.product} className={shop.thumb} />
      <div style={{ flex: "1 1 18rem", minWidth: 0 }}>
        <div className={`${styles.row} ${styles.between}`}><h2><Link href={`/shop/${row.product.slug}`}>{row.product.title}</Link></h2><span className={styles.quiet}>{row.entitlement.source === "grant" ? "A gift" : row.entitlement.source === "bundle" ? "Part of a set" : "Bought"} {day(row.entitlement.grantedAt)}, version {row.latest}</span></div>
        <RecordLines entries={row.contents} open />
        {row.contents.some(entry => entry.item.type === "record" && !entry.ready) && <ActionForm action={retryDelivery} className={styles.row}><input type="hidden" name="entitlement" value={row.entitlement.id} /><span className={styles.quiet}>Some of these aren’t in your libraries yet.</span><Submit small>Get them ready</Submit></ActionForm>}
        <ul className={styles.lines}>{row.contents.filter(entry => entry.item.type !== "record").map((entry, index) => <li key={index}>
          <span>{entry.name} <Badge tone="violet">{entry.kind}</Badge>{entry.bytes ? <span className={styles.quiet}> {bytes(entry.bytes)}</span> : null}</span>
          {!entry.ready ? <ActionForm action={retryDelivery} className={styles.row}><input type="hidden" name="entitlement" value={row.entitlement.id} /><Submit small>Get it ready</Submit></ActionForm>
            : entry.item.type === "file" ? <a className={`${styles.button} ${styles.small}`} href={`/api/store/files/${entry.item.fileId}`} download>Download</a>
            : entry.item.type === "world" ? <Link className={`${styles.button} ${styles.small}`} href="/heavens/campaigns/new">Use in a Campaign</Link>
            : entry.item.type === "artwork" ? <Link className={`${styles.button} ${styles.small}`} href="/artwork">Open artwork</Link>
            : <span className={styles.quiet}>Listed separately</span>}
        </li>)}</ul>
      </div>
    </article></Panel>)}</SceneGrid>
  </Page>;
}
