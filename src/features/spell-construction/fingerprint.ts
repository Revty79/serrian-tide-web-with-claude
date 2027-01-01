import { createHash } from "node:crypto";
import type { SpellDocument } from "./models/spell";

const sorted = (_key: string, value: unknown) => value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined && entry !== "").sort(([a], [b]) => a < b ? -1 : 1)) : value;

/** Tells whether the parts of a Spell are exactly as an earlier version of a list left them. Any change since gives another one. */
export const fingerprint = ({ containers, progressive }: Pick<SpellDocument, "containers" | "progressive">): string =>
  createHash("sha256").update(JSON.stringify([containers, progressive.milestones.map(({ level, changes }) => [level, changes])], sorted)).digest("hex").slice(0, 16);
