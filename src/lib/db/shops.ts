import "server-only";

import { dbError, isUniqueViolation, type DbClient } from "./client";
import type { ShopRow } from "./types";

export interface EnsureShopInput {
  /** Normalised shopkeeper WhatsApp phone (E.164). */
  phone: string;
  name: string;
  /**
   * Language detected from a shopkeeper message ("hi-IN", "hi-Latn-IN",
   * "mr-IN", "en-IN"); null leaves it unchanged.
   */
  language?: string | null;
}

async function applyShopLanguageUpdate(
  db: DbClient,
  shop: ShopRow,
  language: string | null | undefined,
): Promise<ShopRow> {
  if (!language || shop.language === language) return shop;

  const { data: updated, error: updateError } = await db
    .from("shops")
    .update({ language })
    .eq("id", shop.id)
    .select("*")
    .single<ShopRow>();

  if (updateError || !updated) {
    throw dbError("Failed to update shop language", updateError);
  }
  return updated;
}

/**
 * Finds the shop for the shopkeeper's phone number, creating it on first use.
 * Safe against concurrent first messages thanks to the unique phone constraint;
 * the race fallback still applies the detected language preference.
 */
export async function ensureShop(db: DbClient, input: EnsureShopInput): Promise<ShopRow> {
  const { data: existing, error: selectError } = await db
    .from("shops")
    .select("*")
    .eq("phone", input.phone)
    .maybeSingle<ShopRow>();

  if (selectError) throw dbError("Failed to look up shop", selectError);

  if (existing) {
    return applyShopLanguageUpdate(db, existing, input.language);
  }

  const { data: created, error: insertError } = await db
    .from("shops")
    .insert({
      phone: input.phone,
      name: input.name,
      ...(input.language ? { language: input.language } : {}),
    })
    .select("*")
    .single<ShopRow>();

  if (!insertError && created) return created;

  if (isUniqueViolation(insertError)) {
    const { data: raced, error: raceError } = await db
      .from("shops")
      .select("*")
      .eq("phone", input.phone)
      .single<ShopRow>();
    if (raceError || !raced) {
      throw dbError("Failed to load shop after concurrent insert", raceError);
    }
    return applyShopLanguageUpdate(db, raced, input.language);
  }

  throw dbError("Failed to create shop", insertError);
}
