import type {
  KhataEntryType,
  OrderStatus,
  PaymentMode,
  PaymentStatus,
  UdhaarStatus,
} from "@/lib/orders/types";

/** Row shapes for the tables created in supabase/migrations/0001_init_schema.sql. */

export interface ShopRow {
  id: string;
  name: string;
  phone: string;
  language: string;
  delivery_charge: number;
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  shop_id: string;
  phone: string;
  name: string | null;
  language: string;
  /** Saved default delivery address (migration 0003). */
  address?: string | null;
  /** Saved default payment preference (migration 0003). */
  preferred_payment_mode?: PaymentMode | null;
  /** When the shopkeeper last sent a khata reminder (migration 0007). */
  last_khata_reminder_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderRow {
  id: string;
  shop_id: string;
  customer_id: string;
  status: OrderStatus;
  delivery_charge: number;
  total: number | null;
  payment_mode: PaymentMode | null;
  pending_questions: string[];
  /** Saved partial shopkeeper pricing reply (migration 0002). */
  pricing_draft?: unknown;
  /** Delivery address snapshot (migration 0003). */
  delivery_address?: string | null;
  /** Requested delivery time as stated by the customer (migration 0003). */
  delivery_time?: string | null;
  /** Delivery completion time (migration 0005). */
  delivered_at?: string | null;
  /** Recorded payment outcome (migration 0005). */
  payment_status?: PaymentStatus;
  /** When payment was recorded (migration 0005). */
  payment_recorded_at?: string | null;
  /** Udhaar approval state (migration 0005). */
  udhaar_status?: UdhaarStatus | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  unit_price: number | null;
  available: boolean | null;
  note: string | null;
  /** Replacement offered by the shopkeeper when unavailable (migration 0006). */
  substitute?: string | null;
  position: number;
  created_at: string;
}

export interface KhataEntryRow {
  id: string;
  customer_id: string;
  order_id: string | null;
  amount: number;
  type: KhataEntryType;
  note: string | null;
  created_at: string;
}
