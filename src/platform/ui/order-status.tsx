import type { Order } from "@/platform/store/orders";
import { Badge, type Tone } from "./parts";

const STATUS: Record<Order["status"], [string, Tone]> = {
  pending: ["Waiting for payment", "warn"], paid: ["Paid", "good"], failed: ["Payment failed", "bad"], canceled: ["Canceled", "plain"],
  "partially-refunded": ["Partly refunded", "violet"], refunded: ["Refunded", "violet"],
};
export const ORDER_STATUSES = Object.entries(STATUS).map(([value, [label]]) => ({ value, label }));
export const OrderStatus = ({ status }: { status: Order["status"] }) => <Badge tone={STATUS[status][1]}>{STATUS[status][0]}</Badge>;
