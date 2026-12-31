import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { ACCEPTED_FILES, alsoIncluded, describeContents, FILE_LIMIT, listCategories, choiceValue, offerable, readProduct, SCENES, wasOrdered } from "@/platform/store/catalog";
import { price } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { FileUpload } from "@/platform/ui/file-upload";
import { ContentsEditor, ContentsPicker } from "@/platform/ui/product-contents";
import { ProductStatusBadge } from "@/platform/ui/product-status";
import { Badge, bytes, day, Empty, Notice, Panel, styles } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { AlsoIncluded, Cover, shop } from "@/platform/ui/shop-parts";
import { editContents, editListing, editNotes, editPrice, pullProduct, removeProduct, sellProduct, sendProduct } from "../../actions";

export const metadata: Metadata = { title: "Edit Product | Serrian Tide" };
const SCENE_NAMES: Record<(typeof SCENES)[number], string> = {
  shop: "The Shop", worlds: "Worlds", heavens: "The Heavens", realms: "The Realms", convergence: "Convergence", commons: "The Commons", "office-artwork": "Artwork studio", "office-equipment": "Armory", "office-inventory": "Storeroom",
  "office-creatures": "Creatures", "office-races": "Peoples", "office-skills": "Training", "office-derived-abilities": "Arcane study", "office-campaigns": "Campaign table", "office-overview": "Library",
};

