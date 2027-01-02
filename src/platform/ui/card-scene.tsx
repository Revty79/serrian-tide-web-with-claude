"use client";

import { useScenes } from "@/features/navigation/directory/use-scenes";
import styles from "./card-scene.module.css";

/** The moving picture of a card. Put it anywhere inside one: it loops quietly and plays its story when somebody
 *  points at the card. `small` is for the heading of a card that holds a list or a record. */
export function CardScene({ scene, small, className = "" }: { scene: string; small?: boolean; className?: string }) {
  const { grid } = useScenes<HTMLSpanElement>(scene);
  return <span ref={grid} className={`${styles.scene} ${small ? styles.small : ""} ${className}`}>
    <canvas key={scene} width="176" height="96" data-scene={scene} aria-hidden="true" />
  </span>;
}
