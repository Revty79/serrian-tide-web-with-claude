import type { SpriteDirection } from "@/features/appearances/sprite-artwork";
import type { MotionSheet } from "./motion-sheet";
import type { Waypoint } from "./motion-path";

export type TableToken = {
  id: number; x: number; y: number;
  name: string; mine: boolean; facing: SpriteDirection;
  denied?: boolean;
  /** Squares it stands on, from x and y to the right and down. One square when left out. */
  footprint?: { width: number; height: number };
  path?: Waypoint[];
  art?: { url: string; key: string; identity: string; bundled: boolean; sheet: MotionSheet };
};

type Standing = Pick<TableToken, "x" | "y" | "footprint">;
/** The square in the middle of everything it stands on. Halves are between two squares. */
export function middle({ x, y, footprint }: Standing) {
  return { x: x + ((footprint?.width ?? 1) - 1) / 2, y: y + ((footprint?.height ?? 1) - 1) / 2 };
}
export const span = ({ footprint }: Pick<Standing, "footprint">) => Math.max(footprint?.width ?? 1, footprint?.height ?? 1);
