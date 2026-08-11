"use client";

import { useMemo, useState } from "react";
import { fmtDollar, fmtPct, monthLabel } from "@/lib/dashboard/metrics";
import { Delta } from "./delta-pulse";
import type { WhatChangedRow, RecentCancellation } from "@/lib/dashboard/what-changed";

type SortKey = "revenueDelta" | "occDeltaPts" | "adrDelta";

export default function WhatChangedPanel({
  rows,
  cancellations,
}: {
  rows: WhatChangedRow[];
  cancellations: RecentCancellation[];
}) {
  const [sortKey, setSortKey] = useState<SortKey>("revenueDelta");

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => Math.abs(b[sortKey] ?? 0) - Math.abs(a[sortKey] ?? 0));
  }, [rows, sortKey]);

  return (
    <>
      <div className="section-title">What changed</div>
      <div className="section-sub">Current month + next 2–3 months, latest sync vs. ~7 days prior.</div>
      <div className="card">
        {rows.length === 0 ? (
          <p className="mut" style={{ margin: 0 }}>Not enough sync history yet — run &quot;Sync now&quot; a couple of times over the coming days to build a comparison.</p>
        ) : (
          <>
            <div className="bar" style={{ padding: 0, marginBottom: 8 }}>
              <label className="tog">
                Sort by:{" "}
                <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
                  <option value="revenueDelta">Revenue movement</option>
                  <option value="occDeltaPts">Occupancy movement</option>
                  <option value="adrDelta">ADR movement</option>
                </select>
              </label>
            </div>
            <table>
              <thead>
                <tr className="hdr">
                  <th style={{ textAlign: "left" }}>Listing</th>
                  <th style={{ textAlign: "left" }}>Month</th>
                  <th>Revenue</th>
                  <th>Δ Revenue</th>
                  <th>Occupancy</th>
                  <th>Δ Occ (pts)</th>
                  <th>ADR</th>
                  <th>Δ ADR</th>
                  <th>vs.</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r, i) => (
                  <tr key={i} className={r.revenueDelta < 0 ? "ex" : ""}>
                    <td style={{ textAlign: "left" }}>{r.name}</td>
                    <td style={{ textAlign: "left" }}>{monthLabel(r.month)}</td>
                    <td>{fmtDollar(r.revenueNow)}</td>
                    <td><Delta v={r.revenueDelta === 0 ? 0 : r.revenueDelta} kind="$" /></td>
                    <td>{fmtPct(r.occNow, 0)}</td>
                    <td>{r.occDeltaPts == null ? "—" : <Delta v={r.occDeltaPts} />}</td>
                    <td>{fmtDollar(r.adrNow)}</td>
                    <td>{r.adrDelta == null ? "—" : <Delta v={r.adrDelta} kind="$" />}</td>
                    <td className="mut">{r.comparedAgo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {cancellations.length > 0 && (
        <>
          <div className="section-title">Recent cancellations</div>
          <div className="card">
            <table>
              <thead>
                <tr className="hdr">
                  <th style={{ textAlign: "left" }}>Listing</th>
                  <th style={{ textAlign: "left" }}>Stay</th>
                  <th>Revenue lost</th>
                  <th style={{ textAlign: "left" }}>Canceled</th>
                </tr>
              </thead>
              <tbody>
                {cancellations.map((c, i) => (
                  <tr key={i}>
                    <td style={{ textAlign: "left" }}>{c.listingName}</td>
                    <td style={{ textAlign: "left" }}>{c.stayStart} → {c.stayEnd}</td>
                    <td className="neg">{fmtDollar(c.netIncome)}</td>
                    <td style={{ textAlign: "left" }}>{new Date(c.canceledAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
