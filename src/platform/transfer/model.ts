export type TransferCommand = "rehearse" | "review" | "choose" | "replace" | "update" | "compare" | "files" | "undo";
export type TransferJob = { id: string; command: TransferCommand; source: string; startedAt: string };
/** An area with every record in it, or the ones ticked. */
export type Picks = Record<string, true | string[]>;
export type ChoiceArea = { id: string; label: string; note: string; records: { key: string; name: string; detail: string; here?: true }[] };
export type ReviewArea = { id: string; label: string; total: number; chosen: number; along: number; examples: { name: string; because: string }[] };
type Counts = { add: number; change: number; same: number; keptOurs: number; removedThere: number; removedHere: number; conflicts: number };
export type TransferReport = {
  id?: string; origin?: string; headline?: Record<string, number>; groups?: Record<string, number | Counts>;
  orphans?: { table: string; parent: string; count: number }[];
  credentials?: { total: number; compatible: number }; people?: { total: number; withoutPassword: number; withoutRole: number };
  /** Records in the copy that this site has no place for. */
  notUsed?: { table: string; column?: string; records: number }[];
  update?: { groups: Record<string, Counts>; total: Counts }; firstTime?: boolean; localAccounts?: string[]; administrators?: string[];
  review?: ReviewArea[]; chosen?: boolean; leftOut?: Record<string, number>; reassigned?: number; madeHere?: Record<string, number>;
  records?: number; tables?: number; differences?: { table: string; reason?: string; missing?: number; extra?: number; altered?: number }[];
  added?: number; changed?: number; confirmed?: number; conflicts?: number | unknown[]; leftBehind?: string[];
  stored?: { label: string; needed: number; missing: number }[];
  files?: { folder: string; copied: number; present: number; bytes: number; problems: string[] }[];
};
/** The backup that was checked last. The lists themselves are loaded when someone wants to choose. */
export type TransferCheck = { source: string; report: TransferReport };
export type TransferStatus = { state: "running" | "done" | "failed"; steps: string[]; message?: string; report?: TransferReport };
