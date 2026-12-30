import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { currentMember } from "@/platform/authority/access";
import { fileFor, storedFile } from "@/platform/store/catalog";

/** Ownership is checked on every download, so an address on its own opens nothing. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const file = /^[0-9a-f-]{36}$/.test(fileId) ? await fileFor(await currentMember(), fileId) : null;
  if (!file) return NextResponse.json({ message: "This file isn’t available to your account." }, { status: 404 });
  const location = storedFile(file.sha256), info = await stat(location).catch(() => null);
  if (!info || info.size !== file.bytes) return NextResponse.json({ message: "This file is missing from storage. Contact support." }, { status: 503 });
  const inline = file.mediaType === "image/webp" && file.cover;
  return new NextResponse(Readable.toWeb(createReadStream(location)) as ReadableStream, { headers: {
    "Content-Type": inline ? "image/webp" : "application/octet-stream", "Content-Length": String(file.bytes), "X-Content-Type-Options": "nosniff",
    "Content-Disposition": inline ? "inline" : `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    "Cache-Control": file.cover ? "public, max-age=3600" : "private, no-store", "Content-Security-Policy": "default-src 'none'; sandbox",
  } });
}
