// Which record a picture belongs to, and what bringing pictures in would do. Nothing is read or written here.
import { createHash } from "node:crypto";

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

/** The record a picture belongs to: the same number and the same name, or else the only official record with that name. */
export function matchRecord(entry, records) {
  const exact = records.find(record => record.id === entry.id && record.name === entry.name);
  if (exact) return { record: exact, by: "number and name" };
  const named = records.filter(record => record.name === entry.name && record.official && !record.archived);
  return named.length === 1 ? { record: named[0], by: "name" } : { reason: named.length ? "several records have this name" : "no record has this name" };
}

/** What bringing in these pictures would do. Nothing is written here. */
export function planPictures(entries, { records, read, existing, place }) {
  const plan = { add: [], replace: [], same: [], byName: [], skip: [] }, taken = new Set();
  for (const entry of entries) {
    const { record, by, reason } = matchRecord(entry, records);
    if (!record) { plan.skip.push({ entry, reason }); continue; }
    const target = place(record, entry);
    if (taken.has(target)) { plan.skip.push({ entry, reason: "another picture is already for this record" }); continue; }
    const bytes = read(entry.file);
    if (!bytes) { plan.skip.push({ entry, reason: "the file is missing" }); continue; }
    if (sha256(bytes) !== entry.sha256) { plan.skip.push({ entry, reason: "the file is not the one the index describes" }); continue; }
    taken.add(target);
    if (by === "name") plan.byName.push({ entry, record });
    const before = existing(target);
    plan[!before ? "add" : sha256(before) === entry.sha256 ? "same" : "replace"].push({ entry, record, target, bytes });
  }
  return plan;
}
