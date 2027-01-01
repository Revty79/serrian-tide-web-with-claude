import { spriteExample } from "@/features/appearances/site-examples";
import { WorldError } from "@/features/worlds/world-errors";
import { requireSession } from "@/lib/server-access";

export const dynamic = "force-dynamic";

/** An example for people who draw their own artwork. */
export async function GET(request: Request) {
  if (!await requireSession().catch(() => null)) return new Response(null, { status: 401 });
  const name = new URL(request.url).searchParams.get("name") ?? "";
  try {
    return new Response(new Uint8Array(await spriteExample(name)), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename=serrian-example-${name}.zip`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    if (error instanceof WorldError) return new Response(null, { status: error.status });
    throw error;
  }
}
