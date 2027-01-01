import { ARMOR_LAYERS } from "@/features/items/armor-layers";
import type { armorLayers } from "@/platform/system/armor-layers";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Panel, styles, Table } from "@/platform/ui/parts";
import { saveArmorLayers } from "./actions";

/** One list for all armor of the site. A single piece can also be set on the Item itself. */
export function ArmorLayers({ armor }: { armor: Awaited<ReturnType<typeof armorLayers>> }) {
  const open = armor.filter(({ layer }) => !layer).length;
  if (!armor.length) return null;
  return <Panel id="armor-layers" title="Armor layers" note="Armor with a layer can be layered: pieces on different layers add up where they cover the same part. Padding 2 under plate 6 gives 8. Two pieces on the same layer can’t be worn over the same part." actions={<Badge tone={open ? "warn" : "good"}>{open ? `${open} without a layer` : "All set"}</Badge>}>
    <ActionForm action={saveArmorLayers}>
      <details className={styles.details} open={open === armor.length}><summary>Every piece of armor</summary>
        <Table label="Armor layers" head={["Armor", "Covers", { label: "Soak", right: true }, "Can be layered"]}>{armor.map(({ id, name, covers, soak, layer, suggested }) => <tr key={id}>
          <td>{name}</td><td>{covers || "—"}</td><td data-align="right">{soak ?? "—"}</td>
          <td><select key={layer} name={`layer-${id}`} defaultValue={layer || suggested} className="st-control" aria-label={`Layer of ${name}`}>
            <option value="">Not set</option>{[...new Set([...ARMOR_LAYERS, ...layer ? [layer] : []])].map(value => <option key={value} value={value}>{`Yes, as ${value.toLowerCase()}`}</option>)}</select>
            {suggested && <small className={styles.quiet}> Suggested</small>}</td></tr>)}</Table>
      </details>
      <p className={styles.quiet}>For a piece that isn’t set, the G.O.D. decides at the table whether it adds up. Suggestions count only after you save.</p>
      <div className={styles.row}><Submit tone="primary">Save layers</Submit></div>
    </ActionForm>
  </Panel>;
}
