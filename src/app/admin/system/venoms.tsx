import type { waitingVenoms } from "@/platform/system/venoms";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Panel, styles, Table } from "@/platform/ui/parts";
import { letVenomsWork } from "./actions";

/** Creatures that were imported with only the word. Gone from the page once it is done. */
export function Venoms({ waiting }: { waiting: Awaited<ReturnType<typeof waitingVenoms>> }) {
  if (!waiting.length) return null;
  return <Panel id="venoms" title="Venom" note="These Creatures came over with only the word “Venom”, so nothing happened after the bite. This gives the venom the numbers you chose." actions={<Badge tone="warn">{`${waiting.length} to set`}</Badge>}><div className={styles.stack}>
    <Table label="Venom" head={["Creature", "Attack", "What it will do"]}>{waiting.map(({ attackId, name, attack, text }) => <tr key={attackId}><td>{name}</td><td>{attack}</td><td>{text}</td></tr>)}</Table>
    <p className={styles.quiet}>Fights that have already begun keep the Creature as it was.</p>
    <ActionForm action={letVenomsWork}><div className={styles.row}><Submit tone="primary" confirm="The site makes a backup first. That can take a minute.">Let the venom work</Submit></div></ActionForm>
  </div></Panel>;
}
