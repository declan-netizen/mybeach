"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  derive,
  totals,
  fmtDollar,
  fmtPct,
  fmtX,
  monthLabel,
  monthShort,
  isFutureMonth,
  type ListingRow,
} from "@/lib/dashboard/metrics";
import { Delta, Pulse } from "@/app/components/delta-pulse";
import SiteNav from "@/app/components/site-nav";
import WhatChangedPanel from "@/app/components/what-changed-panel";
import type { WhatChangedRow, RecentCancellation } from "@/lib/dashboard/what-changed";

type Col = {
  key: string;
  label: string;
  group: string;
  render: (r: ReturnType<typeof derive>) => React.ReactNode;
};

const COLS: Col[] = [
  { key: "name", label: "Listing", group: "", render: (r) => r.name },
  { key: "rev", label: "TY", group: "Net rental revenue", render: (r) => fmtDollar(r.rev) },
  { key: "revS", label: "STLY", group: "Net rental revenue", render: (r) => <span className="mut">{fmtDollar(r.revS)}</span> },
  { key: "yoy", label: "YoY", group: "Net rental revenue", render: (r) => <Delta v={r.yoy} /> },
  { key: "pot", label: "Remaining pot.", group: "Net rental revenue", render: (r) => <span className="mut">{fmtDollar(r.pot)}</span> },
  { key: "poly", label: "POLY", group: "Net rental revenue", render: (r) => <Delta v={r.poly} kind="$" /> },
  { key: "occ", label: "TY", group: "Occupancy", render: (r) => fmtPct(r.occ, 0) },
  { key: "occS", label: "STLY", group: "Occupancy", render: (r) => <span className="mut">{fmtPct(r.occS, 0)}</span> },
  { key: "mpi", label: "MPI", group: "Occupancy", render: (r) => <span className={r.mpi == null ? "mut" : r.mpi >= 1 ? "pos" : "neg"}>{fmtX(r.mpi)}</span> },
  { key: "adr", label: "TY", group: "ADR", render: (r) => fmtDollar(r.adr) },
  { key: "adrS", label: "STLY", group: "ADR", render: (r) => <span className="mut">{fmtDollar(r.adrS)}</span> },
  { key: "rpI", label: "Index vs market", group: "RevPAR", render: (r) => <Pulse v={r.rpI} /> },
  { key: "rpY", label: "YoY", group: "RevPAR", render: (r) => <Delta v={r.rpY} /> },
  { key: "mrpY", label: "Mkt YoY", group: "RevPAR", render: (r) => <span className="mut">{r.mrpY == null ? "—" : (r.mrpY > 0 ? "+" : "") + (r.mrpY * 100).toFixed(1) + "%"}</span> },
];

