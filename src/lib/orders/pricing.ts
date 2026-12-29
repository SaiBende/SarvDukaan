import {
  roundMoney,
  type OrderItemPricing,
  type OrderPricing,
} from "./schemas";
import type { OrderItem } from "./types";

export type PricingIssue =
  | { kind: "availability"; itemName: string }
  | { kind: "total_missing" }
  | { kind: "total_mismatch"; computedTotal: number; statedTotal: number };

export interface ResolvedPricingItem {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  available: boolean;
  unitPrice: number | null;
  lineTotal: number | null;
  note: string | null;
  substitute: string | null;
}

export interface ResolvedOrderPricing {
  items: ResolvedPricingItem[];
  subtotal: number | null;
  deliveryCharge: number;
  total: number;
}

export type PricingResolution =
  | { ok: true; pricing: ResolvedOrderPricing }
  | { ok: false; issues: PricingIssue[]; unclear: string[] };

/**
 * Merges a new pricing extraction with a saved partial reply. New non-null
 * values win; old values fill gaps so a follow-up message like "total 250"
 * keeps availability and prices from earlier shopkeeper messages.
 */
export function mergeOrderPricing(
  previous: OrderPricing | null,
  latest: OrderPricing,
): OrderPricing {
  if (!previous) return latest;

  const byPosition = new Map<number, OrderItemPricing>();
  for (const item of previous.items) byPosition.set(item.position, item);

  for (const item of latest.items) {
    const old = byPosition.get(item.position);
    const available = item.available ?? old?.available ?? null;
    // When availability flips (e.g. out of stock -> available) and the new
    // reply has no note, drop the old qualifier so it cannot go stale.
    const availabilityChanged =
      item.available !== null &&
      old?.available != null &&
      item.available !== old.available;
    byPosition.set(item.position, {
      position: item.position,
      available,
      unitPrice:
        available === false
          ? null
          : (item.unitPrice ?? old?.unitPrice ?? null),
      note: item.note ?? (availabilityChanged ? null : (old?.note ?? null)),
      // A substitute only makes sense while the original item is unavailable.
      substitute:
        available === false
          ? ((item.substitute ??
            (availabilityChanged ? null : (old?.substitute ?? null))) ?? null)
          : null,
    });
  }

  return {
    items: [...byPosition.values()].sort((a, b) => a.position - b.position),
    deliveryCharge: latest.deliveryCharge ?? previous.deliveryCharge ?? null,
    total: latest.total ?? previous.total ?? null,
    unclear: latest.unclear,
  };
}

export function hasPricingData(pricing: OrderPricing): boolean {
  return (
    pricing.items.some(
      (item) =>
        item.available !== null ||
        item.unitPrice !== null ||
        item.note !== null ||
        Boolean(item.substitute),
    ) ||
    pricing.deliveryCharge !== null ||
    pricing.total !== null
  );
}

/** Strips transient model questions before saving a partial pricing draft. */
export function withoutPricingQuestions(pricing: OrderPricing): OrderPricing {
  return { ...pricing, unclear: [] };
}

/**
 * Turns an extracted shopkeeper reply into a complete bill or a list of
 * questions. Total must be stated by the shopkeeper (never invented); an
 * unstated delivery charge is derived from total minus priced items so it is
 * always shown explicitly to the customer.
 */
export function resolveOrderPricing(
  pricing: OrderPricing,
  orderItems: readonly OrderItem[],
  previousDeliveryCharge: number | null = null,
): PricingResolution {
  const entriesByPosition = new Map<number, OrderItemPricing>();
  for (const entry of pricing.items) entriesByPosition.set(entry.position, entry);

  const issues: PricingIssue[] = [];
  const resolvedItems: ResolvedPricingItem[] = orderItems.map((item, position) => {
    const entry = entriesByPosition.get(position);
    const available = entry?.available ?? null;
    if (available === null) {
      issues.push({ kind: "availability", itemName: item.name });
    }

    let unitPrice = available === true ? (entry?.unitPrice ?? null) : null;
    // On a re-price, keep the previous per-unit price when the shopkeeper's
    // new message only changes the total and the model omits unchanged fields.
    if (
      available === true &&
      unitPrice === null &&
      item.available === true &&
      item.unitPrice !== null
    ) {
      unitPrice = item.unitPrice;
    }

    return {
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      available: available === true,
      unitPrice,
      lineTotal:
        available === true && unitPrice !== null && item.quantity !== null
          ? roundMoney(unitPrice * item.quantity)
          : null,
      note: entry?.note ?? null,
      substitute:
        available === false && entry?.substitute
          ? entry.substitute
          : null,
    };
  });

  const hasUnknownAvailability = issues.some((issue) => issue.kind === "availability");
  const canComputeSubtotal =
    !hasUnknownAvailability &&
    resolvedItems.every((item) => !item.available || item.lineTotal !== null);
  const subtotal = canComputeSubtotal
    ? roundMoney(
        resolvedItems.reduce(
          (sum, item) => sum + (item.available ? (item.lineTotal ?? 0) : 0),
          0,
        ),
      )
    : null;

  // Preserve a previously agreed delivery charge when the shopkeeper's reprice
  // message only changes the total/item prices. In that case a mismatch is
  // surfaced for correction instead of silently deriving a different charge.
  let deliveryCharge = pricing.deliveryCharge ?? previousDeliveryCharge;
  const statedTotal = pricing.total;

  if (statedTotal === null) {
    issues.push({ kind: "total_missing" });
  } else if (!hasUnknownAvailability && subtotal !== null) {
    if (deliveryCharge !== null) {
      const computedTotal = roundMoney(subtotal + deliveryCharge);
      if (Math.abs(computedTotal - statedTotal) > 0.01) {
        issues.push({
          kind: "total_mismatch",
          computedTotal,
          statedTotal,
        });
      }
    } else if (statedTotal + 0.005 < subtotal) {
      issues.push({
        kind: "total_mismatch",
        computedTotal: subtotal,
        statedTotal,
      });
    } else {
      deliveryCharge = roundMoney(statedTotal - subtotal);
    }
  }

  if (issues.length > 0 || pricing.unclear.length > 0 || statedTotal === null) {
    return { ok: false, issues, unclear: [...pricing.unclear] };
  }

  return {
    ok: true,
    pricing: {
      items: resolvedItems,
      subtotal,
      deliveryCharge: deliveryCharge ?? 0,
      total: statedTotal,
    },
  };
}
