import { NextResponse } from "next/server";
import { ingestPricelabsFile } from "@/lib/upload/pricelabs";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  try {
    const buffer = await file.arrayBuffer();
    const summary = await ingestPricelabsFile(file.name, buffer);
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
