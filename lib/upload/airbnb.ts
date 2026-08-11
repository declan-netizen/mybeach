import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { airbnbConversion, uploadHistory } from "@/lib/db/schema";
import { findListingId, saveAirbnbMapping } from "@/lib/db/listings";
import { parseAirbnbFile, type AirbnbRow } from "@/lib/parsers/airbnb";

async function upsertConversion(listingId: number, month: string, row: AirbnbRow) {
  const values = {
    listingId,
    month,
    impressionRate: row.impressionRate?.toString() ?? null,
    views: row.views ?? null,
    conversionRate: row.conversionRate?.toString() ?? null,
    uploadedAt: new Date(),
  };
  const existing = await db
    .select({ id: airbnbConversion.id })
    .from(airbnbConversion)
    .where(and(eq(airbnbConversion.listingId, listingId), eq(airbnbConversion.month, month)))
    .limit(1);
  if (existing[0]) {
    await db.update(airbnbConversion).set(values).where(eq(airbnbConversion.id, existing[0].id));
  } else {
    await db.insert(airbnbConversion).values(values);
  }
}

export async function ingestAirbnbFile(filename: string, text: string, month: string) {
  const { rows, errors } = parseAirbnbFile(text);

  const unmatched: AirbnbRow[] = [];
  let matched = 0;

  for (const row of rows) {
    const listingId = await findListingId(row.listingName, "airbnbName");
    if (listingId == null) {
      unmatched.push(row);
      continue;
    }
    await upsertConversion(listingId, month, row);
    matched++;
  }

  if (matched > 0) {
    await db.insert(uploadHistory).values({
      filename,
      type: "airbnb",
      monthsDetected: [month],
      listingsCount: matched,
      totalRevenueByMonth: null,
    });
  }

  return { matched, unmatched, errors };
}

export async function resolveAirbnbRow(listingId: number, month: string, row: AirbnbRow) {
  await saveAirbnbMapping(listingId, row.listingName);
  await upsertConversion(listingId, month, row);
}
