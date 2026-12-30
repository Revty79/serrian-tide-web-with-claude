import Link from "next/link";
import type { ReactNode } from "react";
import { Entrance } from "@/features/navigation/directory/entrance";
import type { GuideStep } from "@/features/navigation/directory/guided-tour";
import styles from "./platform.module.css";

export { styles };
export type Tone = "good" | "warn" | "bad" | "violet" | "gold" | "plain";
type Tab = { label: string; href: string; count?: number };

export function Page({ title, eyebrow, intro, scene, steps, tabs, current, narrow, children }: {
  title: string; eyebrow: string; intro?: ReactNode; scene: string; steps?: GuideStep[]; tabs?: Tab[]; current?: string; narrow?: boolean; children: ReactNode;
}) {
  return <main className={`${styles.page} ${narrow ? styles.narrow : ""}`}>
    <Entrance title={title} eyebrow={eyebrow} scene={scene} steps={steps ?? []}>{intro && <p>{intro}</p>}</Entrance>
    {tabs && <nav className={styles.tabs} aria-label={title + " sections"}>
      {tabs.map(tab => <Link key={tab.href} href={tab.href} className={styles.tab} aria-current={tab.href === current ? "page" : undefined}>
        {tab.label}{tab.count ? <span className={styles.count}>{tab.count}</span> : null}
      </Link>)}
    </nav>}
    <div className={styles.stack}>{children}</div>
  </main>;
}

export function Panel({ title, note, actions, children, id }: { title?: ReactNode; note?: ReactNode; actions?: ReactNode; children?: ReactNode; id?: string }) {
  return <section className={styles.panel} id={id}>
    {title && <div className={styles.panelHead}><h2>{title}</h2>{actions && <div className={styles.row}>{actions}</div>}{note && <p>{note}</p>}</div>}
    {children}
  </section>;
}
/** Decoration beside a name, which says who it is. */
export const Portrait = ({ id, name, version, large }: { id: string; name: string; version: number | null; large?: boolean }) => <span aria-hidden="true" className={styles.portrait} data-large={large} style={version ? { backgroundImage: `url("/api/members/${encodeURIComponent(id)}/portrait?v=${version}")` } : undefined}>{version ? null : [...name.trim()][0]?.toUpperCase()}</span>;
export const Badge = ({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) => <span className={styles.badge} data-tone={tone}>{children}</span>;
export const Notice = ({ tone, children }: { tone?: Tone; children: ReactNode }) => <div className={styles.notice} data-tone={tone}><div>{children}</div></div>;
export const Empty = ({ children }: { children: ReactNode }) => <p className={styles.empty}>{children}</p>;

export function Facts({ items, figures }: { items: [string, ReactNode][]; figures?: boolean }) {
  return <dl className={`${styles.facts} ${figures ? styles.figures : ""}`}>{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
export function Table({ label, head, children }: { label: string; head: (string | { label: string; right: true })[]; children: ReactNode }) {
  return <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}><table className={styles.table}>
    <thead><tr>{head.map(cell => typeof cell === "string" ? <th key={cell} scope="col">{cell}</th> : <th key={cell.label} scope="col" data-align="right">{cell.label}</th>)}</tr></thead>
    <tbody>{children}</tbody>
  </table></div>;
}
export function Meter({ label, used, limit, show }: { label: string; used: number; limit: number | null; show: (value: number) => string }) {
  const share = limit === null ? 0 : limit === 0 ? (used ? 100 : 0) : Math.min(100, used / limit * 100);
  return <div className={styles.stack} style={{ gap: ".35rem" }}>
    <div className={`${styles.row} ${styles.between}`}><span className={styles.strong}>{label}</span><span className={styles.quiet}>{show(used)} of {limit === null ? "unlimited" : show(limit)}</span></div>
    <div className={styles.meter} data-over={limit !== null && used > limit} role="img" aria-label={`${label}: ${show(used)} of ${limit === null ? "unlimited" : show(limit)}`}><span style={{ width: share + "%" }} /></div>
  </div>;
}
export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return <nav className={styles.pager} aria-label="Pages">
    {page > 1 ? <Link className={`${styles.button} ${styles.small}`} href={href(page - 1)}>Previous</Link> : <span />}
    <span>Page {page} of {pages}</span>
    {page < pages ? <Link className={`${styles.button} ${styles.small}`} href={href(page + 1)}>Next</Link> : <span />}
  </nav>;
}
export const day = (value: Date | string | null) => value ? new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—";
export const moment = (value: Date | string | null) => value ? new Date(value).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
export function bytes(value: number) {
  const units = ["bytes", "KB", "MB", "GB", "TB"]; let index = 0;
  while (value >= 1000 && index < units.length - 1) { value /= 1000; index++; }
  return `${index && value < 10 ? value.toFixed(1).replace(/\.0$/, "") : Math.round(value)} ${units[index]}`;
}
