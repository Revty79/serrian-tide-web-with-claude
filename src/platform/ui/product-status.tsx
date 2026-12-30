import type { ProductStatus } from "@/db/platform/store";
import { Badge, type Tone } from "./parts";

const STATUS: Record<ProductStatus, [string, Tone]> = {
  draft: ["Draft", "plain"], "in-review": ["In review", "warn"], "changes-requested": ["Needs changes", "bad"],
  published: ["On sale", "good"], suspended: ["Suspended", "bad"], retired: ["Off sale", "plain"],
};
export const ProductStatusBadge = ({ status }: { status: ProductStatus }) => <Badge tone={STATUS[status][1]}>{STATUS[status][0]}</Badge>;
