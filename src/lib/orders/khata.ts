import type { KhataEntry } from "./types";

/**
 * Running khata balance: total udhaar given minus total payments made.
 * A positive balance means the customer owes the shop.
 */
export function calculateKhataBalance(
  entries: readonly Pick<KhataEntry, "type" | "amount">[],
): number {
  const balance = entries.reduce((total, entry) => {
    return entry.type === "udhaar" ? total + entry.amount : total - entry.amount;
  }, 0);

  return Math.round(balance * 100) / 100;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats an ISO timestamp as a short Indian-time date such as "29 Dec".
 * Returns an empty string for missing or invalid timestamps so builders never
 * leak "Invalid Date" into messages.
 */
export function formatKhataDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "";
  const ist = new Date(timestamp + IST_OFFSET_MS);
  return `${ist.getUTCDate()} ${SHORT_MONTHS[ist.getUTCMonth()]}`;
}
