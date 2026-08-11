import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { listingClassification, listingMapping, listings, pricelabsMonthly, snapshots } from "@/lib/db/schema";
import type { ListingRow } from "./metrics";

const n = (v: string | null) => (v == null ? null : Number(v));

export async function getAvailableMonths(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ month: pricelabsMonthly.month })
    .from(pricelabsMonthly)
    .orderBy(pricelabsMonthly.month);
  return rows.map((r) => r.month);
}

// Default classification rule (BUILD_SPEC.md "Listing classification"): a listing
// defaults to Exclusion "No LY Data" when both STLY and LY revenue are zero/blank,
// otherwise Comparable — unless a manual override exists for that listing+month.
function effectiveClassification(
  manual: { status: "comparable" | "exclusion"; reason: string | null } | undefined,
  revS: number | null,
  revL: number | null
): { status: "comparable" | "exclusion"; reason: string | null } {
  if (manual) return manual;
  if (!revS && !revL) return { status: "exclusion", reason: "No LY Data" };
  return { status: "comparable", reason: null };
}

export async function getMonthListings(month: string): Promise<ListingRow[]> {
  const rows = await db
    .select({
      listingId: listings.id,
      name: listings.name,
      rev: pricelabsMonthly.rentalRevenue,
      revS: pricelabsMonthly.rentalRevenueStly,
      revL: pricelabsMonthly.rentalRevenueLy,
      pot: pricelabsMonthly.potentialRevenue,
      occ: pricelabsMonthly.occupancyPct,
      occS: pricelabsMonthly.occupancyPctStly,
      mpi: pricelabsMonthly.mpi,
      bkT: pricelabsMonthly.bookableNights,
      bkL: pricelabsMonthly.bookableNightsLy,
      rpY: pricelabsMonthly.revparStlyYoy,
      mrpY: pricelabsMonthly.marketRevparStlyYoy,
      rpI: pricelabsMonthly.revparIndex,
      fcst: pricelabsMonthly.revenueForecast,
      classStatus: listingClassification.status,
      classReason: listingClassification.reason,
    })
    .from(pricelabsMonthly)
    .innerJoin(listings, eq(listings.id, pricelabsMonthly.listingId))
    .leftJoin(
      listingClassification,
      and(eq(listingClassification.listingId, listings.id), eq(listingClassification.month, month))
    )
    .where(eq(pricelabsMonthly.month, month));

  return rows.map((r) => {
    const revS = n(r.revS);
    const revL = n(r.revL);
    const manual = r.classStatus ? { status: r.classStatus, reason: r.classReason } : undefined;
    const cls = effectiveClassification(manual, revS, revL);
    return {
      listingId: r.listingId,
      name: r.name,
      excl: cls.status === "exclusion" ? cls.reason ?? "Excluded" : null,
      rev: n(r.rev),
      revS,
      revL,
      pot: n(r.pot),
      occ: n(r.occ),
      occS: n(r.occS),
      mpi: n(r.mpi),
      bkT: n(r.bkT),
      bkL: n(r.bkL),
      rpY: n(r.rpY),
      mrpY: n(r.mrpY),
      rpI: n(r.rpI),
      fcst: n(r.fcst),
    };
  });
}

export async function getAllMonthsListings(months: string[]): Promise<Record<string, ListingRow[]>> {
  const entries = await Promise.all(months.map(async (m) => [m, await getMonthListings(m)] as const));
  return Object.fromEntries(entries);
}

export async function getLatestUpload() {
  const { uploadHistory } = await import("@/lib/db/schema");
  const [row] = await db.select().from(uploadHistory).orderBy(desc(uploadHistory.uploadedAt)).limit(1);
  return row ?? null;
}

export type CrossValidationRow = {
  listingName: string;
  month: string;
  boomRevenue: number;
  pricelabsRevenue: number;
  diffPct: number;
};

