import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listingMapping, listings } from "@/lib/db/schema";

// Finds the listing this external name (from a PriceLabs or Airbnb export) refers
// to, preferring a remembered mapping over an exact name match, and creating a new
// listing if neither exists yet. See BUILD_SPEC.md "Listing mapping".
export async function resolveListingId(externalName: string, via: "pricelabsName" | "airbnbName"): Promise<number> {
  const mapped = await db
    .select({ listingId: listingMapping.listingId })
    .from(listingMapping)
    .where(eq(listingMapping[via], externalName))
    .limit(1);
  if (mapped[0]) return mapped[0].listingId;

  const existing = await db.select({ id: listings.id }).from(listings).where(eq(listings.name, externalName)).limit(1);
  if (existing[0]) {
    if (via === "pricelabsName") {
      await db
        .insert(listingMapping)
        .values({ listingId: existing[0].id, pricelabsName: externalName })
        .onConflictDoUpdate({ target: listingMapping.listingId, set: { pricelabsName: externalName } });
    }
    return existing[0].id;
  }

  const [created] = await db.insert(listings).values({ name: externalName }).returning({ id: listings.id });
  if (via === "pricelabsName") {
    await db.insert(listingMapping).values({ listingId: created.id, pricelabsName: externalName });
  }
  return created.id;
}

// Like resolveListingId, but never creates a new listing — used for Airbnb uploads,
// where identity should come from PriceLabs/Boom and unmatched names go to the
// mapping UI instead of silently fragmenting the listing set.
export async function findListingId(externalName: string, via: "pricelabsName" | "airbnbName"): Promise<number | null> {
  const mapped = await db
    .select({ listingId: listingMapping.listingId })
    .from(listingMapping)
    .where(eq(listingMapping[via], externalName))
    .limit(1);
  if (mapped[0]) return mapped[0].listingId;

  const existing = await db.select({ id: listings.id }).from(listings).where(eq(listings.name, externalName)).limit(1);
  return existing[0]?.id ?? null;
}

// Resolves a Boom listing to our internal listing row, matching by boomListingId
// first, then falling back to an exact name match (so a listing already created
// from a PriceLabs upload gets linked instead of duplicated), else creating one.
export async function resolveListingIdByBoom(boomListingId: string, name: string): Promise<number> {
  const byBoomId = await db.select({ id: listings.id }).from(listings).where(eq(listings.boomListingId, boomListingId)).limit(1);
  if (byBoomId[0]) return byBoomId[0].id;

  const byName = await db.select({ id: listings.id }).from(listings).where(eq(listings.name, name)).limit(1);
  if (byName[0]) {
    await db.update(listings).set({ boomListingId }).where(eq(listings.id, byName[0].id));
    return byName[0].id;
  }

  const [created] = await db.insert(listings).values({ name, boomListingId }).returning({ id: listings.id });
  return created.id;
}

export async function saveAirbnbMapping(listingId: number, airbnbName: string) {
  await db
    .insert(listingMapping)
    .values({ listingId, airbnbName })
    .onConflictDoUpdate({ target: listingMapping.listingId, set: { airbnbName } });
}
