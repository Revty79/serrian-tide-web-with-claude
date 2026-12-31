import type { dodgeSkills } from "@/platform/system/dodge-skills";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import { chooseDodgeSkill, dropDodgeSkill } from "./actions";

export function DodgeSkills({ skills: { chosen, offered } }: { skills: Awaited<ReturnType<typeof dodgeSkills>> }) {
  const likely = chosen.length ? undefined : offered.find(({ label }) => label === "Evasion")?.label;
  return <Panel id="dodge" title="Dodge" note="Which Skill a Character rolls to Dodge. With more than one, their best counts. Someone who never learned it uses the Skill or Attribute it grows from." actions={<Badge tone={chosen.length ? "good" : "bad"}>{chosen.length ? "Set" : "Not set"}</Badge>}><div className={styles.stack}>
    {!chosen.length && <Notice tone="bad">Players’ Characters can’t Dodge until you choose at least one Skill.</Notice>}
    {chosen.length > 0 && <ActionForm action={dropDodgeSkill}><Table label="Skills for Dodge" head={["Skill", "Without it", ""]}>{chosen.map(({ id, name, falls }) => <tr key={id}><td>{name}</td><td>{falls ?? "This Skill has more than one parent, or none that lead to an Attribute. Fix it in The Heavens → Skills."}</td><td data-align="right"><Submit small name="id" value={String(id)} confirm={`${name} will no longer count for Dodge.`}>Remove</Submit></td></tr>)}</Table></ActionForm>}
    <ActionForm action={chooseDodgeSkill} className={styles.row} reset>
      <label className={styles.field}>Skill<input name="skill" list="dodge-skills" className="st-control" defaultValue={likely} autoComplete="off" required /></label>
      <datalist id="dodge-skills">{offered.map(({ id, label }) => <option key={id} value={label} />)}</datalist>
      <Submit tone={chosen.length ? undefined : "primary"}>Use for Dodge</Submit>
    </ActionForm>
  </div></Panel>;
}
