import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Month keys are stored as "YYYY-MM" text everywhere for easy sorting/joins.

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  boomListingId: text("boom_listing_id").unique(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const listingClassification = pgTable(
  "listing_classification",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id),
    month: text("month").notNull(),
    status: text("status", { enum: ["comparable", "exclusion"] })
      .notNull()
      .default("comparable"),
    reason: text("reason"),
    isManual: integer("is_manual").notNull().default(0), // 0 = auto-defaulted, 1 = user override
  },
  (t) => [uniqueIndex("listing_classification_listing_month").on(t.listingId, t.month)]
);

export const listingMapping = pgTable(
  "listing_mapping",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id)
      .unique(),
    pricelabsName: text("pricelabs_name"),
    airbnbName: text("airbnb_name"),
  }
);

export const pricelabsMonthly = pgTable(
  "pricelabs_monthly",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id),
    month: text("month").notNull(),
    rentalRevenue: numeric("rental_revenue"),
    rentalRevenueStly: numeric("rental_revenue_stly"),
    rentalRevenueLy: numeric("rental_revenue_ly"),
    potentialRevenue: numeric("potential_revenue"),
    occupancyPct: numeric("occupancy_pct"),
    occupancyPctStly: numeric("occupancy_pct_stly"),
    occupancyPctLy: numeric("occupancy_pct_ly"),
    mpi: numeric("mpi"),
    bookableNights: numeric("bookable_nights"),
    bookableNightsLy: numeric("bookable_nights_ly"),
    revparStlyYoy: numeric("revpar_stly_yoy"),
    marketRevparStlyYoy: numeric("market_revpar_stly_yoy"),
    revparIndex: numeric("revpar_index"),
    marketRevpar: numeric("market_revpar"),
    marketRevparStly: numeric("market_revpar_stly"),
    occupancyPickup7d: numeric("occupancy_pickup_7d"),
    marketOccupancyPickup7d: numeric("market_occupancy_pickup_7d"),
    revenueForecast: numeric("revenue_forecast"),
    forecastAsOnDate: date("forecast_as_on_date"),
    uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("pricelabs_monthly_listing_month").on(t.listingId, t.month)]
);

export const airbnbConversion = pgTable(
  "airbnb_conversion",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id),
    month: text("month").notNull(),
    impressionRate: numeric("impression_rate"),
    views: integer("views"),
    conversionRate: numeric("conversion_rate"),
    uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("airbnb_conversion_listing_month").on(t.listingId, t.month)]
);

export const boomReservations = pgTable("boom_reservations", {
  id: serial("id").primaryKey(),
  boomReservationId: text("boom_reservation_id").notNull().unique(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id),
  createdAt: timestamp("created_at").notNull(),
  confirmedAt: timestamp("confirmed_at"),
  integrationCreatedAt: timestamp("integration_created_at"),
  stayStart: date("stay_start").notNull(),
  stayEnd: date("stay_end").notNull(),
  netIncome: numeric("net_income").notNull(),
  hostPayout: numeric("host_payout"),
  fareAccommodation: numeric("fare_accommodation"),
  hostChannelFee: numeric("host_channel_fee"),
  managementCommission: numeric("management_commission"),
  companyFees: numeric("company_fees"),
  ownerFees: numeric("owner_fees"),
  status: text("status").notNull(),
  canceledAt: timestamp("canceled_at"),
  canceledBy: text("canceled_by"),
  cancellationNote: text("cancellation_note"),
});

export const boomCalendarDays = pgTable(
  "boom_calendar_days",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id),
    date: date("date").notNull(),
    status: text("status", { enum: ["reserved", "manual_block", "open"] }).notNull(),
  },
  (t) => [uniqueIndex("boom_calendar_days_listing_date").on(t.listingId, t.date)]
);

// Append-only: one row per sync per listing/month (not uniquely constrained to one
// per calendar day) so the "What changed" view has real history to diff against
// even between daily cron runs — see lib/dashboard/what-changed.ts.
export const snapshots = pgTable("snapshots", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id),
  month: text("month").notNull(),
  snapshotAt: timestamp("snapshot_at").notNull().defaultNow(),
  revenue: numeric("revenue").notNull(),
  occupancy: numeric("occupancy"),
  adr: numeric("adr"),
  bookableNights: numeric("bookable_nights"),
});

export const syncLog = pgTable("sync_log", {
  id: serial("id").primaryKey(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  status: text("status", { enum: ["running", "success", "failed"] }).notNull().default("running"),
  error: text("error"),
  source: text("source", { enum: ["cron", "manual"] }).notNull().default("manual"),
});

export const uploadHistory = pgTable("upload_history", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  type: text("type", { enum: ["pricelabs", "airbnb"] }).notNull(),
  monthsDetected: jsonb("months_detected").$type<string[]>().notNull(),
  listingsCount: integer("listings_count").notNull(),
  totalRevenueByMonth: jsonb("total_revenue_by_month").$type<Record<string, number>>(),
});
