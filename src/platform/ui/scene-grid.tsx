"use client";

import type { ReactNode } from "react";
import { useScenes } from "@/features/navigation/directory/use-scenes";

/** Animates every scene inside it, exactly like the dashboard. Still for people who prefer less motion. */
export function SceneGrid({ children, className, scenes }: { children: ReactNode; className?: string; scenes: string }) {
  const { grid } = useScenes(scenes);
  return <div ref={grid} className={className}>{children}</div>;
}
