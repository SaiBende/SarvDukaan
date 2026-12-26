import "server-only";

import { dbError, isUniqueViolation, type DbClient } from "./client";
import type { ShopRow } from "./types";

export interface EnsureShopInput {
  /** Normalised shopkeeper WhatsApp phone (E.164). */
  phone: string;
  name: string;
}

/**
 * Finds the shop for the shopkeeper's phone number, creating it on first use.
 * Safe against concurrent first messages thanks to the unique phone constraint.
 */
export async function ensureShop(db: DbClient, input: EnsureShopInput): Promise<ShopRow> {
  const { data: existing, error: selectError } = await db
    .from("shops")
    .select("*")
    .eq("phone", input.phone)
    .maybeSingle<ShopRow>();

  if (selectError) throw dbError("Failed to look up shop", selectError);
  if (existing) return existing;

  const { data: created, error: insertError } = await db
    .from("shops")
    .insert({ phone: input.phone, name: input.name })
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
    return raced;
  }

  throw dbError("Failed to create shop", insertError);
}
