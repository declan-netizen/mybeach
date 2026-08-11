import { NextResponse } from "next/server";
import { resolveAirbnbRow } from "@/lib/upload/airbnb";
import type { AirbnbRow } from "@/lib/parsers/airbnb";

export async function POST(request: Request) {
  const body = (await request.json()) as { listingId: number; month: string; row: AirbnbRow };
  if (!body.listingId || !body.month || !body.row) {
    return NextResponse.json({ error: "listingId, month, and row are required." }, { status: 400 });
  }
  await resolveAirbnbRow(body.listingId, body.month, body.row);
  return NextResponse.json({ ok: true });
}
