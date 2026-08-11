import { getAllMonthsListings, getAvailableMonths, getLastSync } from "@/lib/dashboard/data";
import { getRecentCancellations, getWhatChanged } from "@/lib/dashboard/what-changed";
import DashboardClient from "./dashboard-client";

export const dynamic = "force-dynamic";

function nextMonthsKeys(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

export default async function Home() {
  const months = await getAvailableMonths();
  const whatChangedMonths = nextMonthsKeys(4); // current month + next 3

  const [dataByMonth, lastSyncRow, whatChanged, cancellations] = await Promise.all([
    getAllMonthsListings(months),
    getLastSync(),
    getWhatChanged(whatChangedMonths),
    getRecentCancellations(),
  ]);

  const currentKey = new Date().toISOString().slice(0, 7);
  const initialMonth = months.includes(currentKey) ? currentKey : months[months.length - 1] ?? currentKey;

  const lastSync = lastSyncRow
    ? {
        status: lastSyncRow.status,
        startedAt: lastSyncRow.startedAt.toISOString(),
        finishedAt: lastSyncRow.finishedAt?.toISOString() ?? null,
        error: lastSyncRow.error,
      }
    : null;

  return (
    <DashboardClient
      months={months}
      dataByMonth={dataByMonth}
      initialMonth={initialMonth}
      lastSync={lastSync}
      whatChanged={whatChanged}
      cancellations={cancellations}
    />
  );
}
