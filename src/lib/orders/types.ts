import type { OrderPricing } from "./schemas";

export const ORDER_STATUSES = [
  "draft",
  "confirmed",
  "priced",
  "accepted",
  "delivered",
  "cancelled",
  "expired",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_MODES = ["cash", "upi", "udhaar"] as const;

export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAYMENT_STATUSES = ["pending", "paid", "udhaar"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const UDHAAR_STATUSES = ["pending", "approved", "rejected"] as const;

export type UdhaarStatus = (typeof UDHAAR_STATUSES)[number];

export const KHATA_ENTRY_TYPES = ["udhaar", "payment"] as const;

export type KhataEntryType = (typeof KHATA_ENTRY_TYPES)[number];

export interface OrderItem {
  id: string;
  orderId: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  available: boolean | null;
  note: string | null;
  /** Replacement item proposed by the shopkeeper when this item is unavailable. */
  substitute: string | null;
}

export interface Order {
  id: string;
  shopId: string;
  customerId: string;
  status: OrderStatus;
  deliveryCharge: number;
  total: number | null;
  paymentMode: PaymentMode | null;
  /** Where this order should be delivered (snapshot from the customer). */
  deliveryAddress: string | null;
  /** Requested delivery time as stated by the customer, if any. */
  deliveryTime: string | null;
  /** Clarifying questions the bot is still waiting on for this draft. */
  pendingQuestions: string[];
  /** Partial shopkeeper pricing reply saved while waiting for missing details. */
  pricingDraft: OrderPricing | null;
  /** When the shopkeeper marked the order delivered (migration 0005). */
  deliveredAt: string | null;
  /** What actually happened with payment (migration 0005). */
  paymentStatus: PaymentStatus;
  /** When cash/UPI/khata settlement was recorded (migration 0005). */
  paymentRecordedAt: string | null;
  /** Udhaar approval state for udhaar orders (migration 0005). */
  udhaarStatus: UdhaarStatus | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface KhataEntry {
  id: string;
  customerId: string;
  orderId: string | null;
  amount: number;
  type: KhataEntryType;
  note: string | null;
  createdAt: string;
}
