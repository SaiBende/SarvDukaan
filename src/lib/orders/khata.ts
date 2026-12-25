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
