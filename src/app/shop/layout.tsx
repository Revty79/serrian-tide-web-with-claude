import Link from "next/link";
import { AuthenticatedNavigation } from "@/app/authenticated-navigation";
import { currentMember } from "@/platform/authority/access";
import { shop } from "@/platform/ui/shop-parts";
import { styles } from "@/platform/ui/parts";

/** Anyone can browse. Buying, the Library and selling need an account. */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const member = await currentMember();
  return <>
    {member ? <AuthenticatedNavigation context="shop" roles={member.roles} username={member.username} />
      : <header className={shop.visitor}><Link href="/"><strong className="font-evanescent st-brand">SERRIAN TIDE</strong></Link>
        <nav className={styles.row} aria-label="Account"><Link className={styles.tab} href="/shop">Shop</Link><Link className={styles.tab} href="/login">Log In</Link><Link className={styles.tab} href="/register">Create Account</Link></nav></header>}
    {children}
  </>;
}
