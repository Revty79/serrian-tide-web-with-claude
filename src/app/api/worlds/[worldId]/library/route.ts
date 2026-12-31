import { z } from "zod";
import { worldRequest } from "@/features/worlds/http";
import { ordinaryKnowledge } from "@/features/worlds/knowledge-preview";
import { campaignLists, changeWorldLibrary, entryRecords, libraryChoices, readWorldLibrary } from "@/platform/worlds/library-service";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ worldId: string }> };
export async function GET(request: Request, context: Context) {
  return worldRequest(request, false, async userId => {
    const { worldId } = await context.params, query = new URL(request.url).searchParams;
    if (query.has("choices")) return libraryChoices(userId, worldId);
    if (query.has("campaign")) return campaignLists(userId, z.coerce.number().int().positive().parse(query.get("campaign")));
    const review = query.get("review") === "1";
    if (query.has("entry")) return entryRecords(userId, worldId, z.uuid().parse(query.get("entry")), review);
    return readWorldLibrary(userId, worldId, query.get("timeline"), review, ordinaryKnowledge(query));
  });
}
export async function POST(request: Request, context: Context) {
  return worldRequest(request, true, async userId => changeWorldLibrary(userId, (await context.params).worldId, await request.json()));
}
