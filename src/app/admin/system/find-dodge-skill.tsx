"use client";

import { useState } from "react";
import type { dodgeSkills } from "@/platform/system/dodge-skills";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { styles, Table } from "@/platform/ui/parts";
import { chooseDodgeSkill } from "./actions";

const SHOWN = 15;

/** Look a Skill up by its name, or by the Skill it is under, and use it for Dodge. */
export function FindDodgeSkill({ skills }: { skills: Awaited<ReturnType<typeof dodgeSkills>>["skills"] }) {
  const [search, setSearch] = useState(""), wanted = search.trim().toLowerCase();
  const found = wanted ? skills.filter(({ name, under }) => `${name}\n${under}`.toLowerCase().includes(wanted)).sort((a, b) => Number(b.name.toLowerCase().includes(wanted)) - Number(a.name.toLowerCase().includes(wanted))) : [];
  return <ActionForm action={chooseDodgeSkill}>
    <label className={styles.field}>Look up a Skill to use for Dodge<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Part of its name, or of the Skill it is under" /></label>
    {found.length > 0 && <Table label="Skills found" head={["Skill", ""]}>{found.slice(0, SHOWN).map(({ id, name, tier, under, from, counts }) => <tr key={id}>
      <td>{name}<br /><small className={styles.quiet}>{[tier ? `Tier ${tier}` : "No tier", under && `under ${under}`, from].filter(Boolean).join(" · ")}</small></td>
      <td data-align="right">{counts ? "Counts already" : <Submit small name="skill" value={String(id)}>Use for Dodge</Submit>}</td>
    </tr>)}</Table>}
    {wanted && <p className={styles.quiet} role="status">{!found.length ? `No standard Skill matches “${search.trim()}”.` : found.length > SHOWN ? `${found.length} Skills match. Here are the first ${SHOWN}: type more of the name.` : ""}</p>}
  </ActionForm>;
}
