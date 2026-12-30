import { z } from "zod";
import { worldRequest } from "@/features/worlds/http";
import { ordinaryKnowledge } from "@/features/worlds/knowledge-preview";
import { campaignLists, changeWorldLibrary, libraryChoices, readWorldLibrary } from "@/platform/worlds/library-service";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ worldId: string }> };
export async function GET(request: Request, context: Context) {
  return worldRequest(request, false, async userId => {
    const { worldId } = await context.params, query = new URL(request.url).searchParams;
    if (query.has("choices")) return libraryChoices(userId, worldId);
    if (query.has("campaign")) return campaignLists(userId, z.coerce.number().int().positive().parse(query.get("campaign")));
    return readWorldLibrary(userId, worldId, query.get("timeline"), query.get("review") === "1", ordinaryKnowledge(query));
  });
}
export async function POST(request: Request, context: Context) {
  return worldRequest(request, true, async userId => changeWorldLibrary(userId, (await context.params).worldId, await request.json()));
}
