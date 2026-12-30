import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { money } from "@/platform/store/money";
import { readOrder } from "@/platform/store/orders";
import { providerById } from "@/platform/store/provider";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Notice, Page, Panel, styles } from "@/platform/ui/parts";
import { shop } from "@/platform/ui/shop-parts";
import { finishTestPayment } from "../../actions";

export const metadata: Metadata = { title: "Test Payment | Serrian Tide" };

/** Stands in for the payment company's own page while test payments are on. */
export default async function PayPage({ params }: { params: Promise<{ orderId: string }> }) {
  const member = await pageMember(), { orderId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(orderId)) notFound();
  const found = await readOrder({ id: orderId });
  if (!found || found.order.userId !== member.id || !providerById(found.order.provider)?.test) notFound();
  if (found.order.status !== "pending") redirect(`/shop/orders/${found.order.number}`);
  return <Page narrow title="Test Payment" eyebrow={`Order ${found.order.number}`} scene="shop">
    <Notice tone="warn"><strong>No money moves here.</strong> This page stands in for a real payment company, so every outcome can be tried safely.</Notice>
    <Panel title="Order">
      {found.lines.map(({ line }) => <div key={line.id} className={shop.total} style={{ border: 0, fontSize: "inherit", fontWeight: 400 }}><span>{line.title}</span><span>{money(line.totalCents, found.order.currency)}</span></div>)}
      <div className={shop.total}><span>Total</span><span>{money(found.order.totalCents, found.order.currency)}</span></div>
      <div className={styles.row} style={{ marginTop: "1.1rem" }}>{([["succeeded", "Pay now", "primary"], ["failed", "Decline the card", undefined], ["canceled", "Cancel", undefined]] as const).map(([result, label, tone]) =>
        <ActionForm key={result} action={finishTestPayment} className={styles.row}><input type="hidden" name="order" value={found.order.id} /><input type="hidden" name="result" value={result} /><Submit tone={tone}>{label}</Submit></ActionForm>)}</div>
    </Panel>
  </Page>;
}
