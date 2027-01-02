"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { MOTION_CHANGED, scenesAreStill } from "@/platform/ui/motion";
import { createPlayback } from "./playback";

const motionQuery = "(prefers-reduced-motion: reduce)";
function watchMotion(update: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", update);
  window.addEventListener(MOTION_CHANGED, update);
  return () => { query.removeEventListener("change", update); window.removeEventListener(MOTION_CHANGED, update); };
}

// One pause button stops every picture on the page, whichever card it belongs to.
let stopped = false;
const watching = new Set<() => void>();
function watchPause(update: () => void) { watching.add(update); return () => { watching.delete(update); }; }
function setPaused(value: boolean) { stopped = value; watching.forEach(update => update()); }

export function useScenes<Holder extends HTMLElement = HTMLDivElement>(scenes: unknown) {
  const paused = useSyncExternalStore(watchPause, () => stopped, () => false);
  const reduced = useSyncExternalStore(watchMotion, () => window.matchMedia(motionQuery).matches || scenesAreStill(), () => true);
  const grid = useRef<Holder>(null);
  const playback = useRef<ReturnType<typeof createPlayback> | null>(null);
  useLayoutEffect(() => {
    const player = createPlayback(grid.current!);
    playback.current = player;
    return () => player.dispose();
  }, [scenes]);
  useLayoutEffect(() => {
    playback.current?.update(paused, reduced);
  }, [scenes, paused, reduced]);

  const animationLabel = reduced ? "Reduced motion" : paused ? "Resume animations" : "Pause animations";
  return { grid, paused, setPaused, reduced, animationLabel };
}
