import Link from "next/link";
import type { Product } from "@/platform/store/catalog";
import type { describeContents } from "@/platform/store/catalog";
import type { NeededRecord } from "@/platform/store/creations";
import { price } from "@/platform/store/money";
import { LIBRARIES, LIBRARY_NAMES } from "@/platform/store/record-kinds";
import shop from "./shop.module.css";
import { styles } from "./parts";

export { shop };

/** The product's own cover, or one of the animated Serrian Tide scenes. */
export function Cover({ product, className = "" }: { product: Pick<Product, "title" | "scene" | "coverFileId">; className?: string }) {
  return <div className={`${shop.cover} ${className}`}>
    {/* Covers are already resized and re-encoded, and need the site's own access check. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {product.coverFileId ? <img src={`/api/store/files/${product.coverFileId}`} alt="" loading="lazy" />
      : <canvas width="176" height="96" data-scene={product.scene} aria-hidden="true" />}
  </div>;
}
const countOf = (count: number, library: keyof typeof LIBRARIES) => `${count} ${count === 1 ? LIBRARIES[library].one : LIBRARIES[library].many}`;
/** The Races, Creatures and other library records in a product, one line for each kind however many there are. */
export function RecordLines({ entries, note, open }: { entries: Awaited<ReturnType<typeof describeContents>>; note?: string; open?: boolean }) {
  const kinds = LIBRARY_NAMES.map(library => ({ library, all: entries.filter(entry => entry.library === library) })).filter(kind => kind.all.length);
  if (!kinds.length) return null;
  return <ul className={styles.lines}>{kinds.map(({ library, all }) => <li key={library}>
    <span><span className={styles.strong}>{countOf(all.length, library)}</span><span className={shop.names}>{all.map(entry => entry.name).join(", ")}</span>{note && <span className={styles.quiet}>{note}</span>}</span>
    {open && <Link className={`${styles.button} ${styles.small}`} href={LIBRARIES[library].href}>Open {LIBRARIES[library].many}</Link>}
  </li>)}</ul>;
}
/** What comes along because something in the product needs it, or because a World uses it. */
export function AlsoIncluded({ records }: { records: NeededRecord[] }) {
  if (!records.length) return null;
  const kinds = LIBRARY_NAMES.map(library => ({ library, all: records.filter(record => record.library === library) })).filter(kind => kind.all.length);
  return <details className={styles.details} style={{ marginTop: ".6rem" }}><summary>Also included, because these need it: {kinds.map(kind => countOf(kind.all.length, kind.library)).join(", ")}</summary>
    {kinds.map(({ library, all }) => <p key={library}><span className={styles.strong}>{LIBRARIES[library].many}:</span> <span className={styles.quiet}>{all.map(record => record.name).join(", ")}</span></p>)}
  </details>;
}
export function ProductCard({ row, currency, owned }: { row: { product: Product; category: string; seller: string }; currency: string; owned?: boolean }) {
  const { product } = row;
  return <article className={shop.card}>
    <Cover product={product} />
    <div className={shop.body}>
      <h3><Link href={`/shop/${product.slug}`}>{product.title}</Link></h3>
      <p>{product.summary}</p>
      <div className={shop.foot}><span className={shop.price}>{owned ? "Owned" : price(product.priceCents, currency)}</span><span className={styles.quiet}>{product.official ? "Serrian Tide" : row.seller}</span></div>
    </div>
  </article>;
}
