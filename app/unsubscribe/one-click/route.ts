import { NextResponse, type NextRequest } from "next/server";
import { unsubscribeToken } from "@/lib/unsubscribe";

/**
 * RFC 8058 one-click unsubscribe: mail apps POST here when someone taps their
 * built-in "Unsubscribe" button (List-Unsubscribe-Post header in our emails).
 */
export async function POST(request: NextRequest) {
  const ok = await unsubscribeToken(request.nextUrl.searchParams.get("token") ?? "");
  return new NextResponse(ok ? "Unsubscribed" : "Unknown token", { status: ok ? 200 : 404 });
}
