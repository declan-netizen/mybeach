// Shape matches the confirmed Boom Provider API fields (BUILD_SPEC.md "Boom API
// sync"). The real adapter (step 3, once credentials are rotated) implements the
// same interface — nothing else in the app needs to change when it's wired in.

export type BoomListing = {
  boomListingId: string;
  name: string;
};

export type BoomReservation = {
  boomReservationId: string;
  boomListingId: string;
  createdAt: string; // ISO timestamp — used for pacing/STLY comparisons
  confirmedAt: string | null;
  integrationCreatedAt: string | null;
  stayStart: string; // YYYY-MM-DD
  stayEnd: string; // YYYY-MM-DD
  netIncome: number;
  hostPayout: number | null;
  fareAccommodation: number | null;
  hostChannelFee: number | null;
  managementCommission: number | null;
  companyFees: number | null;
  ownerFees: number | null;
  status: "confirmed" | "canceled";
  canceledAt: string | null;
  canceledBy: string | null;
  cancellationNote: string | null;
};

export type BoomCalendarDay = {
  boomListingId: string;
  date: string; // YYYY-MM-DD
  status: "reserved" | "manual_block" | "open";
};

export interface BoomAdapter {
  listListings(): Promise<BoomListing[]>;
  listReservations(): Promise<BoomReservation[]>;
  listCalendarDays(range: { from: string; to: string }): Promise<BoomCalendarDay[]>;
}
