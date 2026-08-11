import Papa from "papaparse";

export type AirbnbRow = {
  listingName: string;
  impressionRate: number | null;
  views: number | null;
  conversionRate: number | null;
};

function toNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  if (s === "" || s === "-") return null;
  const hadPercent = s.includes("%");
  const n = Number(s.replace(/[$,%]/g, ""));
  if (!Number.isFinite(n)) return null;
  return hadPercent ? n / 100 : n;
}

// Airbnb's host-dashboard export format isn't fixed, so we match headers by
// keyword rather than exact string (BUILD_SPEC.md "Airbnb conversion CSV").
function findHeader(headers: string[], ...keywords: string[]) {
  return headers.find((h) => {
    const lower = h.toLowerCase();
    return keywords.every((k) => lower.includes(k));
  });
}

export function parseAirbnbFile(text: string): { rows: AirbnbRow[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true });
  const headers = parsed.meta.fields ?? [];

  const nameHeader = findHeader(headers, "listing") ?? findHeader(headers, "name");
  const impressionHeader = findHeader(headers, "impression");
  const viewsHeader = findHeader(headers, "view");
  const conversionHeader = findHeader(headers, "conversion") ?? findHeader(headers, "booking", "rate");

  const errors: string[] = [];
  if (!nameHeader) {
    errors.push('Could not find a listing name column in this file.');
    return { rows: [], errors };
  }

  const rows: AirbnbRow[] = [];
  parsed.data.forEach((record, i) => {
    const listingName = String(record[nameHeader] ?? "").trim();
    if (!listingName) {
      errors.push(`Row ${i + 2}: missing listing name — skipped.`);
      return;
    }
    rows.push({
      listingName,
      impressionRate: impressionHeader ? toNumber(record[impressionHeader]) : null,
      views: viewsHeader ? toNumber(record[viewsHeader]) : null,
      conversionRate: conversionHeader ? toNumber(record[conversionHeader]) : null,
    });
  });

  return { rows, errors };
}
