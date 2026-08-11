import { fmtDollar } from "@/lib/dashboard/metrics";

export function Delta({ v, kind = "pct" }: { v: number | null; kind?: "pct" | "$" }) {
  if (v == null) return <span className="mut">—</span>;
  const good = v > 0;
  const cls = Math.abs(v) < 1e-9 ? "mut" : good ? "pos" : "neg";
  const label = kind === "pct" ? (v > 0 ? "+" : "") + (v * 100).toFixed(1) + "%" : (v > 0 ? "+" : "") + fmtDollar(v);
  return <span className={cls}>{label}</span>;
}

export function Pulse({ v }: { v: number | null }) {
  if (v == null) return <span className="mut">—</span>;
  const clamped = Math.max(0, Math.min(2, v));
  const pct = (clamped / 2) * 100;
  return (
    <div className="pulse" title={`RevPAR index ${v.toFixed(2)}x market`}>
      <div className="pulse-track">
        <div className="pulse-mid" />
        <div className={"pulse-dot " + (v >= 1 ? "pos-bg" : "neg-bg")} style={{ left: `calc(${pct}% - 4px)` }} />
      </div>
      <span className={"pulse-val " + (v >= 1 ? "pos" : "neg")}>{v.toFixed(2)}x</span>
    </div>
  );
}
