export type TransferCommand = "rehearse" | "replace" | "update" | "compare" | "files" | "undo";
export type TransferJob = { id: string; command: TransferCommand; source: string; startedAt: string };
type Counts = { add: number; change: number; same: number; keptOurs: number; removedThere: number; removedHere: number; conflicts: number };
export type TransferReport = {
  id?: string; origin?: string; headline?: Record<string, number>; groups?: Record<string, number | Counts>;
  orphans?: { table: string; parent: string; count: number }[];
  credentials?: { total: number; compatible: number }; people?: { total: number; withoutPassword: number; withoutRole: number };
  upgrade?: { applied: string[]; changedTables: { table: string; lost: number; altered: number }[] };
  update?: { groups: Record<string, Counts>; total: Counts }; firstTime?: boolean; localAccounts?: string[]; administrators?: string[];
  records?: number; tables?: number; differences?: { table: string; reason?: string; missing?: number; extra?: number; altered?: number }[];
  added?: number; changed?: number; confirmed?: number; conflicts?: number | unknown[]; leftBehind?: string[];
  stored?: { label: string; needed: number; missing: number }[];
  files?: { folder: string; copied: number; present: number; bytes: number; problems: string[] }[];
};
export type TransferStatus = { state: "running" | "done" | "failed"; steps: string[]; message?: string; report?: TransferReport };
