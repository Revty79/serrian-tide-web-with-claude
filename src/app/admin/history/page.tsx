import type { Metadata } from "next";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { HISTORY_AREAS, readHistory } from "@/platform/authority/history";
import { Badge, Empty, moment, Page, Panel, styles, Table } from "@/platform/ui/parts";

export const metadata: Metadata = { title: "Activity History | Serrian Tide" };
const words = (action: string) => { const text = action.split(".")[1]?.replaceAll("-", " ") ?? action; return text[0].toUpperCase() + text.slice(1); };
const brief = (value: unknown): string => {
  if (!value || typeof value !== "object") return "";
  return Object.entries(value).filter(([key, entry]) => !/id$|at$/i.test(key) && (typeof entry !== "object" || entry === null)).slice(0, 4).map(([key, entry]) => `${key}: ${entry === null ? "not set" : String(entry)}`).join(", ").slice(0, 220);
};

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ area?: string; search?: string; before?: string }> }) {
  await pageMember("history.read");
  const query = await searchParams, { rows, next } = await readHistory({ area: query.area, search: query.search, before: Number(query.before) || undefined });
  const older = new URLSearchParams(Object.entries({ area: query.area, search: query.search, before: next ? String(next) : undefined }).filter((entry): entry is [string, string] => !!entry[1]));
  return <Page title="Activity History" eyebrow="Records" scene="office-activity" intro="A lasting record of important changes. Entries can’t be edited or removed here.">
    <Panel>
      <form className={styles.toolbar}>
        <label className={styles.field}>Search<input type="search" name="search" defaultValue={query.search} placeholder="Person, subject or reason" /></label>
        <label className={styles.field}>Area<select name="area" defaultValue={query.area ?? ""}><option value="">Everything</option>{Object.entries(HISTORY_AREAS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <button type="submit" className={styles.button}>Search</button>
      </form>
      {rows.length ? <Table label="Activity" head={["When", "What", "By", "About", "Details"]}>
        {rows.map(row => <tr key={row.id}>
          <td style={{ whiteSpace: "nowrap" }}>{moment(row.occurredAt)}</td>
          <td><Badge tone="violet">{HISTORY_AREAS[row.action.split(".")[0] as keyof typeof HISTORY_AREAS] ?? "Other"}</Badge> {words(row.action)}</td>
          <td>{row.actor ?? "The site"}</td><td>{[row.target, row.subject].filter(Boolean).filter((v, i, all) => all.indexOf(v) === i).join(", ")}</td>
          <td>{row.reason}{(row.previous || row.resulting) ? <small>{[brief(row.previous), brief(row.resulting)].filter(Boolean).join(" → ")}</small> : null}</td>
        </tr>)}
      </Table> : <Empty>Nothing recorded yet.</Empty>}
      {next && <div className={styles.pager}><span /><Link className={`${styles.button} ${styles.small}`} href={"/admin/history?" + older}>Older</Link></div>}
    </Panel>
  </Page>;
}
