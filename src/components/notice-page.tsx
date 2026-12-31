import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./auth-card.module.css";

/** A whole page that only says what happened and where to go next. */
export function NoticePage({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <main className={styles.main}>
    <section className={styles.card} aria-labelledby="notice-title">
      <header className={styles.heading}><p className="font-evanescent st-brand text-4xl" aria-hidden="true">SERRIAN TIDE</p></header>
      <h1 id="notice-title" className="mt-5 text-2xl font-semibold">{title}</h1>
      <p className={styles.notice}>{children}</p>
      <p className="mt-6 flex flex-wrap justify-center gap-3">{action}<Link className="st-button is-secondary" href="/access">Choose a Path</Link></p>
    </section>
  </main>;
}
