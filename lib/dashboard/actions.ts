"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { listingClassification, listingMapping } from "@/lib/db/schema";

export async function setClassification(
  listingId: number,
  month: string,
  status: "comparable" | "exclusion",
  reason: string
) {
  await db
    .insert(listingClassification)
    .values({ listingId, month, status, reason: reason || null, isManual: 1 })
    .onConflictDoUpdate({
      target: [listingClassification.listingId, listingClassification.month],
      set: { status, reason: reason || null, isManual: 1 },
    });
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function resetClassification(listingId: number, month: string) {
  await db
    .delete(listingClassification)
    .where(and(eq(listingClassification.listingId, listingId), eq(listingClassification.month, month)));
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function updateMapping(listingId: number, pricelabsName: string, airbnbName: string) {
  await db
    .insert(listingMapping)
    .values({ listingId, pricelabsName: pricelabsName || null, airbnbName: airbnbName || null })
    .onConflictDoUpdate({
      target: listingMapping.listingId,
      set: { pricelabsName: pricelabsName || null, airbnbName: airbnbName || null },
    });
  revalidatePath("/settings");
}
