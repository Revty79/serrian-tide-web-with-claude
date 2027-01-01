import { spriteDye } from "@/features/appearances/sprite-dyes";
import { sitePicture } from "@/features/appearances/sprite-render";
import { WorldError } from "@/features/worlds/world-errors";
import { requireSession } from "@/lib/server-access";

export const dynamic = "force-dynamic";

/** One of the site's own pictures of hair or clothes, in a chosen color. Without a color it is a plain file in public/art. They
 * belong to no one, so a browser may keep them. Only members can ask, because drawing one takes work. */
export async function GET(request: Request) {
  const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!await requireSession().catch(() => null)) return answer(401);
  const query = new URL(request.url).searchParams, dye = spriteDye.safeParse(query.get("dye"));
  if (!dye.success) return answer(400);
  try {
    const image = await sitePicture(`/art/${query.get("art")}`, dye.data);
    return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=604800", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    if (error instanceof WorldError) return answer(error.status);
    throw error;
  }
}
