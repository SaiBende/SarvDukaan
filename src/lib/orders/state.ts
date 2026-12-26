import { ORDER_STATUSES, type OrderStatus } from "./types";

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ["confirmed", "cancelled", "expired"],
  confirmed: ["priced", "cancelled", "expired"],
  // A priced order can go back to `confirmed` when the customer rejects the
  // total and the shopkeeper needs to re-enter pricing.
  priced: ["accepted", "confirmed", "cancelled", "expired"],
  accepted: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
  expired: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

export function isTerminalStatus(status: OrderStatus): boolean {
  return ORDER_TRANSITIONS[status].length === 0;
}

/** Orders still in progress (everything except delivered, cancelled and expired). */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = ORDER_STATUSES.filter(
  (status) => !isTerminalStatus(status),
);

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid order transition: ${from} → ${to}`);
  }
}
