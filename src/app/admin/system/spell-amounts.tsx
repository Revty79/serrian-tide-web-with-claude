import type { spellAmounts, spellSidesReport } from "@/platform/system/spell-amounts";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import { correctSpells, sideSpells } from "./actions";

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

/** Who in an area each part is for. It follows the amounts, because correcting those replaces some parts. */
export function SpellSides({ spells, ready }: { spells: Awaited<ReturnType<typeof spellSidesReport>>; ready: boolean }) {
  const waiting = spells.filter(({ state }) => state === "waiting"), changed = spells.filter(({ state }) => state === "changed");
  if (!waiting.length && (!changed.length || !ready)) return null;
  return <Panel id="spell-sides" title="Allies and enemies" note="Your text says who these Spells help and who they hurt. Without this, every part reaches everyone in the area." actions={<Badge tone={waiting.length ? "warn" : "good"}>{waiting.length ? `${waiting.length} to set` : "Set"}</Badge>}><div className={styles.stack}>
    {waiting.length > 0 && <>
      <p>Amounts, mana and levels stay as they are. Parts that are not listed still reach everyone.</p>
      <details className={styles.details}><summary>See every Spell, and who each part is for</summary>
        <Table label="Allies and enemies" head={["Spell", "Allies only", "Enemies only", "Your text"]}>{waiting.map(({ skillId, name, allies, enemies, text }) => <tr key={skillId}><td>{name}</td><td><Lines lines={allies} /></td><td><Lines lines={enemies} /></td><td>{text}</td></tr>)}</Table>
      </details>
    </>}
    {ready && changed.length > 0 && <Notice tone="warn">Someone changed these since the import, so they are left alone. Set them in The Heavens → Skills, under Who It Affects: {changed.map(({ name }) => name).join(", ")}.</Notice>}
    {waiting.length > 0 && !ready && <Notice>Correct the Spell amounts first. Then this button appears.</Notice>}
    <ActionForm action={sideSpells}>{ready && waiting.length > 0 && <div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Set allies and enemies</Submit></div>}</ActionForm>
  </div></Panel>;
}
