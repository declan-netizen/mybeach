import { NextResponse } from "next/server";
import { ingestAirbnbFile } from "@/lib/upload/airbnb";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  const month = formData.get("month");
  if (!(file instanceof File) || typeof month !== "string" || !month) {
    return NextResponse.json({ error: "File and month are required." }, { status: 400 });
  }

  try {
    const text = await file.text();
    const summary = await ingestAirbnbFile(file.name, text, month);
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