// Compares each listing/month's PriceLabs revenue against the latest Boom snapshot
// for that same listing/month, flagging >2% differences (BUILD_SPEC.md
// "Cross-validation view"). Returns nothing until Boom sync has produced snapshots.
export async function getCrossValidation(): Promise<CrossValidationRow[]> {
  const latestSnapshotPerListingMonth = db
    .select({
      listingId: snapshots.listingId,
      month: snapshots.month,
      revenue: snapshots.revenue,
      rn: sql<number>`row_number() over (partition by ${snapshots.listingId}, ${snapshots.month} order by ${snapshots.snapshotAt} desc)`.as("rn"),
    })
    .from(snapshots)
    .as("latest_snapshot");

  const rows = await db
    .select({
      listingName: listings.name,
      month: pricelabsMonthly.month,
      boomRevenue: latestSnapshotPerListingMonth.revenue,
      pricelabsRevenue: pricelabsMonthly.rentalRevenue,
    })
    .from(pricelabsMonthly)
    .innerJoin(listings, eq(listings.id, pricelabsMonthly.listingId))
    .innerJoin(
      latestSnapshotPerListingMonth,
      and(
        eq(latestSnapshotPerListingMonth.listingId, pricelabsMonthly.listingId),
        eq(latestSnapshotPerListingMonth.month, pricelabsMonthly.month),
        eq(latestSnapshotPerListingMonth.rn, 1)
      )
    );

  return rows
    .map((r) => {
      const boom = Number(r.boomRevenue);
      const pricelabs = Number(r.pricelabsRevenue ?? 0);
      const diffPct = pricelabs === 0 ? (boom === 0 ? 0 : 1) : (boom - pricelabs) / pricelabs;
      return { listingName: r.listingName, month: r.month, boomRevenue: boom, pricelabsRevenue: pricelabs, diffPct };
    })
    .filter((r) => Math.abs(r.diffPct) > 0.02)
    .sort((a, b) => Math.abs(b.diffPct) - Math.abs(a.diffPct));
}

export type ClassificationRow = {
  listingId: number;
  name: string;
  status: "comparable" | "exclusion";
  reason: string | null;
  isManual: boolean;
};

export async function getMonthClassifications(month: string): Promise<ClassificationRow[]> {
  const rows = await db
    .select({
      listingId: listings.id,
      name: listings.name,
      revS: pricelabsMonthly.rentalRevenueStly,
      revL: pricelabsMonthly.rentalRevenueLy,
      classStatus: listingClassification.status,
      classReason: listingClassification.reason,
      isManual: listingClassification.isManual,
    })
    .from(listings)
    .leftJoin(
      pricelabsMonthly,
      and(eq(pricelabsMonthly.listingId, listings.id), eq(pricelabsMonthly.month, month))
    )
    .leftJoin(
      listingClassification,
      and(eq(listingClassification.listingId, listings.id), eq(listingClassification.month, month))
    )
    .orderBy(listings.name);

  return rows.map((r) => {
    const manual = r.classStatus ? { status: r.classStatus, reason: r.classReason } : undefined;
    const cls = effectiveClassification(manual, n(r.revS), n(r.revL));
    return { listingId: r.listingId, name: r.name, status: cls.status, reason: cls.reason, isManual: !!r.isManual };
  });
}

export async function getListingMappings() {
  const rows = await db
    .select({
      listingId: listings.id,
      name: listings.name,
      pricelabsName: listingMapping.pricelabsName,
      airbnbName: listingMapping.airbnbName,
    })
    .from(listings)
    .leftJoin(listingMapping, eq(listingMapping.listingId, listings.id))
    .orderBy(listings.name);
  return rows;
}

export async function getAllListings() {
  return db.select({ id: listings.id, name: listings.name }).from(listings).orderBy(listings.name);
}

export async function getUploadHistory() {
  const { uploadHistory } = await import("@/lib/db/schema");
  return db.select().from(uploadHistory).orderBy(desc(uploadHistory.uploadedAt)).limit(30);
}

export async function getLastSync() {
  const { syncLog } = await import("@/lib/db/schema");
  const [row] = await db.select().from(syncLog).orderBy(desc(syncLog.startedAt)).limit(1);
  return row ?? null;
}
