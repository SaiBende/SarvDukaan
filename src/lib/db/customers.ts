import "server-only";

import type { PaymentMode } from "@/lib/orders/types";
import { sanitizeProfileName } from "@/lib/privacy";
import { dbError, isUniqueViolation, type DbClient } from "./client";
import type { CustomerRow } from "./types";

export interface EnsureCustomerInput {
  shopId: string;
  /** Normalised customer WhatsApp phone (E.164). */
  phone: string;
  /** WhatsApp profile name, when Twilio sent one. */
  name: string | null;
  /**
   * Language detected from the current message ("hi-IN" Devanagari Hindi,
   * "hi-Latn-IN" Roman Hinglish, "mr-IN", "en-IN"). Stored as a preference;
   * null leaves the existing preference unchanged.
   */
  language: string | null;
}

function cleanName(name: string | null): string | null {
  if (!name) return null;
  return sanitizeProfileName(name);
}

function pendingCustomerUpdates(
  existing: Pick<CustomerRow, "name" | "language">,
  name: string | null,
  language: string | null,
): Partial<Pick<CustomerRow, "name" | "language">> {
  const updates: Partial<Pick<CustomerRow, "name" | "language">> = {};
  if (!existing.name && name) updates.name = name;
  if (language && existing.language !== language) updates.language = language;
  return updates;
}

async function applyCustomerUpdates(
  db: DbClient,
  existing: CustomerRow,
  updates: Partial<Pick<CustomerRow, "name" | "language">>,
): Promise<CustomerRow> {
  if (Object.keys(updates).length === 0) return existing;

  const { data: updated, error: updateError } = await db
    .from("customers")
    .update(updates)
    .eq("id", existing.id)
    .select("*")
    .single<CustomerRow>();

  if (updateError || !updated) {
    throw dbError("Failed to update customer", updateError);
  }
  return updated;
}

/**
 * Finds the customer for (shop, phone), creating it on first contact.
 * Backfills the profile name and updates the stored language preference when
 * we learn something new, without touching unchanged rows. If a concurrent
 * insert wins the unique constraint, the pending name/language updates are
 * applied to the row that insert created instead of returning it stale.
 */
export async function ensureCustomer(
  db: DbClient,
  input: EnsureCustomerInput,
): Promise<CustomerRow> {
  const name = cleanName(input.name);

  const { data: existing, error: selectError } = await db
    .from("customers")
    .select("*")
    .eq("shop_id", input.shopId)
    .eq("phone", input.phone)
    .maybeSingle<CustomerRow>();

  if (selectError) throw dbError("Failed to look up customer", selectError);

  if (existing) {
    return applyCustomerUpdates(
      db,
      existing,
      pendingCustomerUpdates(existing, name, input.language),
    );
  }

  const { data: created, error: insertError } = await db
    .from("customers")
    .insert({
      shop_id: input.shopId,
      phone: input.phone,
      name,
      ...(input.language ? { language: input.language } : {}),
    })
    .select("*")
    .single<CustomerRow>();

  if (!insertError && created) return created;

  if (isUniqueViolation(insertError)) {
    const { data: raced, error: raceError } = await db
      .from("customers")
      .select("*")
      .eq("shop_id", input.shopId)
      .eq("phone", input.phone)
      .single<CustomerRow>();
    if (raceError || !raced) {
      throw dbError("Failed to load customer after concurrent insert", raceError);
    }
    return applyCustomerUpdates(
      db,
      raced,
      pendingCustomerUpdates(raced, name, input.language),
    );
  }

  throw dbError("Failed to create customer", insertError);
}

export async function findCustomerById(
  db: DbClient,
  customerId: string,
): Promise<CustomerRow | null> {
  const { data, error } = await db
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .maybeSingle<CustomerRow>();

  if (error) throw dbError("Failed to load customer", error);
  return data;
}

export interface CustomerCheckoutDefaultsInput {
  address?: string | null;
  preferredPaymentMode?: PaymentMode | null;
}

/**
 * Saves a customer's latest delivery address and/or payment preference so
 * repeat orders can be confirmed without asking again. Null values are ignored.
 */
export async function updateCustomerCheckoutDefaults(
  db: DbClient,
  customerId: string,
  input: CustomerCheckoutDefaultsInput,
): Promise<CustomerRow | null> {
  const updates: Record<string, unknown> = {};

  const address = input.address?.trim();
  if (address) updates.address = address;
  if (input.preferredPaymentMode) {
    updates.preferred_payment_mode = input.preferredPaymentMode;
  }
  if (Object.keys(updates).length === 0) return null;

  const { data, error } = await db
    .from("customers")
    .update(updates)
    .eq("id", customerId)
    .select("*")
    .maybeSingle<CustomerRow>();

  if (error) throw dbError("Failed to save customer checkout details", error);
  return data;
}