export default async function EditProductPage({ params }: { params: Promise<{ productId: string }> }) {
  const member = await pageMember(), { productId } = await params;
  const found = /^[0-9a-f-]{36}$/.test(productId) ? await readProduct({ id: productId }) : null;
  if (!found || (found.product.official ? !member.permissions.has("store.products") : found.product.sellerId !== member.id)) notFound();
  const { product, open, live } = found, version = open ?? live!, reviewing = open?.status === "in-review", listing = version.listing;
  const [contents, along, groups, ordered, categories, settings] = await Promise.all([describeContents(version.contents), alsoIncluded(product.sellerId, version.contents), offerable(product.sellerId, product.id, version.contents), wasOrdered(product.id), listCategories(), readSettings()]);
  const id = <input type="hidden" name="id" value={product.id} />;
  return <main className={styles.page}><div className={styles.stack}>
    <div className={`${styles.row} ${styles.between}`}>
      <div><p><Link href={product.official ? "/admin/store" : "/shop/sell"}>{product.official ? "Official products" : "Creator Workshop"}</Link></p><h1 style={{ fontSize: "1.7rem", color: "var(--st-text-strong)" }}>{listing.title}</h1></div>
      <span className={styles.row}><ProductStatusBadge status={product.status} />{product.official && <Badge tone="gold">Official</Badge>}{live && <Link className={`${styles.button} ${styles.small}`} href={`/shop/${product.slug}`}>View in the Shop</Link>}</span>
    </div>
    {product.status === "suspended" && <Notice tone="bad"><strong>This product is suspended.</strong> {product.reviewNote}</Notice>}
    {open?.status === "returned" && <Notice tone="warn"><strong>Changes are needed before this can be published.</strong> {open.reviewNote}</Notice>}
    {reviewing && <Notice>Version {version.number} is being reviewed, so it can’t be edited right now.</Notice>}
    {live && !open && <Notice>This is what customers see now. Your next change starts version {live.number + 1}, which {product.official ? "goes live when you publish it" : "goes live after review"}.</Notice>}
    <div className={styles.split}>
      <fieldset disabled={reviewing} className={styles.stack} style={{ border: 0, padding: 0, margin: 0 }}>
        <Panel title="What customers receive"><div className={styles.stack}>
          {contents.length ? <ContentsEditor action={editContents} productId={product.id} entries={contents.map(entry => ({ value: choiceValue(entry.item), name: entry.name, kind: entry.kind, detail: entry.bytes ? bytes(entry.bytes) : entry.item.type === "record" ? entry.detail : "" }))} /> : <Empty>Nothing yet. Choose from your creations below, or upload a file.</Empty>}
          <AlsoIncluded records={along} />
        </div></Panel>
        <Panel title="Add your creations" note="Pick one thing, or several to sell as a bundle. Customers use them in the Campaigns they run. The originals stay yours.">
          <ContentsPicker action={editContents} productId={product.id} groups={groups} included={contents.length} />
        </Panel>
        <Panel title="Add a file" note="Something you made elsewhere, such as an adventure or a workbook.">
          <FileUpload to={`/api/store/files?product=${product.id}&purpose=content`} accept={ACCEPTED_FILES} label="Choose a file" note={`PDF, Word, Excel, PowerPoint, e-books, images, audio, text or ZIP, up to ${bytes(FILE_LIMIT)}. Only customers can download it.`} />
        </Panel>
        <Panel title="Shop listing"><ActionForm action={editListing} key={version.id}>{id}
          <div className={styles.fields}><label className={styles.field}>Title<input name="title" required maxLength={120} defaultValue={listing.title} /></label>
            <label className={styles.field}>Category<select name="category" defaultValue={listing.categoryId}>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>
          <label className={styles.field}>Summary<input name="summary" maxLength={200} defaultValue={listing.summary} /><small>One sentence shown on the product’s card.</small></label>
          <label className={styles.field}>Description<textarea name="description" rows={9} maxLength={10000} defaultValue={listing.description} /></label>
          <label className={styles.field}>Animated scene<select name="scene" defaultValue={listing.scene}>{SCENES.map(scene => <option key={scene} value={scene}>{SCENE_NAMES[scene]}</option>)}</select><small>Shown when the product has no cover picture.</small></label>
          <div><Submit tone="primary">Save listing</Submit></div>
        </ActionForm></Panel>
        {live && <Panel title={`What’s new in version ${open ? version.number : live.number + 1}`}><ActionForm action={editNotes}>{id}<label className={styles.field}>Notes for customers<textarea name="notes" maxLength={1000} defaultValue={open?.notes} /></label><div><Submit>Save notes</Submit></div></ActionForm></Panel>}
      </fieldset>
      <div className={`${styles.stack} ${styles.sticky}`}>
        <SceneGrid className={shop.hero} scenes={listing.scene + listing.coverFileId}><article><Cover product={listing} /></article></SceneGrid>
        <Panel title="Publish"><div className={styles.stack}>
          <ActionForm action={editPrice} className={styles.toolbar}>{id}<label className={styles.field}>Price in {settings["store.currency"]}<input name="price" inputMode="decimal" placeholder="0 makes it free" defaultValue={product.priceCents === null ? "" : (product.priceCents / 100).toFixed(2)} /></label><Submit>Save price</Submit></ActionForm>
          <p className={styles.quiet}>Now: {price(product.priceCents, settings["store.currency"])}. A price change applies right away and never affects past orders.</p>
          {reviewing ? <ActionForm action={pullProduct}>{id}<Submit confirm="Stop the review?">Withdraw</Submit></ActionForm>
            : (open || !live) && !["suspended", "retired"].includes(product.status) && <ActionForm action={sendProduct}>{id}<Submit tone="primary">{product.official ? `Publish version ${version.number}` : "Send for review"}</Submit></ActionForm>}
          {product.status === "published" && <ActionForm action={sellProduct}>{id}<input type="hidden" name="on" value="false" /><Submit confirm="New customers won’t see it.">Take off sale</Submit></ActionForm>}
          {product.status === "retired" && <ActionForm action={sellProduct}>{id}<input type="hidden" name="on" value="true" /><Submit tone="primary">Put back on sale</Submit></ActionForm>}
          {!ordered && !reviewing && <ActionForm action={removeProduct}>{id}{product.official && <input type="hidden" name="official" value="1" />}<Submit tone="danger" confirm="This can’t be undone. Your creations stay.">Delete product</Submit></ActionForm>}
        </div></Panel>
        {!reviewing && <Panel title="Cover picture"><FileUpload to={`/api/store/files?product=${product.id}&purpose=cover`} accept=".png,.jpg,.jpeg,.webp" label="Choose a picture" note="PNG, JPEG or WebP. It’s cropped to a wide shape." /></Panel>}
        {found.versions.some(entry => entry.status === "approved") && <Panel title="Versions"><ul className={styles.lines}>{found.versions.filter(entry => entry.status === "approved").map(entry => <li key={entry.id}><span>Version {entry.number}</span><span className={styles.quiet}>{day(entry.decidedAt)}</span></li>)}</ul></Panel>}
      </div>
    </div>
  </div></main>;
}
