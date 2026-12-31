import Link from "next/link";
import { Directory } from "@/features/navigation/directory/dashboard";
import styles from "@/features/navigation/directory/entrance.module.css";
import { pageMember } from "@/platform/authority/access";
import { ownerState } from "@/platform/authority/accounts";
import { librariesAreHidden } from "@/platform/system/libraries";
import type { Permission } from "@/platform/authority/permissions";
import { ClaimOwnership } from "./claim-ownership";

type Section = { title: string; subtitle: string; description: string; href: string; scene: string; needs: Permission[] | "admin" };

// Each page checks the same permission again. This only decides which cards to show.
const adminSections: Section[] = [
  { title: "USER MANAGEMENT", subtitle: "Accounts", description: "Find accounts and manage their access, status and membership.", href: "/admin/users", scene: "office-users", needs: ["users.read"] },
  { title: "STAFF ROLES", subtitle: "Permissions", description: "Choose what your staff can do and who helps run the site.", href: "/admin/staff", scene: "office-roles", needs: ["staff.manage"] },
  { title: "MEMBERSHIPS", subtitle: "Plans & Hosting", description: "Review plans, prices and extra hosting for Campaigns and Worlds.", href: "/admin/memberships", scene: "office-memberships", needs: ["memberships.manage"] },
  { title: "SHOP", subtitle: "Products & Orders", description: "Manage products, reviews, orders, refunds and promotions.", href: "/admin/store", scene: "shop", needs: ["store.products", "store.review", "store.orders", "store.refund", "store.promotions"] },
  { title: "COMMUNITY", subtitle: "Reports & Safety", description: "Review reports from The Commons and help keep it welcoming.", href: "/admin/community", scene: "office-community", needs: ["community.moderate", "community.restrict", "community.rooms"] },
  { title: "CONTENT OVERVIEW", subtitle: "Site-wide Content", description: "Review Campaigns, Characters, NPCs, ownership and catalog totals.", href: "/admin/content", scene: "office-overview", needs: "admin" },
  { title: "ARTWORK & TILESETS", subtitle: "Official Library", description: "Browse and manage official character, equipment and Atlas artwork.", href: "/admin/artwork", scene: "office-artwork", needs: "admin" },
  { title: "APPEARANCE", subtitle: "Site Theme", description: "Choose the site colors or publish a readable custom palette.", href: "/admin/appearance", scene: "office-appearance", needs: "admin" },
  { title: "MIGRATION CENTER", subtitle: "Data Transfer", description: "Bring accounts, Campaigns and libraries over from the original site.", href: "/admin/transfer", scene: "office-migration", needs: ["transfer.run"] },
  { title: "ACTIVITY HISTORY", subtitle: "Records", description: "See who changed accounts, access, orders and settings.", href: "/admin/history", scene: "office-activity", needs: ["history.read"] },
  { title: "SYSTEM", subtitle: "Health & Storage", description: "Check the database, storage and services behind the site.", href: "/admin/system", scene: "office-allowances", needs: "admin" },
];

export default async function AdminPage() {
  const member = await pageMember("admin.enter");
  const administrator = member.roles.includes("admin");
  const cards = adminSections.filter(({ needs }) => needs === "admin" ? administrator : needs.some(name => member.permissions.has(name)))
    .map(({ title, subtitle, description, href, scene }) => ({ title, subtitle, description, href, scene, key: href.slice("/admin/".length) }));
  const ownership = !member.ownerExists && administrator ? await ownerState() : null;

  return (
    <Directory username={member.name} cards={cards}
      section={{
        title: "Administration", subtitle: "Admin Dashboard",
        guide: [{ title: "Site administration", content: "Manage accounts and official content here. Open Appearance to preview a site theme before publishing it." }],
      }}>
      <p className={styles.intro}>Manage accounts, permissions and site-wide content for Serrian Tide.</p>
      {ownership && <ClaimOwnership only={ownership.administrators.length === 1} />}
      {administrator && await librariesAreHidden() && <div className={styles.control} style={{ marginBottom: "1.5rem" }}><h2>Your libraries are ready to publish</h2><p className={styles.intro} style={{ margin: ".5rem 0 1rem" }}>Members can’t see your Races yet. Choose which Races, Creatures, Skills and Items are official, and they appear in everyone’s libraries.</p><Link className="st-button is-primary" href="/admin/system#libraries">Review and publish</Link></div>}
    </Directory>
  );
}
