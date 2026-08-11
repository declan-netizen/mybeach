"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import SiteNav from "@/app/components/site-nav";
import { fmtDollar, fmtPct, monthLabel } from "@/lib/dashboard/metrics";
import type { AirbnbRow } from "@/lib/parsers/airbnb";
import type { CrossValidationRow } from "@/lib/dashboard/data";

type Listing = { id: number; name: string };
type UploadHistoryRow = {
  id: number;
  filename: string;
  uploadedAt: string | Date;
  type: "pricelabs" | "airbnb";
  monthsDetected: string[];
  listingsCount: number;
  totalRevenueByMonth: Record<string, number> | null;
};

type PricelabsSummary = {
  months: string[];
  listingsCount: number;
  totalRevenueByMonth: Record<string, number>;
  rowsImported: number;
  errors: string[];
};

function currentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

export default function UploadClient({
  listings,
  history,
  crossValidation,
}: {
  listings: Listing[];
  history: UploadHistoryRow[];
  crossValidation: CrossValidationRow[];
}) {
  const router = useRouter();

  const [plActive, setPlActive] = useState(false);
  const [plUploading, setPlUploading] = useState(false);
  const [plResult, setPlResult] = useState<PricelabsSummary | { error: string } | null>(null);
  const plInputRef = useRef<HTMLInputElement>(null);

  const [abActive, setAbActive] = useState(false);
  const [abUploading, setAbUploading] = useState(false);
  const [abMonth, setAbMonth] = useState(currentMonthKey());
  const [abResult, setAbResult] = useState<{ matched: number; unmatched: AirbnbRow[]; errors: string[] } | { error: string } | null>(null);
  const [mapping, setMapping] = useState<Record<number, string>>({});
  const abInputRef = useRef<HTMLInputElement>(null);

  async function uploadPricelabs(file: File) {
    setPlUploading(true);
    setPlResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/pricelabs", { method: "POST", body: fd });
      const json = await res.json();
      setPlResult(json);
      if (res.ok) router.refresh();
    } catch (err) {
      setPlResult({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setPlUploading(false);
    }
  }

  async function uploadAirbnb(file: File) {
    setAbUploading(true);
    setAbResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("month", abMonth);
      const res = await fetch("/api/upload/airbnb", { method: "POST", body: fd });
      const json = await res.json();
      setAbResult(json);
      if (res.ok) router.refresh();
    } catch (err) {
      setAbResult({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setAbUploading(false);
    }
  }

  async function resolveUnmatched(index: number, row: AirbnbRow) {
    const listingId = mapping[index];
    if (!listingId) return;
    await fetch("/api/upload/airbnb/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: Number(listingId), month: abMonth, row }),
    });
    if (abResult && "unmatched" in abResult) {
      setAbResult({ ...abResult, unmatched: abResult.unmatched.filter((_, i) => i !== index) });
    }
    router.refresh();
  }

  return (
    <div className="wrap">
      <div className="hero">
        <h1>Upload</h1>
        <div className="sub">PriceLabs portfolio export &amp; Airbnb conversion data</div>
        <SiteNav />
      </div>

      <div className="section-title">PriceLabs Portfolio Analytics export</div>
      <div className="section-sub">CSV or XLSX — re-uploading a report overwrites that month&apos;s data.</div>
      <div className="card">
        <div
          className={"dropzone" + (plActive ? " active" : "")}
          onDragOver={(e) => { e.preventDefault(); setPlActive(true); }}
          onDragLeave={() => setPlActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setPlActive(false);
            const file = e.dataTransfer.files[0];
            if (file) uploadPricelabs(file);
          }}
          onClick={() => plInputRef.current?.click()}
        >
          <h3>{plUploading ? "Uploading…" : "Drop PriceLabs export here"}</h3>
          <p>or click to browse — .csv or .xlsx</p>
          <input
            ref={plInputRef}
            type="file"
            accept=".csv,.xlsx"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadPricelabs(file);
              e.target.value = "";
            }}
          />
        </div>

        {plResult && "error" in plResult && <div className="banner warn" style={{ margin: "12px 0 0" }}><span>{plResult.error}</span></div>}
        {plResult && "months" in plResult && (
          <div style={{ marginTop: 14 }}>
            <div className="banner ok"><span>Imported {plResult.rowsImported} rows across {plResult.listingsCount} listings.</span></div>
            <table style={{ marginTop: 10 }}>
              <thead>
                <tr className="hdr"><th>Month</th><th>Total revenue</th></tr>
              </thead>
              <tbody>
                {plResult.months.map((m) => (
                  <tr key={m}><td style={{ textAlign: "left" }}>{monthLabel(m)}</td><td>{fmtDollar(plResult.totalRevenueByMonth[m])}</td></tr>
                ))}
              </tbody>
            </table>
            {plResult.errors.length > 0 && (
              <div className="note">
                {plResult.errors.length} row(s) skipped: {plResult.errors.slice(0, 5).join("; ")}
                {plResult.errors.length > 5 ? "…" : ""}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="section-title">Airbnb conversion export</div>
      <div className="section-sub">Manual export from the Airbnb host dashboard — pick the month it covers.</div>
      <div className="card">
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="ab-month">Month</label>
          <input id="ab-month" type="month" value={abMonth} onChange={(e) => setAbMonth(e.target.value)} />
        </div>
        <div
          className={"dropzone" + (abActive ? " active" : "")}
          onDragOver={(e) => { e.preventDefault(); setAbActive(true); }}
          onDragLeave={() => setAbActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setAbActive(false);
            const file = e.dataTransfer.files[0];
            if (file) uploadAirbnb(file);
          }}
          onClick={() => abInputRef.current?.click()}
        >
          <h3>{abUploading ? "Uploading…" : "Drop Airbnb export here"}</h3>
          <p>or click to browse — .csv</p>
          <input
            ref={abInputRef}
            type="file"
            accept=".csv"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadAirbnb(file);
              e.target.value = "";
            }}
          />
        </div>

        {abResult && "error" in abResult && <div className="banner warn" style={{ margin: "12px 0 0" }}><span>{abResult.error}</span></div>}
        {abResult && "matched" in abResult && (
          <div style={{ marginTop: 14 }}>
            <div className="banner ok"><span>Matched {abResult.matched} listing(s) for {monthLabel(abMonth)}.</span></div>
            {abResult.unmatched.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div className="section-sub" style={{ padding: 0, marginBottom: 8 }}>
                  {abResult.unmatched.length} name(s) didn&apos;t match an existing listing — map them once and it&apos;s remembered:
                </div>
                {abResult.unmatched.map((row, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                    <span style={{ minWidth: 200 }}>{row.listingName}</span>
                    <select value={mapping[i] ?? ""} onChange={(e) => setMapping((m) => ({ ...m, [i]: e.target.value }))}>
                      <option value="">Select listing…</option>
                      {listings.map((l) => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                    </select>
                    <button className="btn btn-primary" disabled={!mapping[i]} onClick={() => resolveUnmatched(i, row)}>
                      Map &amp; import
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="section-title">Cross-validation</div>
      <div className="section-sub">Boom vs. PriceLabs revenue where both sources cover the same month — flags differences over 2%.</div>
      <div className="card">
        {crossValidation.length === 0 ? (
          <p className="mut" style={{ margin: 0 }}>No overlapping data yet — this fills in once Boom sync has run for a month you&apos;ve also uploaded PriceLabs data for.</p>
        ) : (
          <table>
            <thead>
              <tr className="hdr"><th style={{ textAlign: "left" }}>Listing</th><th>Month</th><th>Boom</th><th>PriceLabs</th><th>Diff</th></tr>
            </thead>
            <tbody>
              {crossValidation.map((r, i) => (
                <tr key={i}>
                  <td style={{ textAlign: "left" }}>{r.listingName}</td>
                  <td>{monthLabel(r.month)}</td>
                  <td>{fmtDollar(r.boomRevenue)}</td>
                  <td>{fmtDollar(r.pricelabsRevenue)}</td>
                  <td className={Math.abs(r.diffPct) > 0.02 ? "neg" : ""}>{fmtPct(r.diffPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="section-title">Upload history</div>
      <div className="card">
        {history.length === 0 ? (
          <p className="mut" style={{ margin: 0 }}>No uploads yet.</p>
        ) : (
          <table>
            <thead>
              <tr className="hdr"><th style={{ textAlign: "left" }}>File</th><th style={{ textAlign: "left" }}>Type</th><th>Uploaded</th><th>Months</th><th>Listings</th></tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td style={{ textAlign: "left" }}>{h.filename}</td>
                  <td style={{ textAlign: "left" }}>{h.type}</td>
                  <td>{new Date(h.uploadedAt).toLocaleString()}</td>
                  <td>{h.monthsDetected.map(monthLabel).join(", ")}</td>
                  <td>{h.listingsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
