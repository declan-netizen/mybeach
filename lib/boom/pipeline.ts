import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { boomCalendarDays, boomReservations, snapshots } from "@/lib/db/schema";
import { resolveListingIdByBoom } from "@/lib/db/listings";
import { MockBoomAdapter } from "./mock-adapter";
import type { BoomAdapter } from "./adapter";

function getAdapter(): BoomAdapter {
  // Step 3 (BUILD_SPEC.md build order) swaps this for the real Boom Provider API
  // client once rotated credentials are available — same BoomAdapter interface.
  return new MockBoomAdapter();
}

function monthOf(dateStr: string) {
  return dateStr.slice(0, 7);
}

export async function syncFromBoom() {
  const adapter = getAdapter();

  const boomListings = await adapter.listListings();
  const listingIdByBoomId = new Map<string, number>();
  for (const l of boomListings) {
    listingIdByBoomId.set(l.boomListingId, await resolveListingIdByBoom(l.boomListingId, l.name));
  }

  const reservations = await adapter.listReservations();
  for (const r of reservations) {
    const listingId = listingIdByBoomId.get(r.boomListingId);
    if (!listingId) continue;
    const values = {
      boomReservationId: r.boomReservationId,
      listingId,
      createdAt: new Date(r.createdAt),
      confirmedAt: r.confirmedAt ? new Date(r.confirmedAt) : null,
      integrationCreatedAt: r.integrationCreatedAt ? new Date(r.integrationCreatedAt) : null,
      stayStart: r.stayStart,
      stayEnd: r.stayEnd,
      netIncome: r.netIncome.toString(),
      hostPayout: r.hostPayout?.toString() ?? null,
      fareAccommodation: r.fareAccommodation?.toString() ?? null,
      hostChannelFee: r.hostChannelFee?.toString() ?? null,
      managementCommission: r.managementCommission?.toString() ?? null,
      companyFees: r.companyFees?.toString() ?? null,
      ownerFees: r.ownerFees?.toString() ?? null,
      status: r.status,
      canceledAt: r.canceledAt ? new Date(r.canceledAt) : null,
      canceledBy: r.canceledBy,
      cancellationNote: r.cancellationNote,
    };
    await db
      .insert(boomReservations)
      .values(values)
      .onConflictDoUpdate({ target: boomReservations.boomReservationId, set: values });
  }

  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 4, 0);
  const calendarDays = await adapter.listCalendarDays({ from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) });
  for (const d of calendarDays) {
    const listingId = listingIdByBoomId.get(d.boomListingId);
    if (!listingId) continue;
    await db
      .insert(boomCalendarDays)
      .values({ listingId, date: d.date, status: d.status })
      .onConflictDoUpdate({
        target: [boomCalendarDays.listingId, boomCalendarDays.date],
        set: { status: d.status },
      });
  }

  await writeSnapshots(listingIdByBoomId);
}

// Per-listing-per-month aggregates (Revenue TY, Occupancy, ADR, Bookable Nights)
// computed from reservations + calendar per BUILD_SPEC.md's formulas, then stored
// as a new snapshot row so "What changed" has history to diff against.
async function writeSnapshots(listingIdByBoomId: Map<string, number>) {
  const listingIds = [...listingIdByBoomId.values()];

  for (const listingId of listingIds) {
    const confirmedByMonth = await db
      .select({
        month: sql<string>`to_char(${boomReservations.stayStart}, 'YYYY-MM')`,
        revenue: sql<string>`coalesce(sum(${boomReservations.netIncome}), 0)`,
      })
      .from(boomReservations)
      .where(sql`${boomReservations.listingId} = ${listingId} and ${boomReservations.status} = 'confirmed'`)
      .groupBy(sql`to_char(${boomReservations.stayStart}, 'YYYY-MM')`);

    const calendarByMonth = await db
      .select({
        month: sql<string>`to_char(${boomCalendarDays.date}, 'YYYY-MM')`,
        bookableNights: sql<string>`count(*) filter (where ${boomCalendarDays.status} != 'manual_block')`,
        reservedNights: sql<string>`count(*) filter (where ${boomCalendarDays.status} = 'reserved')`,
      })
      .from(boomCalendarDays)
      .where(eq(boomCalendarDays.listingId, listingId))
      .groupBy(sql`to_char(${boomCalendarDays.date}, 'YYYY-MM')`);

    const calendarMap = new Map(calendarByMonth.map((c) => [c.month, c]));

    for (const rev of confirmedByMonth) {
      const cal = calendarMap.get(rev.month);
      const revenue = Number(rev.revenue);
      const bookableNights = cal ? Number(cal.bookableNights) : 0;
      const reservedNights = cal ? Number(cal.reservedNights) : 0;
      const occupancy = bookableNights > 0 ? reservedNights / bookableNights : null;
      const adr = bookableNights > 0 ? revenue / bookableNights : null;

      await db.insert(snapshots).values({
        listingId,
        month: rev.month,
        revenue: revenue.toString(),
        occupancy: occupancy?.toString() ?? null,
        adr: adr?.toString() ?? null,
        bookableNights: bookableNights.toString(),
      });
    }
  }
}
