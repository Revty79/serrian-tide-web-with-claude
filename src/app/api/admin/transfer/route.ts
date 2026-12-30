import { NextResponse, type NextRequest } from "next/server";
import { currentMember, Refused } from "@/platform/authority/access";
import { currentTransfer, receiveBackup, transferForToken, transferRecords } from "@/platform/transfer/service";

export const dynamic = "force-dynamic";

/** Progress. A full copy signs everyone out, so the starter's token also works. */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.has("records")) {
    if (!(await currentMember())?.permissions.has("transfer.run")) return NextResponse.json({ message: "Only the Website Owner can see these." }, { status: 403 });
    return NextResponse.json({ areas: await transferRecords() }, { headers: { "Cache-Control": "no-store" } });
  }
  const token = request.headers.get("x-transfer-token") ?? "";
  const byToken = await transferForToken(token);
  const member = await currentMember().catch(() => null);
  const current = byToken ?? (member?.permissions.has("transfer.run") ? await currentTransfer() : null);
  if (!current && !member?.permissions.has("transfer.run")) return NextResponse.json({ message: "Sign in as the Website Owner." }, { status: 401 });
  return NextResponse.json({ signedIn: !!member, current: current && { job: { id: current.job.id, command: current.job.command, source: current.job.source, startedAt: current.job.startedAt }, status: current.status } }, { headers: { "Cache-Control": "no-store" } });
}

/** Receive a backup file. The body is the file itself, so large files are never held in memory. */
export async function PUT(request: NextRequest) {
  const member = await currentMember();
  if (!member?.permissions.has("transfer.run")) return NextResponse.json({ message: "Only the Website Owner can add a backup." }, { status: 403 });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ message: "Open the Migration Center and try again." }, { status: 403 });
  if (!request.body) return NextResponse.json({ message: "Choose a backup file." }, { status: 400 });
  try {
    return NextResponse.json(await receiveBackup(decodeURIComponent(request.headers.get("x-file-name") ?? ""), request.body));
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    return NextResponse.json({ message: error instanceof Refused ? error.message : "The upload didn’t finish. Try again." }, { status: 400 });
  }
}
