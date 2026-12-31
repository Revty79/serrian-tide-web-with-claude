import type { spellAmounts } from "@/platform/system/spell-amounts";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import { correctSpells } from "./actions";

const Lines = ({ lines }: { lines: string[] }) => <>{lines.map((line, i) => <div key={i}>{line}</div>)}</>;

/** The Spells the first import got wrong, before and after. Gone from the page once they are all corrected. */
export function SpellAmounts({ spells }: { spells: Awaited<ReturnType<typeof spellAmounts>> }) {
  const waiting = spells.filter(({ state }) => state === "waiting"), changed = spells.filter(({ state }) => state === "changed");
  if (!waiting.length && !changed.length) return null;
  return <Panel id="spells" title="Spell amounts" note="The first import couldn’t read the damage, healing or draining of these Spells on your sheet. This puts back what your own text says." actions={<Badge tone={waiting.length ? "warn" : "good"}>{waiting.length ? `${waiting.length} to correct` : "Corrected"}</Badge>}><div className={styles.stack}>
    {waiting.length > 0 && <>
      <p>Mana is worked out from the parts of a Spell, so it changes along with them. Levels stay as they are.</p>
      <details className={styles.details}><summary>See every Spell, before and after</summary>
        <Table label="Spell amounts" head={["Spell", "Now", "After", { label: "Mana now", right: true }, { label: "Mana after", right: true }, { label: "Your sheet", right: true }]}>{waiting.map(({ skillId, name, before, after, mana }) => <tr key={skillId}><td>{name}</td><td><Lines lines={before} /></td><td><Lines lines={after} /></td><td data-align="right">{mana.before}</td><td data-align="right">{mana.after}</td><td data-align="right">{mana.sheet ?? "—"}</td></tr>)}</Table>
      </details>
    </>}
    {changed.length > 0 && <Notice tone="warn">Someone changed these since the import, so they are left alone. Check them in The Heavens → Skills: {changed.map(({ name }) => name).join(", ")}.</Notice>}
    <ActionForm action={correctSpells}>{waiting.length > 0 && <div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Correct these Spells</Submit></div>}</ActionForm>
  </div></Panel>;
}
