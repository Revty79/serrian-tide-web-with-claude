import "server-only";
import { createHash } from "node:crypto";
import { liveAppearance } from "@/features/appearances/appearance-service";
import { spriteReferenceKey } from "@/features/appearances/sprite-appearance";
import { bundledSpriteAsset } from "@/features/appearances/bundled-sprite-artwork";
import { drawPoses, keepPublicImage } from "@/features/appearances/sprite-render";
import { WorldError } from "@/features/worlds/world-errors";
import type { Tx } from "@/features/tabletop-session/authority";
import type { Spot } from "./model";
import { storyboard } from "./motion-sheet";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// No source URLs, inventory IDs, alternate forms or private sheets leave the
// server. Only sealed public art can be prefetched in all directions.
export async function costume(tx: Tx, id: number, p: Spot, scope: string) {
  try {
    const current = await liveAppearance(tx, p.owner, id);
    if (!current) return null;
    const { revision, layers } = current;
    const bundled = layers.every(layer => !!bundledSpriteAsset(layer.ref));
    const version = hash(layers.map(layer => [spriteReferenceKey(layer.ref), layer.dye]));
    const identity = hash([scope,id,revision,version]);
    const key = bundled ? identity : hash([identity,p.facing]);
    return { version, identity, key, bundled, ...storyboard(layers, bundled ? undefined : p.facing) };
  } catch (error) {
    if (error instanceof WorldError && [403,404,409,503].includes(error.status)) return false;
    throw error;
  }
}
type Pose = Exclude<Awaited<ReturnType<typeof costume>>, null | false>;

export function renderPose({ frames, sheet, bundled, version }: Pose) {
  const draw = () => drawPoses(frames, sheet.columns, sheet.pixels);
  // Every hit still goes through both read transactions. A kept picture never
  // confers a grant or identifies an actor.
  return bundled ? keepPublicImage(version, draw) : draw();
}
