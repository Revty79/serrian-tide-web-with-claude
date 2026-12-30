import type { ReactNode } from "react";
import type { Member } from "@/platform/authority/access";
import type { Permission } from "@/platform/authority/permissions";
import { openRefunds, reviewQueue } from "@/platform/store/catalog";
import { paymentProvider } from "@/platform/store/provider";
import { Notice, Page } from "@/platform/ui/parts";

const SECTIONS: { label: string; path: string; needs: Permission }[] = [
  { label: "Official products", path: "/admin/store", needs: "store.products" },
  { label: "Reviews", path: "/admin/store/reviews", needs: "store.review" },
  { label: "Orders", path: "/admin/store/orders", needs: "store.orders" },
  { label: "Refunds", path: "/admin/store/refunds", needs: "store.refund" },
  { label: "Promotions", path: "/admin/store/promotions", needs: "store.promotions" },
  { label: "Creators", path: "/admin/store/creators", needs: "store.rules" },
  { label: "Shop rules", path: "/admin/store/rules", needs: "store.rules" },
];
export const firstSection = (member: Member) => SECTIONS.find(section => member.permissions.has(section.needs))?.path;

export async function StorePage({ member, current, children }: { member: Member; current: string; children: ReactNode }) {
  const [reviews, refunds] = await Promise.all([member.permissions.has("store.review") ? reviewQueue() : [], member.permissions.has("store.refund") ? openRefunds() : []]);
  const provider = paymentProvider(), waiting: Record<string, number> = { "/admin/store/reviews": reviews.length, "/admin/store/refunds": refunds.length };
  return <Page title="Shop Management" eyebrow="Products & Orders" scene="shop" current={current}
    tabs={SECTIONS.filter(section => member.permissions.has(section.needs)).map(section => ({ label: section.label, href: section.path, count: waiting[section.path] }))}>
    {!provider ? <Notice tone="warn">Payments aren’t set up on this server, so only free products can be ordered.</Notice> : provider.test && <Notice tone="warn">Test payments are on. Orders are real records, but no money moves.</Notice>}
    {children}
  </Page>;
}
