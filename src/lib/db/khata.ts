import "server-only";

import { calculateKhataBalance } from "@/lib/orders/khata";
import type { KhataEntry, KhataEntryType } from "@/lib/orders/types";
import { dbError, isUniqueViolation, type DbClient } from "./client";
import type { KhataEntryRow } from "./types";

function toKhataEntry(row: KhataEntryRow): KhataEntry {
  return {
    id: row.id,
    customerId: row.customer_id,
    orderId: row.order_id,
    amount: Number(row.amount),
    type: row.type,
    note: row.note,
    createdAt: row.created_at,
  };
}

/** All khata entries for a customer, oldest first. */
export async function listKhataEntries(
  db: DbClient,
  customerId: string,
): Promise<KhataEntry[]> {
  const { data, error } = await db
    .from("khata_entries")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: true })
    .limit(500)
    .overrideTypes<KhataEntryRow[], { merge: false }>();

  if (error) throw dbError("Failed to load khata entries", error);
  return (data ?? []).map(toKhataEntry);
}

/** Positive balance means the customer owes the shop. */
export async function getKhataBalance(
  db: DbClient,
  customerId: string,
): Promise<number> {
  // Page through every entry so balances stay correct beyond PostgREST's
  // default row cap.
  const pageSize = 1000;
  let from = 0;
  let balance = 0;

  for (;;) {
    const { data, error } = await db
      .from("khata_entries")
      .select("type, amount")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1)
      .overrideTypes<Pick<KhataEntryRow, "type" | "amount">[], { merge: false }>();

    if (error) throw dbError("Failed to load khata balance", error);
    const rows = data ?? [];
    balance += calculateKhataBalance(
      rows.map((row) => ({ type: row.type, amount: Number(row.amount) })),
    );
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return Math.round(balance * 100) / 100;
}

interface KhataEntryInput {
  customerId: string;
  orderId?: string | null;
  amount: number;
  note?: string | null;
}

async function insertKhataEntry(
  db: DbClient,
  input: KhataEntryInput,
  type: KhataEntryType,
): Promise<{ inserted: boolean }> {
  const amount = Math.round(input.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return { inserted: false };

  const { error } = await db.from("khata_entries").insert({
    customer_id: input.customerId,
    order_id: input.orderId ?? null,
    amount,
    type,
    note: input.note ?? null,
  });

  if (!error) return { inserted: true };
  // The partial unique indexes on (order_id) per entry type make retries of
  // delivery/payment commands idempotent.
  if (isUniqueViolation(error)) return { inserted: false };
  throw dbError("Failed to record khata entry", error);
}

export async function recordKhataUdhaar(
  db: DbClient,
  input: KhataEntryInput,
): Promise<{ inserted: boolean }> {
  return insertKhataEntry(db, input, "udhaar");
}

export async function recordKhataPayment(
  db: DbClient,
  input: KhataEntryInput,
): Promise<{ inserted: boolean }> {
  return insertKhataEntry(db, input, "payment");
}

/** Removes order-linked khata entries, e.g. when an approved udhaar is switched to COD. */
export async function deleteKhataEntriesForOrder(
  db: DbClient,
  orderId: string,
): Promise<void> {
  const { error } = await db
    .from("khata_entries")
    .delete()
    .eq("order_id", orderId);
  if (error) throw dbError("Failed to remove order khata entries", error);
}
