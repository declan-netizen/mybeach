import * as XLSX from "xlsx";

export type PricelabsRow = {
  listingName: string;
  month: string; // "YYYY-MM"
  rentalRevenue: number | null;
  rentalRevenueStly: number | null;
  rentalRevenueLy: number | null;
  potentialRevenue: number | null;
  occupancyPct: number | null;
  occupancyPctStly: number | null;
  occupancyPctLy: number | null;
  mpi: number | null;
  bookableNights: number | null;
  bookableNightsLy: number | null;
  revparStlyYoy: number | null;
  marketRevparStlyYoy: number | null;
  revparIndex: number | null;
  marketRevpar: number | null;
  marketRevparStly: number | null;
  occupancyPickup7d: number | null;
  marketOccupancyPickup7d: number | null;
  revenueForecast: number | null;
  forecastAsOnDate: string | null;
};

// Exact headers from PriceLabs Portfolio Analytics export (BUILD_SPEC.md "PriceLabs upload").
const HEADER_MAP: Record<string, keyof PricelabsRow> = {
  "Listing Name": "listingName",
  "Year & Month": "month",
  "Rental Revenue": "rentalRevenue",
  "Rental Revenue STLY": "rentalRevenueStly",
  "Rental Revenue LY": "rentalRevenueLy",
  "Available & Bookable dates Potential Revenue (Final Price)": "potentialRevenue",
  "Occupancy %": "occupancyPct",
  "Occupancy % STLY": "occupancyPctStly",
  "Occupancy % LY": "occupancyPctLy",
  "Market Penetration Index %": "mpi",
  "Bookable Nights": "bookableNights",
  "Bookable Nights LY": "bookableNightsLy",
  "Rental RevPAR STLY YoY %": "revparStlyYoy",
  "Market RevPAR STLY YoY %": "marketRevparStlyYoy",
  "RevPAR Index": "revparIndex",
  "Market RevPAR": "marketRevpar",
  "Market RevPAR STLY": "marketRevparStly",
  "Occupancy Pickup (7 Days)": "occupancyPickup7d",
  "Market Occupancy Pickup (7 Days)": "marketOccupancyPickup7d",
  "Rental Revenue Forecast": "revenueForecast",
  "Forecast as on Date": "forecastAsOnDate",
};

const NUMERIC_KEYS = new Set<keyof PricelabsRow>([
  "rentalRevenue", "rentalRevenueStly", "rentalRevenueLy", "potentialRevenue",
  "occupancyPct", "occupancyPctStly", "occupancyPctLy", "mpi",
  "bookableNights", "bookableNightsLy", "revparStlyYoy", "marketRevparStlyYoy",
  "revparIndex", "marketRevpar", "marketRevparStly", "occupancyPickup7d",
  "marketOccupancyPickup7d", "revenueForecast",
]);

// XLSX cells store percentages as fractions (0.466) regardless of display format.
// CSV exports are plain text, so a literal "%" sign means we need to divide by 100.
function toNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  if (v instanceof Date) return null;
  const s = String(v).trim();
  if (s === "" || s === "-") return null;
  const hadPercent = s.includes("%");
  const cleaned = s.replace(/[$,%]/g, "").trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return hadPercent ? n / 100 : n;
}

function toMonthKey(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}`;
  const s = String(v).trim();
  const iso = s.match(/^(\d{4})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
  return null;
}

function toDateKey(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const parsed = new Date(String(v));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function parsePricelabsFile(buffer: ArrayBuffer): { rows: PricelabsRow[]; errors: string[] } {
  const wb = XLSX.read(buffer, { cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });

  const rows: PricelabsRow[] = [];
  const errors: string[] = [];

  raw.forEach((record, i) => {
    const out: Partial<PricelabsRow> = {};
    for (const [header, value] of Object.entries(record)) {
      const key = HEADER_MAP[header.trim()];
      if (!key) continue;
      if (key === "month") out.month = toMonthKey(value) ?? undefined;
      else if (key === "forecastAsOnDate") out.forecastAsOnDate = toDateKey(value);
      else if (key === "listingName") out.listingName = value == null ? "" : String(value).trim();
      else if (NUMERIC_KEYS.has(key)) (out as Record<string, unknown>)[key] = toNumber(value);
    }
    if (!out.listingName || !out.month) {
      errors.push(`Row ${i + 2}: missing "Listing Name" or "Year & Month" — skipped.`);
      return;
    }
    rows.push(out as PricelabsRow);
  });

  return { rows, errors };
}
