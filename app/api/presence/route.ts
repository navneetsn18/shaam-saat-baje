import { NextResponse } from "next/server";
import { heartbeat, leave } from "@/lib/stats";

/*
 * The heartbeat every open tab sends. It answers with the number of tabs open
 * right now, and on the way through it feeds the statistics the analytics page
 * reads. Nothing identifying is stored: two random ids the browser generates
 * for itself, and timestamps.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tab = params.get("id");
  const visitor = params.get("v");

  if (!tab) {
    return NextResponse.json({ count: 0 }, { headers: { "cache-control": "no-store" } });
  }

  // A closing tab beacons `leave` so the count drops at once rather than
  // waiting out the timeout, which is what made one open tab read as two.
  const count = params.get("leave") ? leave(tab) : heartbeat(tab, visitor);

  return NextResponse.json({ count }, { headers: { "cache-control": "no-store" } });
}
