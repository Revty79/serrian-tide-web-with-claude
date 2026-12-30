import { NextResponse } from "next/server";
import { currentMember } from "@/platform/authority/access";
import { readPortrait } from "@/platform/community/profile";

export async function GET(_: Request, { params }: { params: Promise<{ userId: string }> }) {
  const member = await currentMember(), image = member && await readPortrait(member.id, (await params).userId);
  if (!image) return new NextResponse(null, { status: member ? 404 : 401 });
  // The address changes with the picture, so a browser may keep it.
  return new NextResponse(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
