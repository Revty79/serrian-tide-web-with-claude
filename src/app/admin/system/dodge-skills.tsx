import type { dodgeSkills } from "@/platform/system/dodge-skills";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Panel, styles, Table } from "@/platform/ui/parts";
import { dropDodgeSkill } from "./actions";
import { FindDodgeSkill } from "./find-dodge-skill";

export function DodgeSkills({ skills: { counting, skills } }: { skills: Awaited<ReturnType<typeof dodgeSkills>> }) {
  return <Panel id="dodge" title="Dodge" note="Each Skill here counts together with every Skill under it. A Character rolls the one furthest down that they have. Without any, they roll DEX. Whoever makes a Skill can also turn on “Can be used to Dodge” in The Heavens → Skills."><div className={styles.stack}>
    {counting.length > 0 && <ActionForm action={dropDodgeSkill}><Table label="Skills for Dodge" head={["Skill", ""]}>{counting.map(({ id, name, below, without, always }) => <tr key={id}>
      <td>{name}<br /><small className={styles.quiet}>{below.length > 0 && <>Also counts: {below.join(", ")}<br /></>}Without {below.length ? "any of these" : "it"}: {without}</small></td>
      <td data-align="right">{always ? "Always counts" : <Submit small name="id" value={String(id)} confirm={`${name} will no longer count for Dodge.`}>Remove</Submit>}</td>
    </tr>)}</Table></ActionForm>}
    <FindDodgeSkill skills={skills} />
  </div></Panel>;
}
