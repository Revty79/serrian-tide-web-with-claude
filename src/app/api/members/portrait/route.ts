import { NextResponse, type NextRequest } from "next/server";
import { currentMember, Refused } from "@/platform/authority/access";
import { PORTRAIT_LIMIT, savePortrait } from "@/platform/community/profile";

export async function PUT(request: NextRequest) {
  const member = await currentMember(), origin = request.headers.get("origin");
  if (!member) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ message: "Open Account Settings and try again." }, { status: 403 });
  try {
    const parts: Uint8Array[] = [];
    let size = 0;
    if (request.body) for (const reader = request.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > PORTRAIT_LIMIT) { await reader.cancel(); throw new Refused("Choose a picture smaller than 8 MB."); }
      parts.push(value);
    }
    await savePortrait(member.id, Buffer.concat(parts));
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    return NextResponse.json({ message: error instanceof Refused ? error.message : "The upload didn’t finish. Try again." }, { status: 400 });
  }
}
