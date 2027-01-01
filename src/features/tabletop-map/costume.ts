import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { castAppearance, liveAppearance } from "@/features/appearances/appearance-service";
import { spriteReferenceKey } from "@/features/appearances/sprite-appearance";
import { bundledSpriteAsset } from "@/features/appearances/bundled-sprite-artwork";
import { drawPoses, keepPublicImage } from "@/features/appearances/sprite-render";
import { WorldError } from "@/features/worlds/world-errors";
import { rows, type Tx } from "@/features/tabletop-session/authority";
import type { Spot } from "./model";
import { storyboard } from "./motion-sheet";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// No source URLs, inventory IDs, alternate forms or private sheets leave the
// server. Only sealed public art can be prefetched in all directions.
export const costume = (tx: Tx, id: number, p: Spot, scope: string) => dress(() => liveAppearance(tx, p.owner, id), id, p.facing, scope);

/** Everyone else in a fight. An NPC looks as the G.O.D. saved it, or else like its Creature or Race. */
export async function castCostumes(tx: Tx, campaign: number, ids: readonly number[], scope: string) {
  const people = ids.length ? await rows<{ id: number; creature: number | null; owner: string }>(tx, sql`
    select n.id, p.creature_id as creature, g.created_by_user_id as owner from campaign_character n join campaign g on g.id=n.campaign_id
      left join campaign_creature_npc_profile p on p.character_id=n.id where n.campaign_id=${campaign} and n.is_npc and n.id in ${ids}
    union select p.character_id, p.creature_id, g.created_by_user_id from campaign_session_encounter_participant p join campaign g on g.id=p.campaign_id
      where p.campaign_id=${campaign} and p.character_id<0 and p.character_id in ${ids}`) : [];
  const poses = new Map<number, Awaited<ReturnType<typeof dress>>>();
  // A pack of wolves is one look, so it is looked up once.
  const kinds = new Map<number, Awaited<ReturnType<typeof castAppearance>>>();
  for (const { id, creature, owner } of people) poses.set(id, await dress(async () => {
    if (id > 0 || !creature) return castAppearance(tx, owner, { id: id > 0 ? id : null, creatureId: creature });
    if (!kinds.has(creature)) kinds.set(creature, await castAppearance(tx, owner, { id: null, creatureId: creature }));
    return kinds.get(creature)!;
  }, id, "south", scope));
  return poses;
}

async function dress(find: () => ReturnType<typeof liveAppearance>, id: number, facing: Spot["facing"], scope: string) {
  try {
    const current = await find();
    if (!current) return null;
    const { revision, layers } = current;
    const bundled = layers.every(layer => !!bundledSpriteAsset(layer.ref));
    const version = hash(layers.map(layer => [spriteReferenceKey(layer.ref), layer.dye]));
    const identity = hash([scope,id,revision,version]);
    const key = bundled ? identity : hash([identity,facing]);
    return { version, identity, key, bundled, ...storyboard(layers, bundled ? undefined : facing) };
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