export default function DashboardClient({
  months,
  dataByMonth,
  initialMonth,
  lastSync,
  whatChanged,
  cancellations,
}: {
  months: string[];
  dataByMonth: Record<string, ListingRow[]>;
  initialMonth: string;
  lastSync: { status: string; startedAt: string; finishedAt: string | null; error: string | null } | null;
  whatChanged: WhatChangedRow[];
  cancellations: RecentCancellation[];
}) {
  const router = useRouter();
  const [month, setMonth] = useState(initialMonth);
  const [showExcl, setShowExcl] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "rev", dir: -1 });
  const [syncing, startSync] = useTransition();

  const all = useMemo(() => (dataByMonth[month] || []).map(derive), [dataByMonth, month]);
  const comps = all.filter((r) => !r.excl);
  const excls = all.filter((r) => r.excl);
  const grand = totals(showExcl ? all : comps);

  const monthRev = months.map((m) => {
    const rows = (dataByMonth[m] || []).map(derive);
    return totals(rows).rev || 0;
  });
  const maxRev = Math.max(...monthRev, 1);

  const visible = useMemo(() => {
    let rows = showExcl ? all : comps;
    if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
    const s = [...rows].sort((a, b) => {
      const av = (a as unknown as Record<string, unknown>)[sort.key];
      const bv = (b as unknown as Record<string, unknown>)[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return typeof av === "string" ? av.localeCompare(bv as string) * sort.dir : ((av as number) - (bv as number)) * sort.dir;
    });
    return s;
  }, [all, comps, showExcl, q, sort]);

  const vt = totals(visible);
  const clickSort = (key: string) => setSort((s) => (s.key === key ? { key, dir: (-s.dir as 1 | -1) } : { key, dir: -1 }));
  const isFuture = isFutureMonth(month);

  const groups: { name: string; span: number }[] = [];
  COLS.forEach((c) => {
    const last = groups[groups.length - 1];
    if (last && last.name === c.group) last.span++;
    else groups.push({ name: c.group, span: 1 });
  });

  const runSync = () => {
    startSync(async () => {
      await fetch("/api/sync", { method: "POST" });
      router.refresh();
    });
  };

  return (
    <div className="wrap">
      <div className="hero">
        <h1>MyBeach Vacation Rentals — Listing Performance</h1>
        <div className="sub">
          Revenue management dashboard · {monthLabel(month)}
          {isFuture && <span className="futbadge">Pacing / on-the-books</span>}
        </div>
        <SiteNav />
        {months.length > 0 && (
          <>
            <div className="strip" role="tablist" aria-label="Select month">
              {months.map((m, i) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={m === month}
                  aria-label={monthLabel(m)}
                  className={(m === month ? "on " : "") + (isFutureMonth(m) ? "fut" : "")}
                  style={{ height: Math.max(8, (monthRev[i] / maxRev) * 64) }}
                  title={`${monthLabel(m)} · ${fmtDollar(monthRev[i])}`}
                  onClick={() => setMonth(m)}
                />
              ))}
            </div>
            <div className="striplbl">
              {months.map((m) => (
                <span key={m} className={m === month ? "on" : ""}>
                  {monthShort(m)}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {lastSync && (
        <div className={`banner ${lastSync.status === "failed" ? "warn" : "ok"}`}>
          <span>
            {lastSync.status === "failed"
              ? `Last sync failed: ${lastSync.error ?? "unknown error"}`
              : `Last synced ${new Date(lastSync.finishedAt ?? lastSync.startedAt).toLocaleString()}`}
          </span>
          <button onClick={runSync} disabled={syncing}>
            {syncing ? "Syncing…" : "Sync now"}
          </button>
        </div>
      )}
      {!lastSync && (
        <div className="banner warn">
          <span>Boom has never synced on this dashboard.</span>
          <button onClick={runSync} disabled={syncing}>
            {syncing ? "Syncing…" : "Sync now"}
          </button>
        </div>
      )}

      {months.length === 0 ? (
        <div className="card">
          No PriceLabs data uploaded yet. Head to <a href="/upload">Upload</a> to get started.
        </div>
      ) : (
        <>
          <div className="scope">{showExcl ? "Portfolio grand total — comparables + exclusions" : "Comparables only — matching your dashboard's headline totals"}</div>
          <div className="kpis">
            <div className="kpi">
              <div className="lbl">Net rental revenue</div>
              <div className="val">{fmtDollar(grand.rev)}</div>
              <div className="cmp">
                <Delta v={grand.yoy} /> <span className="mut">vs STLY {fmtDollar(grand.revS)}</span>
              </div>
            </div>
            <div className="kpi">
              <div className="lbl">Occupancy</div>
              <div className="val">{fmtPct(grand.occ, 1)}</div>
              <div className="cmp">
                <Delta v={grand.occ != null && grand.occS ? grand.occ / grand.occS - 1 : null} /> <span className="mut">vs STLY {fmtPct(grand.occS, 1)}</span>
              </div>
            </div>
            <div className="kpi">
              <div className="lbl">ADR</div>
              <div className="val">{fmtDollar(grand.adr, 0)}</div>
              <div className="cmp">
                <Delta v={grand.adr != null && grand.adrS ? grand.adr / grand.adrS - 1 : null} /> <span className="mut">vs STLY {fmtDollar(grand.adrS, 0)}</span>
              </div>
            </div>
            <div className="kpi">
              <div className="lbl">Avg MPI</div>
              <div className="val">{fmtX(grand.mpi)}</div>
              <div className="cmp">
                <span className={(grand.mpi ?? 0) >= 1 ? "pos" : "neg"}>{(grand.mpi ?? 0) >= 1 ? "Beating market" : "Below market"}</span>
              </div>
            </div>
            <div className="kpi">
              <div className="lbl">Month forecast</div>
              <div className="val">{fmtDollar(grand.fcst)}</div>
              <div className="cmp">
                <span className="mut">PriceLabs projection</span>
              </div>
            </div>
          </div>

          <div className="bar">
            <input placeholder="Search listings…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search listings" />
            <label className="tog">
              <input type="checkbox" checked={showExcl} onChange={(e) => setShowExcl(e.target.checked)} />
              Include exclusions ({excls.length})
            </label>
          </div>

          <div className="tbl-scroll">
            <table>
              <thead>
                <tr className="grp">
                  {groups.map((g, i) => (
                    <th key={i} colSpan={g.span}>
                      {g.name}
                    </th>
                  ))}
                </tr>
                <tr className="hdr">
                  {COLS.map((c) => (
                    <th key={c.key} onClick={() => clickSort(c.key)}>
                      {c.label}
                      {sort.key === c.key ? (sort.dir === -1 ? " ▾" : " ▴") : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.listingId} className={r.excl ? "ex" : ""}>
                    {COLS.map((c) => (
                      <td key={c.key} data-excl={c.key === "name" ? r.excl || "" : undefined}>
                        {c.render(r)}
                      </td>
                    ))}
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={COLS.length} style={{ textAlign: "center", padding: 24 }}>
                      No listings match &quot;{q}&quot; — clear the search to see all {showExcl ? all.length : comps.length} listings.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td>TOTAL ({visible.length})</td>
                  <td>{fmtDollar(vt.rev)}</td>
                  <td>{fmtDollar(vt.revS)}</td>
                  <td><Delta v={vt.yoy} /></td>
                  <td>{fmtDollar(vt.pot)}</td>
                  <td><Delta v={vt.poly} kind="$" /></td>
                  <td>{fmtPct(vt.occ, 0)}</td>
                  <td>{fmtPct(vt.occS, 0)}</td>
                  <td>{fmtX(vt.mpi)}</td>
                  <td>{fmtDollar(vt.adr, 0)}</td>
                  <td>{fmtDollar(vt.adrS, 0)}</td>
                  <td>{fmtX(vt.rpI)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="note">
            POLY = revenue booked + remaining potential − final last year. ADR totals = total revenue ÷ total bookable nights, matching your sheet. KPI cards reflect comparables only by default; turn on &quot;Include exclusions&quot; to see the portfolio grand total.
          </div>
        </>
      )}

      <WhatChangedPanel rows={whatChanged} cancellations={cancellations} />
    </div>
  );
}
