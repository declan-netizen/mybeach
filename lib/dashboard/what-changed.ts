import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { boomReservations, listings, snapshots } from "@/lib/db/schema";

export type WhatChangedRow = {
  listingId: number;
  name: string;
  month: string;
  revenueNow: number;
  revenueDelta: number;
  occNow: number | null;
  occDeltaPts: number | null;
  adrNow: number | null;
  adrDelta: number | null;
  comparedAgo: string; // human label, e.g. "7 days" or "since first sync"
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Compares the latest snapshot per listing/month against the snapshot closest to
// 7 days before it (BUILD_SPEC.md "Week-over-week change view"). Falls back to the
// earliest available snapshot when history is younger than 7 days.
export async function getWhatChanged(months: string[]): Promise<WhatChangedRow[]> {
  if (months.length === 0) return [];

  const rows = await db
    .select({
      listingId: snapshots.listingId,
      name: listings.name,
      month: snapshots.month,
      snapshotAt: snapshots.snapshotAt,
      revenue: snapshots.revenue,
      occupancy: snapshots.occupancy,
      adr: snapshots.adr,
    })
    .from(snapshots)
    .innerJoin(listings, eq(listings.id, snapshots.listingId))
    .where(inArray(snapshots.month, months))
    .orderBy(snapshots.listingId, snapshots.month, snapshots.snapshotAt);

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = `${r.listingId}:${r.month}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const result: WhatChangedRow[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue; // no history to compare against yet
    const latest = group[group.length - 1];
    const targetTime = latest.snapshotAt.getTime() - SEVEN_DAYS_MS;
    const earlier = group.slice(0, -1);
    const prev = earlier.reduce((best, r) =>
      Math.abs(r.snapshotAt.getTime() - targetTime) < Math.abs(best.snapshotAt.getTime() - targetTime) ? r : best
    );

    const revenueNow = Number(latest.revenue);
    const revenuePrev = Number(prev.revenue);
    const occNow = latest.occupancy == null ? null : Number(latest.occupancy);
    const occPrev = prev.occupancy == null ? null : Number(prev.occupancy);
    const adrNow = latest.adr == null ? null : Number(latest.adr);
    const adrPrev = prev.adr == null ? null : Number(prev.adr);

    const daysAgo = Math.round((latest.snapshotAt.getTime() - prev.snapshotAt.getTime()) / (24 * 60 * 60 * 1000));

    result.push({
      listingId: latest.listingId,
      name: latest.name,
      month: latest.month,
      revenueNow,
      revenueDelta: revenueNow - revenuePrev,
      occNow,
      occDeltaPts: occNow != null && occPrev != null ? occNow - occPrev : null,
      adrNow,
      adrDelta: adrNow != null && adrPrev != null ? adrNow - adrPrev : null,
      comparedAgo: daysAgo <= 0 ? "since first sync" : `${daysAgo}d ago`,
    });
  }

  return result.sort((a, b) => Math.abs(b.revenueDelta) - Math.abs(a.revenueDelta));
}

export type RecentCancellation = {
  listingName: string;
  stayStart: string;
  stayEnd: string;
  netIncome: number;
  canceledAt: string;
  cancellationNote: string | null;
};

export async function getRecentCancellations(): Promise<RecentCancellation[]> {
  const since = new Date(Date.now() - SEVEN_DAYS_MS);
  const rows = await db
    .select({
      listingName: listings.name,
      stayStart: boomReservations.stayStart,
      stayEnd: boomReservations.stayEnd,
      netIncome: boomReservations.netIncome,
      canceledAt: boomReservations.canceledAt,
      cancellationNote: boomReservations.cancellationNote,
    })
    .from(boomReservations)
    .innerJoin(listings, eq(listings.id, boomReservations.listingId))
    .where(and(eq(boomReservations.status, "canceled"), gte(boomReservations.canceledAt, since)))
    .orderBy(desc(boomReservations.canceledAt));

  return rows.map((r) => ({
    listingName: r.listingName,
    stayStart: r.stayStart,
    stayEnd: r.stayEnd,
    netIncome: Number(r.netIncome),
    canceledAt: r.canceledAt!.toISOString(),
    cancellationNote: r.cancellationNote,
  }));
}
