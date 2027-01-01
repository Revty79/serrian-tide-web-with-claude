import { z } from "zod";
import { creatureIllustrations, itemIllustrations, raceIllustrations } from "@/features/appearances/appearance-service";
import { worldRequest } from "@/features/worlds/http";

const id = z.coerce.number().int().positive().max(2147483647);
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return worldRequest(request,false,async userId=>{
    const query = new URL(request.url).searchParams;
    const kind = query.has("creature") ? "creature" : query.has("race") ? "race" : "item", ids = [...new Set(z.array(id).min(1).max(48).parse(query.getAll(kind)))];
    if (kind === "creature") return creatureIllustrations(userId,ids);
    if (kind === "race") return raceIllustrations(userId,ids);
    const campaign = query.has("campaign") ? id.parse(query.get("campaign")) : undefined;
    return itemIllustrations(userId,ids,campaign);
  });
}
