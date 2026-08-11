import { getAllListings, getCrossValidation, getUploadHistory } from "@/lib/dashboard/data";
import UploadClient from "./upload-client";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const [listings, history, crossValidation] = await Promise.all([
    getAllListings(),
    getUploadHistory(),
    getCrossValidation(),
  ]);

  return <UploadClient listings={listings} history={history} crossValidation={crossValidation} />;
}
