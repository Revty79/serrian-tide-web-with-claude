import type { weaponSheet } from "@/platform/system/weapon-sheet";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import { correctWeapons } from "./actions";

const COLUMNS = [["Damage", "damage"], ["Attack", "attack"], ["Draw", "draw"], ["Reload", "reload"], ["Durability", "durability"]] as const;

type Weapon = Awaited<ReturnType<typeof weaponSheet>>[number];
const LABELS = { ...Object.fromEntries(COLUMNS.map(([label, part]) => [part, label])), settle: "between shots", fill: "filling" } as Record<Weapon["own"][number]["part"], string>;
const kept = ({ name, own }: Weapon) => `${name} (${own.map(({ part, mode, has, now }) => `${mode ? `${mode.name}, between shots` : LABELS[part]} ${has ?? "—"}, your sheet ${now}`).join("; ")})`;
/** What has no column of its own: the time between shots, and filling a power cell. */
const more = ({ changes }: Weapon) => changes.flatMap(({ part, mode, has, now }) => part === "settle" ? [`Adds between shots: ${has} → ${now}`] : part === "fill" ? [`Filling, for each charge: ${has} → ${now}`] : mode ? [`${mode.name}, between shots: ${has} → ${now}`] : []).join(", ");

/** The owner's weapon sheet, before and after. Gone from the page once every number is in. */
export function WeaponSheet({ weapons, listed }: { weapons: Weapon[]; listed: number }) {
  const waiting = weapons.filter(({ changes }) => changes.length), own = weapons.filter(entry => entry.own.length);
  if (!waiting.length) return null;
  return <Panel id="weapons" title="Weapon sheet" note="Your sheet has other numbers for these weapons than the import. This puts them in, with five times the Durability for weapons and armor. A weapon is found by its Item ID." actions={<Badge tone="warn">{`${waiting.length} to correct`}</Badge>}><div className={styles.stack}>
    {weapons.length < listed && <p>{weapons.length} of the {listed} weapons, armors and rounds on the list are on this site. Bring more over later, and this comes back for those.</p>}
    <details className={styles.details}><summary>See everything, before and after</summary>
      <Table label="Weapon sheet" head={["Weapon or armor", ...COLUMNS.map(([label]) => ({ label, right: true as const })), "Also"]}>{waiting.map(weapon => <tr key={weapon.id}><td>{weapon.name}{weapon.listed && <small>On your sheet: {weapon.listed}</small>}</td>{COLUMNS.map(([label, part]) => {
        const change = weapon.changes.find(entry => entry.part === part);
        return <td key={label} data-align="right">{change ? `${change.has} → ${change.now}` : "—"}</td>;
      })}<td>{more(weapon) || "—"}</td></tr>)}</Table>
    </details>
    {own.length > 0 && <Notice tone="warn">Someone changed these numbers since the import, so they are left alone. You can change them in The Heavens → Equipment: {own.map(kept).join(", ")}.</Notice>}
    <ActionForm action={correctWeapons}><div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Use the weapon sheet</Submit></div></ActionForm>
  </div></Panel>;
}
