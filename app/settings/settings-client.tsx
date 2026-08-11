"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import SiteNav from "@/app/components/site-nav";
import { monthLabel } from "@/lib/dashboard/metrics";
import { resetClassification, setClassification, updateMapping } from "@/lib/dashboard/actions";
import type { ClassificationRow } from "@/lib/dashboard/data";

type Mapping = { listingId: number; name: string; pricelabsName: string | null; airbnbName: string | null };

function ClassificationRowEditor({ row, month, onSaved }: { row: ClassificationRow; month: string; onSaved: () => void }) {
  const [status, setStatus] = useState(row.status);
  const [reason, setReason] = useState(row.reason ?? "");
  const [pending, startTransition] = useTransition();

  return (
    <tr>
      <td style={{ textAlign: "left" }}>{row.name}</td>
      <td style={{ textAlign: "left" }}>
        <select value={status} onChange={(e) => setStatus(e.target.value as "comparable" | "exclusion")}>
          <option value="comparable">Comparable</option>
          <option value="exclusion">Exclusion</option>
        </select>
      </td>
      <td style={{ textAlign: "left" }}>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason (e.g. No LY Data)"
          disabled={status === "comparable"}
          style={{ width: 180 }}
        />
      </td>
      <td style={{ textAlign: "left" }}>{row.isManual ? <span className="mut">manual override</span> : <span className="mut">auto default</span>}</td>
      <td>
        <button
          className="btn btn-primary"
          disabled={pending}
          onClick={() => startTransition(async () => { await setClassification(row.listingId, month, status, reason); onSaved(); })}
        >
          Save
        </button>{" "}
        {row.isManual && (
          <button
            className="btn btn-ghost"
            disabled={pending}
            onClick={() => startTransition(async () => { await resetClassification(row.listingId, month); onSaved(); })}
          >
            Reset
          </button>
        )}
      </td>
    </tr>
  );
}

function MappingRowEditor({ row }: { row: Mapping }) {
  const [pricelabsName, setPricelabsName] = useState(row.pricelabsName ?? "");
  const [airbnbName, setAirbnbName] = useState(row.airbnbName ?? "");
  const [pending, startTransition] = useTransition();

  return (
    <tr>
      <td style={{ textAlign: "left" }}>{row.name}</td>
      <td style={{ textAlign: "left" }}>
        <input type="text" value={pricelabsName} onChange={(e) => setPricelabsName(e.target.value)} style={{ width: 200 }} />
      </td>
      <td style={{ textAlign: "left" }}>
        <input type="text" value={airbnbName} onChange={(e) => setAirbnbName(e.target.value)} style={{ width: 200 }} />
      </td>
      <td>
        <button
          className="btn btn-primary"
          disabled={pending}
          onClick={() => startTransition(async () => { await updateMapping(row.listingId, pricelabsName, airbnbName); })}
        >
          Save
        </button>
      </td>
    </tr>
  );
}

export default function SettingsClient({
  months,
  month,
  classifications,
  mappings,
}: {
  months: string[];
  month: string;
  classifications: ClassificationRow[];
  mappings: Mapping[];
}) {
  const router = useRouter();

  return (
    <div className="wrap">
      <div className="hero">
        <h1>Settings</h1>
        <div className="sub">Listing classification, name mapping, and account</div>
        <SiteNav />
      </div>

      <div className="section-title">Listing classification</div>
      <div className="section-sub">
        Comparable listings drive the dashboard&apos;s headline totals. New listings default to Exclusion (&quot;No LY Data&quot;) until they have STLY/LY revenue.
      </div>
      <div className="card">
        <div className="field" style={{ maxWidth: 240 }}>
          <label htmlFor="month-select">Month</label>
          <select id="month-select" value={month} onChange={(e) => router.push(`/settings?month=${e.target.value}`)}>
            {months.map((m) => (
              <option key={m} value={m}>{monthLabel(m)}</option>
            ))}
          </select>
        </div>
        {classifications.length === 0 ? (
          <p className="mut" style={{ margin: 0 }}>No listings yet — upload PriceLabs data first.</p>
        ) : (
          <table>
            <thead>
              <tr className="hdr">
                <th style={{ textAlign: "left" }}>Listing</th>
                <th style={{ textAlign: "left" }}>Status</th>
                <th style={{ textAlign: "left" }}>Reason</th>
                <th style={{ textAlign: "left" }}>Source</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {classifications.map((row) => (
                <ClassificationRowEditor key={row.listingId} row={row} month={month} onSaved={() => router.refresh()} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="section-title">Listing name mapping</div>
      <div className="section-sub">How each listing&apos;s name appears in your PriceLabs and Airbnb exports — used to match uploads automatically.</div>
      <div className="card">
        {mappings.length === 0 ? (
          <p className="mut" style={{ margin: 0 }}>No listings yet — upload PriceLabs data first.</p>
        ) : (
          <table>
            <thead>
              <tr className="hdr">
                <th style={{ textAlign: "left" }}>Listing</th>
                <th style={{ textAlign: "left" }}>PriceLabs name</th>
                <th style={{ textAlign: "left" }}>Airbnb name</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {mappings.map((row) => (
                <MappingRowEditor key={row.listingId} row={row} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="section-title">Account</div>
      <div className="card">
        <p style={{ margin: 0, fontSize: 13 }}>
          This dashboard uses a single shared password stored as the <code>DASHBOARD_PASSWORD</code> environment variable in your Vercel project settings.
          To change it, update that variable in Vercel and redeploy — there&apos;s no in-app password change since there are no individual user accounts.
        </p>
      </div>
    </div>
  );
}
