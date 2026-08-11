import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricelabsMonthly, uploadHistory } from "@/lib/db/schema";
import { resolveListingId } from "@/lib/db/listings";
import { parsePricelabsFile, type PricelabsRow } from "@/lib/parsers/pricelabs";

export type PricelabsUploadSummary = {
  months: string[];
  listingsCount: number;
  totalRevenueByMonth: Record<string, number>;
  rowsImported: number;
  errors: string[];
};

async function upsertRow(listingId: number, row: PricelabsRow) {
  const values = {
    listingId,
    month: row.month,
    rentalRevenue: row.rentalRevenue?.toString() ?? null,
    rentalRevenueStly: row.rentalRevenueStly?.toString() ?? null,
    rentalRevenueLy: row.rentalRevenueLy?.toString() ?? null,
    potentialRevenue: row.potentialRevenue?.toString() ?? null,
    occupancyPct: row.occupancyPct?.toString() ?? null,
    occupancyPctStly: row.occupancyPctStly?.toString() ?? null,
    occupancyPctLy: row.occupancyPctLy?.toString() ?? null,
    mpi: row.mpi?.toString() ?? null,
    bookableNights: row.bookableNights?.toString() ?? null,
    bookableNightsLy: row.bookableNightsLy?.toString() ?? null,
    revparStlyYoy: row.revparStlyYoy?.toString() ?? null,
    marketRevparStlyYoy: row.marketRevparStlyYoy?.toString() ?? null,
    revparIndex: row.revparIndex?.toString() ?? null,
    marketRevpar: row.marketRevpar?.toString() ?? null,
    marketRevparStly: row.marketRevparStly?.toString() ?? null,
    occupancyPickup7d: row.occupancyPickup7d?.toString() ?? null,
    marketOccupancyPickup7d: row.marketOccupancyPickup7d?.toString() ?? null,
    revenueForecast: row.revenueForecast?.toString() ?? null,
    forecastAsOnDate: row.forecastAsOnDate,
    uploadedAt: new Date(),
  };

  const existing = await db
    .select({ id: pricelabsMonthly.id })
    .from(pricelabsMonthly)
    .where(and(eq(pricelabsMonthly.listingId, listingId), eq(pricelabsMonthly.month, row.month)))
    .limit(1);

  if (existing[0]) {
    await db.update(pricelabsMonthly).set(values).where(eq(pricelabsMonthly.id, existing[0].id));
  } else {
    await db.insert(pricelabsMonthly).values(values);
  }
}

export async function ingestPricelabsFile(filename: string, buffer: ArrayBuffer): Promise<PricelabsUploadSummary> {
  const { rows, errors } = parsePricelabsFile(buffer);

  const months = new Set<string>();
  const listingNames = new Set<string>();
  const totalRevenueByMonth: Record<string, number> = {};

  for (const row of rows) {
    const listingId = await resolveListingId(row.listingName, "pricelabsName");
    await upsertRow(listingId, row);

    months.add(row.month);
    listingNames.add(row.listingName);
    totalRevenueByMonth[row.month] = (totalRevenueByMonth[row.month] ?? 0) + (row.rentalRevenue ?? 0);
  }

  const monthsDetected = [...months].sort();
  await db.insert(uploadHistory).values({
    filename,
    type: "pricelabs",
    monthsDetected,
    listingsCount: listingNames.size,
    totalRevenueByMonth,
  });

  return {
    months: monthsDetected,
    listingsCount: listingNames.size,
    totalRevenueByMonth,
    rowsImported: rows.length,
    errors,
  };
}
