import Link from "next/link";
import type { Product } from "@/platform/store/catalog";
import { price } from "@/platform/store/money";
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
