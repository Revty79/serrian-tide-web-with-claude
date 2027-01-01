import type { spellAmounts, spellGrowthReport, spellSidesReport } from "@/platform/system/spell-amounts";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import type { ActionResult } from "@/platform/action";
import { correctBonuses, correctSpells, growSpells, sideSpells } from "./actions";

const Lines = ({ lines }: { lines: string[] }) => <>{lines.map((line, i) => <div key={i}>{line}</div>)}</>;

type Compared = { spells: Awaited<ReturnType<typeof spellAmounts>> };
/** The Spells the first import got wrong, before and after. Gone from the page once they are all corrected. */
export const SpellAmounts = ({ spells }: Compared) => <Corrections spells={spells} id="spells" title="Spell amounts" button="Correct these Spells" action={correctSpells}
  note="The first import couldn’t read the damage, healing or draining of these Spells on your sheet. This puts back what your own text says." />;
export const SpellBonuses = ({ spells, ready }: Compared & { ready: boolean }) => <Corrections spells={spells} ready={ready} id="spell-bonuses" title="Bonuses and penalties" button="Correct bonuses and penalties" action={correctBonuses}
  note="The first import made +5% into +25% and counted many others only once. This makes each one what your own text says, and the site uses it in a fight by itself." />;
function Corrections({ spells, ready = true, id, title, note, button, action }: Compared & { ready?: boolean; id: string; title: string; note: string; button: string; action: () => Promise<ActionResult> }) {
  const waiting = spells.filter(({ state }) => state === "waiting"), changed = spells.filter(({ state }) => state === "changed");
  if (!waiting.length && (!changed.length || !ready)) return null;
  return <Panel id={id} title={title} note={note} actions={<Badge tone={waiting.length ? "warn" : "good"}>{waiting.length ? `${waiting.length} to correct` : "Corrected"}</Badge>}><div className={styles.stack}>
    {waiting.length > 0 && <>
      <p>Mana is worked out from the parts of a Spell, so it changes along with them. Levels stay as they are.</p>
      <details className={styles.details}><summary>See every Spell, before and after</summary>
        <Table label={title} head={["Spell", "Now", "After", { label: "Mana now", right: true }, { label: "Mana after", right: true }, { label: "Your sheet", right: true }]}>{waiting.map(({ skillId, name, before, after, mana }) => <tr key={skillId}><td>{name}</td><td><Lines lines={before} /></td><td><Lines lines={after} /></td><td data-align="right">{mana.before}</td><td data-align="right">{mana.after}</td><td data-align="right">{mana.sheet ?? "—"}</td></tr>)}</Table>
      </details>
    </>}
    {ready && changed.length > 0 && <Notice tone="warn">Someone changed these since the import, so they are left alone. Check them in The Heavens → Skills: {changed.map(({ name }) => name).join(", ")}.</Notice>}
    {waiting.length > 0 && !ready && <Notice>Do the Spell lists above first. Then this button appears.</Notice>}
    <ActionForm action={action}>{ready && waiting.length > 0 && <div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">{button}</Submit></div>}</ActionForm>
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
        <Table label="Allies and enemies" head={["Spell", "Allies only", "Enemies only", "Everyone", "Your text"]}>{waiting.map(({ skillId, name, allies, enemies, everyone, text }) => <tr key={skillId}><td>{name}</td><td><Lines lines={allies} /></td><td><Lines lines={enemies} /></td><td><Lines lines={everyone} /></td><td>{text}</td></tr>)}</Table>
      </details>
    </>}
    {ready && changed.length > 0 && <Notice tone="warn">Someone changed these since the import, so they are left alone. Set them in The Heavens → Skills, under Who It Affects: {changed.map(({ name }) => name).join(", ")}.</Notice>}
    {waiting.length > 0 && !ready && <Notice>Correct the Spell amounts first. Then this button appears.</Notice>}
    <ActionForm action={sideSpells}>{ready && waiting.length > 0 && <div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Set allies and enemies</Submit></div>}</ActionForm>
  </div></Panel>;
}

/** What each Spell that grows gives at each level. It builds on the amounts and the sides. */
export function SpellGrowth({ spells, ready }: { spells: Awaited<ReturnType<typeof spellGrowthReport>>; ready: boolean }) {
  const waiting = spells.filter(({ state }) => state === "waiting"), changed = spells.filter(({ state }) => state === "changed");
  if (!waiting.length) return null;
  return <Panel id="spell-growth" title="Spells that grow" note="Your text says these Spells get stronger as the caster does. Until now they did the same at every level." actions={<Badge tone="warn">{`${waiting.length} to set`}</Badge>}><div className={styles.stack}>
    <p>The cost of a Spell is the same at every level. Where the import had a part wrong, such as a bonus counted as 25% instead of 5%, that is put right as well, and the mana follows it.</p>
    <details className={styles.details}><summary>See every Spell, level by level</summary>
      <Table label="Spells that grow" head={["Spell", "Level", "Your text", "What it will do"]}>{waiting.flatMap(({ skillId, name, levels, mana }) => levels.map(({ level, text, does }, i) => <tr key={`${skillId}-${level}`}>
        <td>{i === 0 && <>{name}<br /><small className={styles.quiet}>Mana {mana.before === mana.after ? `stays ${mana.after}` : `${mana.before} → ${mana.after}`}. Your sheet: {mana.sheet ?? "—"}</small></>}</td><td>{level}</td><td>{text}</td><td><Lines lines={does} /></td></tr>))}</Table>
    </details>
    {ready && changed.length > 0 && <Notice tone="warn">Someone changed these since the import, so they are left alone: {changed.map(({ name }) => name).join(", ")}.</Notice>}
    {!ready && <Notice>Correct the Spell amounts and set allies and enemies first. Then this button appears.</Notice>}
    <ActionForm action={growSpells}>{ready && <div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Let these Spells grow</Submit></div>}</ActionForm>
  </div></Panel>;
}
