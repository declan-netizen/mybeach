import { getAvailableMonths, getListingMappings, getMonthClassifications } from "@/lib/dashboard/data";
import SettingsClient from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: PageProps<"/settings">) {
  const params = await searchParams;
  const months = await getAvailableMonths();
  const month = typeof params.month === "string" && months.includes(params.month) ? params.month : months[months.length - 1];

  const [classifications, mappings] = await Promise.all([
    month ? getMonthClassifications(month) : Promise.resolve([]),
    getListingMappings(),
  ]);

  return <SettingsClient months={months} month={month ?? ""} classifications={classifications} mappings={mappings} />;
}
