import { z } from "zod";
import { worldRequest } from "@/features/worlds/http";
import { yearSchema } from "@/features/worlds/world-year";
import { worldFill } from "@/platform/worlds/library-service";
import { checkWorldStart } from "@/platform/worlds/start-service";

export const dynamic = "force-dynamic";
/** What a new Campaign starts with when it is set in this World. */
export async function GET(request: Request) {
  return worldRequest(request, false, async userId => {
    const query = new URL(request.url).searchParams, year = query.get("year");
    return worldFill(userId, z.uuid().parse(query.get("world")), z.uuid().parse(query.get("timeline")), year ? yearSchema.parse(Number(year)) : null);
  });
}
/** Checks the World can really be copied. Nothing is kept. */
export async function POST(request: Request) {
  return worldRequest(request, true, async userId => checkWorldStart(userId, await request.json()));
}
