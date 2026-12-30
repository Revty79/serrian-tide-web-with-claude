"use client";

import { useLayoutEffect } from "react";

export type MotionChoice = "device" | "still" | "less";
export const MOTION_CHANGED = "serrian-motion";
export const scenesAreStill = () => ["still", "less"].includes(document.documentElement.dataset.motion ?? "");

/**
 * Applies a member's choice about moving pictures. Every page reads it from a cookie, so nothing waits for the
 * database. The dashboard and Account Settings pass the saved choice, which brings it to a new device.
 */
export function Motion({ choice }: { choice?: MotionChoice }) {
  useLayoutEffect(() => {
    if (choice) document.cookie = `serrian-motion=${choice}; path=/; max-age=31536000; samesite=lax`;
    const kept = choice ?? /(?:^|; )serrian-motion=(device|still|less)/.exec(document.cookie)?.[1] ?? "device";
    if (document.documentElement.dataset.motion === kept) return;
    document.documentElement.dataset.motion = kept;
    window.dispatchEvent(new Event(MOTION_CHANGED));
  }, [choice]);
  return null;
}
