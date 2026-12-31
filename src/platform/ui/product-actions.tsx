import Link from "next/link";
import { removeProduct, sellProduct } from "@/app/shop/actions";
import type { Product } from "@/platform/store/catalog";
import { ActionForm, Submit } from "./action-form";
import { styles } from "./parts";

/** Edit is always there. A product someone has can't be deleted, so it can be taken off sale instead. */
export function ProductActions({ product, ordered, official }: { product: Product; ordered: boolean; official?: boolean }) {
  const id = <input type="hidden" name="id" value={product.id} />;
  return <span className={`${styles.row} ${styles.end}`}>
    <Link className={`${styles.button} ${styles.small}`} href={`/shop/sell/${product.id}`}>Edit</Link>
    {!ordered ? <ActionForm action={removeProduct} className={styles.row}>{id}{official && <input type="hidden" name="official" value="1" />}<Submit small tone="danger" confirm="Delete it for good?">Delete</Submit></ActionForm>
      : product.status === "published" ? <ActionForm action={sellProduct} className={styles.row}>{id}<input type="hidden" name="on" value="false" /><Submit small confirm="Customers keep it.">Take off sale</Submit></ActionForm>
      : null}
  </span>;
}
