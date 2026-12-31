"use client";

import { useState } from "react";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { styles } from "@/platform/ui/parts";
import { type PickArea, RecordPicker, type Ticked } from "@/platform/ui/record-picker";
import { markOfficial } from "./actions";

/** What isn't official yet. Nothing starts ticked, so releasing something is always a choice. */
export function OfficialRecords({ areas }: { areas: PickArea[] }) {
  const [ticked, setTicked] = useState<Ticked>({});
  // What was just marked leaves the list, and its tick with it.
  const current: Ticked = Object.fromEntries(areas.map(area => [area.id, new Set(area.records.map(record => record.key).filter(key => ticked[area.id]?.has(key)))]));
  const chosen = areas.filter(area => current[area.id].size), left = areas.reduce((sum, area) => sum + area.records.length, 0);
  // The form stays when the list is empty, so the answer to the last click stays too.
  return <ActionForm action={markOfficial}>{left > 0 && <>
    <p>Tick a whole row, or open it and tick single records. Leave anything you’re still working on.</p>
    <RecordPicker areas={areas} ticked={current} onChange={setTicked} />
    <input type="hidden" name="picks" value={JSON.stringify(Object.fromEntries(chosen.map(area => [area.id, [...current[area.id]].map(Number)])))} />
    <div className={styles.row}>
      <Submit key={left} tone="primary" disabled={!chosen.length} confirm="Members will see these right away.">Mark as official</Submit>
      <span className={styles.quiet} role="status">{chosen.length ? chosen.map(area => `${area.label}: ${current[area.id].size.toLocaleString("en-US")}`).join(", ") : "Nothing ticked yet."}</span>
    </div>
  </>}</ActionForm>;
}
