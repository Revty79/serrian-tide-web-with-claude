import { NextResponse, type NextRequest } from "next/server";
import { currentMember, Refused } from "@/platform/authority/access";
import { receiveFile } from "@/platform/store/catalog";

/** The body is the file itself, so large files are never held in memory. */
export async function PUT(request: NextRequest) {
  const member = await currentMember(), query = request.nextUrl.searchParams, product = query.get("product") ?? "";
  if (!member) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ message: "Open your product and try again." }, { status: 403 });
  if (!request.body || !/^[0-9a-f-]{36}$/.test(product)) return NextResponse.json({ message: "Choose a file." }, { status: 400 });
  try {
    return NextResponse.json({ id: await receiveFile(member.id, product, query.get("name") ?? "", query.get("purpose") === "cover" ? "cover" : "content", request.body) });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    return NextResponse.json({ message: error instanceof Refused ? error.message : "The upload didn’t finish. Try again." }, { status: 400 });
  }
}
