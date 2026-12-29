import "server-only";

import { calculateKhataBalance } from "@/lib/orders/khata";
import type { KhataEntry, KhataEntryType } from "@/lib/orders/types";
import { dbError, isUniqueViolation, type DbClient } from "./client";
import type { CustomerRow, KhataEntryRow } from "./types";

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

export interface ShopKhataAccount {
  customerId: string;
  name: string | null;
  phone: string;
  language: string;
  /** Positive outstanding amount owed to the shop. */
  balance: number;
  entryCount: number;
  lastActivityAt: string | null;
  lastRemindedAt: string | null;
}

export interface ShopKhataSummary {
  /** Customers with a positive outstanding balance, largest first. */
  accounts: ShopKhataAccount[];
  totalOutstanding: number;
}

type ShopCustomerRow = Pick<
  CustomerRow,
  "id" | "name" | "phone" | "language" | "last_khata_reminder_at"
>;
type KhataTotalsRow = Pick<
  KhataEntryRow,
  "id" | "customer_id" | "type" | "amount" | "created_at"
>;

/**
 * Shop-wide khata report: per-customer outstanding balances and total pending
 * udhaar. Pages through customers and entries so reports stay accurate beyond
 * PostgREST's default row cap.
 */
export async function getShopKhataSummary(
  db: DbClient,
  shopId: string,
): Promise<ShopKhataSummary> {
  const pageSize = 1000;
  const customers: ShopCustomerRow[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db
      .from("customers")
      .select("id, name, phone, language, last_khata_reminder_at")
      .eq("shop_id", shopId)
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1)
      .overrideTypes<ShopCustomerRow[], { merge: false }>();
    if (error) throw dbError("Failed to load customers for khata summary", error);
    const rows = data ?? [];
    customers.push(...rows);
    if (rows.length < pageSize) break;
  }

  const stats = new Map<
    string,
    { balance: number; entryCount: number; lastActivityAt: string | null }
  >();
  const chunkSize = 100;

  for (let start = 0; start < customers.length; start += chunkSize) {
    const ids = customers
      .slice(start, start + chunkSize)
      .map((customer) => customer.id);

    for (let from = 0; ; from += pageSize) {
      const { data, error } = await db
        .from("khata_entries")
        .select("id, customer_id, type, amount, created_at")
        .in("customer_id", ids)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1)
        .overrideTypes<KhataTotalsRow[], { merge: false }>();
      if (error) {
        throw dbError("Failed to load khata entries for summary", error);
      }
      const rows = data ?? [];
      for (const row of rows) {
        const current = stats.get(row.customer_id) ?? {
          balance: 0,
          entryCount: 0,
          lastActivityAt: null,
        };
        current.balance +=
          row.type === "udhaar" ? Number(row.amount) : -Number(row.amount);
        current.entryCount += 1;
        if (row.created_at) current.lastActivityAt = row.created_at;
        stats.set(row.customer_id, current);
      }
      if (rows.length < pageSize) break;
    }
  }

  const accounts: ShopKhataAccount[] = customers
    .map((customer) => {
      const stat = stats.get(customer.id);
      return {
        customerId: customer.id,
        name: customer.name ?? null,
        phone: customer.phone,
        language: customer.language,
        balance: Math.round((stat?.balance ?? 0) * 100) / 100,
        entryCount: stat?.entryCount ?? 0,
        lastActivityAt: stat?.lastActivityAt ?? null,
        lastRemindedAt: customer.last_khata_reminder_at ?? null,
      };
    })
    .filter((account) => account.balance > 0)
    .sort(
      (a, b) =>
        b.balance - a.balance || a.customerId.localeCompare(b.customerId),
    );

  const totalOutstanding =
    Math.round(
      accounts.reduce((sum, account) => sum + account.balance, 0) * 100,
    ) / 100;

  return { accounts, totalOutstanding };
}

/** Most recent khata entries for a customer, newest first. */
export async function listRecentKhataEntries(
  db: DbClient,
  customerId: string,
  limit = 10,
): Promise<KhataEntry[]> {
  const bounded = Math.max(1, Math.min(limit, 50));
  const { data, error } = await db
    .from("khata_entries")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(bounded)
    .overrideTypes<KhataEntryRow[], { merge: false }>();
  if (error) throw dbError("Failed to load recent khata entries", error);
  return (data ?? []).map(toKhataEntry);
}

/** Records that the shopkeeper sent this customer a khata reminder (migration 0007). */
export async function markCustomerKhataReminded(
  db: DbClient,
  customerId: string,
): Promise<void> {
  const { error } = await db
    .from("customers")
    .update({ last_khata_reminder_at: new Date().toISOString() })
    .eq("id", customerId);
  if (error) throw dbError("Failed to record khata reminder", error);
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
