"use client";

import { Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useScenes } from "@/features/navigation/directory/use-scenes";
import styles from "./commons-center.module.css";

export type CommonsSide = "rooms" | "chat" | "people";
/** The same width as in the stylesheet: from here on the three panels stand side by side. */
export const isWide = () => window.matchMedia("(min-width: 68rem)").matches;

/** The slim heading of The Commons, with the three buttons that bring each panel forward. */
export function CommonsBar({ name, live, unread, notices, board, panel, sides, onPanel, children }: {
  name: string; live: ReactNode; unread: number; notices: number; board: boolean; panel: CommonsSide; sides: { rooms: boolean; people: boolean }; onPanel: (side: CommonsSide) => void; children?: ReactNode;
}) {
  const button = (side: CommonsSide, label: string, count = 0) => <button type="button" id={`${side}-toggle`} data-current={panel === side} data-open={side === "chat" || sides[side]} onClick={() => onPanel(side)}>{label}{count > 0 && <> · {count > 99 ? "99+" : count}</>}</button>;
  return <header className={styles.bar}>
    <div><h1 id="commons-title">The Commons</h1><p>@{name}{live && <> · {live}</>}</p></div>
    <div className={styles.switch} role="group" aria-label="Panels">{button("rooms", "Rooms", unread)}{button("chat", board ? "Board" : "Chat")}{button("people", "People", notices)}</div>
    {children}
  </header>;
}

export function Campfire() {
  const { grid, paused, setPaused, reduced, animationLabel } = useScenes("commons");
  return <div ref={grid} className={styles.scene}><article aria-label="Travelers around a campfire">
    <canvas width="176" height="96" data-scene="commons" aria-hidden="true" />
    {!reduced && <button type="button" title={animationLabel} aria-label={animationLabel} onClick={() => setPaused(!paused)}>{paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button>}
  </article></div>;
}
