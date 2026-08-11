import { NextResponse } from "next/server";
import { runSync } from "@/lib/boom/sync";

export async function POST() {
  const result = await runSync("manual");
  return NextResponse.json(result);
}
