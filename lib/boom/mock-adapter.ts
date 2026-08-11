import type { BoomAdapter, BoomCalendarDay, BoomListing, BoomReservation } from "./adapter";

// Fictional fixture data — exercises the sync → snapshot → "What changed" pipeline
// without needing real Boom credentials (BUILD_SPEC.md build order step 2). Revenue
// figures here are made up and unrelated to MyBeach's actual portfolio.
const MOCK_LISTINGS: BoomListing[] = [
  { boomListingId: "mock-1", name: "[Mock] Seabreeze Cottage" },
  { boomListingId: "mock-2", name: "[Mock] Tideline Loft" },
  { boomListingId: "mock-3", name: "[Mock] Dune House 3B" },
  { boomListingId: "mock-4", name: "[Mock] Harborview Suite" },
  { boomListingId: "mock-5", name: "[Mock] Lighthouse Point" },
  { boomListingId: "mock-6", name: "[Mock] Sandpiper Bungalow" },
];

const BASE_RATE: Record<string, number> = {
  "mock-1": 210,
  "mock-2": 175,
  "mock-3": 260,
  "mock-4": 320,
  "mock-5": 190,
  "mock-6": 145,
};

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function monthRange(monthsBack: number, monthsForward: number) {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + monthsForward + 1, 0);
  return { from, to };
}

export class MockBoomAdapter implements BoomAdapter {
  async listListings(): Promise<BoomListing[]> {
    return MOCK_LISTINGS;
  }

  async listReservations(): Promise<BoomReservation[]> {
    const { from, to } = monthRange(3, 3);
    const reservations: BoomReservation[] = [];

    for (const listing of MOCK_LISTINGS) {
      const rate = BASE_RATE[listing.boomListingId];
      let cursor = new Date(from);
      let seq = 0;
      while (cursor < to) {
        // Randomized gap between stays, then a randomized stay length — simulates
        // varying occupancy across listings and leaves some nights unbooked.
        const gapDays = 1 + Math.floor(Math.random() * 4);
        cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + gapDays);
        if (cursor >= to) break;

        const nights = 2 + Math.floor(Math.random() * 5);
        const stayStart = new Date(cursor);
        const stayEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + nights);
        if (stayEnd > to) break;

        const canceled = Math.random() < 0.08;
        const createdAt = new Date(stayStart.getFullYear(), stayStart.getMonth() - 2, stayStart.getDate());
        const netIncome = Math.round(rate * nights * (0.85 + Math.random() * 0.3));

        reservations.push({
          boomReservationId: `${listing.boomListingId}-${toISODate(stayStart)}-${seq}`,
          boomListingId: listing.boomListingId,
          createdAt: createdAt.toISOString(),
          confirmedAt: createdAt.toISOString(),
          integrationCreatedAt: null,
          stayStart: toISODate(stayStart),
          stayEnd: toISODate(stayEnd),
          netIncome,
          hostPayout: null,
          fareAccommodation: null,
          hostChannelFee: null,
          managementCommission: null,
          companyFees: null,
          ownerFees: null,
          status: canceled ? "canceled" : "confirmed",
          canceledAt: canceled ? new Date().toISOString() : null,
          canceledBy: canceled ? "guest" : null,
          cancellationNote: canceled ? "Mock cancellation for demo purposes" : null,
        });

        cursor = stayEnd;
        seq++;
      }
    }

    return reservations;
  }

  async listCalendarDays(range: { from: string; to: string }): Promise<BoomCalendarDay[]> {
    const reservations = await this.listReservations();
    const from = new Date(range.from);
    const to = new Date(range.to);
    const days: BoomCalendarDay[] = [];

    for (const listing of MOCK_LISTINGS) {
      const stays = reservations.filter((r) => r.boomListingId === listing.boomListingId && r.status === "confirmed");
      for (let d = new Date(from); d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        const iso = toISODate(d);
        const reserved = stays.some((r) => iso >= r.stayStart && iso < r.stayEnd);
        const manualBlock = !reserved && Math.random() < 0.05;
        days.push({
          boomListingId: listing.boomListingId,
          date: iso,
          status: reserved ? "reserved" : manualBlock ? "manual_block" : "open",
        });
      }
    }

    return days;
  }
}
