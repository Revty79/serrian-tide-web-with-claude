import { NextResponse, type NextRequest } from "next/server";
import { Refused } from "@/platform/authority/access";
import { receiveNotification } from "@/platform/store/orders";

/**
 * Where the payment company reports what happened. The signature is the only thing that is
 * trusted. An unexpected failure answers 500 so the company sends the message again.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const body = await request.text();
  if (body.length > 200_000) return NextResponse.json({ message: "Too large." }, { status: 413 });
  try {
    return NextResponse.json({ outcomes: await receiveNotification((await params).provider, body, request.headers) });
  } catch (error) {
    if (error instanceof Refused) return NextResponse.json({ message: error.message }, { status: 404 });
    if (error instanceof Error && (error.message.includes("not genuine") || error.name === "ZodError" || error instanceof SyntaxError)) return NextResponse.json({ message: "The notification was refused." }, { status: 400 });
    console.error(error);
    return NextResponse.json({ message: "Try again." }, { status: 500 });
  }
}
