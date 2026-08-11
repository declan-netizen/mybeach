// Formulas ported verbatim from the mybeach_listing_dashboard.jsx prototype's
// derive()/totals() functions — see BUILD_SPEC.md "Metrics & formulas".

export type ListingRow = {
  listingId: number;
  name: string;
  excl: string | null; // exclusion reason, or null if comparable
  rev: number | null;
  revS: number | null;
  revL: number | null;
  pot: number | null;
  occ: number | null;
  occS: number | null;
  mpi: number | null;
  bkT: number | null;
  bkL: number | null;
  rpY: number | null;
  mrpY: number | null;
  rpI: number | null;
  fcst: number | null;
};

export type DerivedRow = ListingRow & {
  yoy: number | null;
  poly: number | null;
  occYoy: number | null;
  adr: number | null;
  adrS: number | null;
};

export function derive(row: ListingRow): DerivedRow {
  const { rev, revS, revL, pot, bkT, bkL, occ, occS } = row;
  return {
    ...row,
    yoy: rev != null && revS ? rev / revS - 1 : null,
    poly: rev == null && pot == null && revL == null ? null : (rev || 0) + (pot || 0) - (revL || 0),
    occYoy: occ != null && occS ? occ / occS - 1 : null,
    adr: rev != null && bkT ? rev / bkT : null,
    adrS: revS != null && bkL ? revS / bkL : null,
  };
}

const avg = (arr: (number | null)[]) => {
  const v = arr.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const sum = (arr: (number | null)[]) => {
  const v = arr.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

export type Totals = {
  rev: number | null;
  revS: number | null;
  revL: number | null;
  pot: number | null;
  yoy: number | null;
  poly: number;
  occ: number | null;
  occS: number | null;
  mpi: number | null;
  adr: number | null;
  adrS: number | null;
  rpI: number | null;
  fcst: number | null;
};

export function totals(rows: DerivedRow[]): Totals {
  const rev = sum(rows.map((r) => r.rev));
  const revS = sum(rows.map((r) => r.revS));
  const revL = sum(rows.map((r) => r.revL));
  const pot = sum(rows.map((r) => r.pot));
  const bkT = sum(rows.map((r) => r.bkT));
  const bkL = sum(rows.map((r) => r.bkL));
  return {
    rev,
    revS,
    revL,
    pot,
    yoy: rev != null && revS ? rev / revS - 1 : null,
    poly: (rev || 0) + (pot || 0) - (revL || 0),
    occ: avg(rows.map((r) => r.occ)),
    occS: avg(rows.map((r) => r.occS)),
    mpi: avg(rows.map((r) => r.mpi)),
    adr: rev != null && bkT ? rev / bkT : null,
    adrS: revS != null && bkL ? revS / bkL : null,
    rpI: avg(rows.map((r) => r.rpI)),
    fcst: sum(rows.map((r) => r.fcst)),
  };
}

export const fmtDollar = (v: number | null | undefined, dec = 0) =>
  v == null ? "—" : (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: dec, minimumFractionDigits: dec });

export const fmtPct = (v: number | null | undefined, dec = 1) =>
  v == null ? "—" : (v * 100).toFixed(dec) + "%";

export const fmtX = (v: number | null | undefined) => (v == null ? "—" : v.toFixed(2) + "x");

export function monthLabel(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function monthShort(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  const short = new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short" });
  return y === new Date().getFullYear() ? short : `${short} ’${String(y).slice(2)}`;
}

// A month is "future" (pacing / on-the-books) if it's after the current calendar month.
export function isFutureMonth(monthKey: string, now = new Date()) {
  const [y, m] = monthKey.split("-").map(Number);
  const currentKey = now.getFullYear() * 12 + now.getMonth();
  return y * 12 + (m - 1) > currentKey;
}
