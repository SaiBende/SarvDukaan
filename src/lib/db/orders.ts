import "server-only";

import {
  normalizeOrderPricing,
  type OrderItemDraft,
  type OrderPricing,
} from "@/lib/orders/schemas";
import { withoutPricingQuestions } from "@/lib/orders/pricing";
import { ACTIVE_ORDER_STATUSES, assertTransition } from "@/lib/orders/state";
import type { Order, OrderItem } from "@/lib/orders/types";
import { dbError, type DbClient } from "./client";
import type { OrderItemRow, OrderRow } from "./types";

function toPendingQuestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((question): question is string => typeof question === "string");
}

function toPricingDraft(value: unknown): OrderPricing | null {
  if (value === null || value === undefined) return null;
  try {
    return normalizeOrderPricing(value);
  } catch (error) {
    console.warn("[db] ignoring invalid saved pricing draft", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

function toOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    unitPrice: row.unit_price,
    available: row.available,
    note: row.note,
  };
}

function toOrder(row: OrderRow, itemRows: OrderItemRow[]): Order {
  const items = [...itemRows]
    .sort((a, b) => a.position - b.position)
    .map(toOrderItem);

  return {
    id: row.id,
    shopId: row.shop_id,
    customerId: row.customer_id,
    status: row.status,
    deliveryCharge: row.delivery_charge,
    total: row.total,
    paymentMode: row.payment_mode,
    deliveryAddress: row.delivery_address ?? null,
    deliveryTime: row.delivery_time ?? null,
    pendingQuestions: toPendingQuestions(row.pending_questions),
    pricingDraft: toPricingDraft(row.pricing_draft),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

async function fetchOrderItems(
  db: DbClient,
  orderId: string,
): Promise<OrderItemRow[]> {
  const { data, error } = await db
    .from("order_items")
    .select("*")
    .eq("order_id", orderId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .overrideTypes<OrderItemRow[], { merge: false }>();

  if (error) throw dbError("Failed to load order items", error);
  return data ?? [];
}

async function withItems(db: DbClient, row: OrderRow): Promise<Order> {
  const items = await fetchOrderItems(db, row.id);
  return toOrder(row, items);
}

function toItemInsertRows(orderId: string, items: readonly OrderItemDraft[]) {
  return items.map((item, index) => ({
    order_id: orderId,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    note: item.note,
    position: index,
  }));
}

function logCleanupFailure(context: string, error: { message: string } | null) {
  if (error) {
    console.error(`[db] cleanup failed after ${context}`, { error: error.message });
  }
}

/** Drafts with no activity for this long are expired and a fresh order starts. */
export const DRAFT_EXPIRY_MINUTES = 60;
/** Confirmed orders nobody priced, and priced bills nobody answered, expire after this. */
export const UNPRICED_EXPIRY_HOURS = 24;

function cutoffIso(msAgo: number): string {
  return new Date(Date.now() - msAgo).toISOString();
}

async function expireOrders(
  db: DbClient,
  options: {
    statuses: readonly string[];
    cutoff: string;
    customerId?: string;
    shopId?: string;
  },
): Promise<string[]> {
  let query = db
    .from("orders")
    .update({
      status: "expired",
      pending_questions: [],
      pricing_draft: null,
    })
    .in("status", options.statuses)
    .lt("updated_at", options.cutoff);

  if (options.customerId) query = query.eq("customer_id", options.customerId);
  if (options.shopId) query = query.eq("shop_id", options.shopId);

  const { data, error } = await query
    .select("id")
    .overrideTypes<Array<Pick<OrderRow, "id">>, { merge: false }>();

  if (error) throw dbError("Failed to expire stale orders", error);
  return (data ?? []).map((row) => row.id);
}

/**
 * Expires stale drafts and unanswered confirmed/priced orders for a customer.
 * Called before reading the active order so abandoned drafts never hijack a
 * later order and old unpriced orders cannot be priced by surprise.
 */
export async function expireStaleOrdersForCustomer(
  db: DbClient,
  customerId: string,
): Promise<void> {
  const expiredDraftIds = await expireOrders(db, {
    statuses: ["draft"],
    cutoff: cutoffIso(DRAFT_EXPIRY_MINUTES * 60 * 1000),
    customerId,
  });
  const expiredPricingIds = await expireOrders(db, {
    statuses: ["confirmed", "priced"],
    cutoff: cutoffIso(UNPRICED_EXPIRY_HOURS * 60 * 60 * 1000),
    customerId,
  });

  if (expiredDraftIds.length > 0 || expiredPricingIds.length > 0) {
    console.info("[db] expired stale orders", {
      customerId,
      draftCount: expiredDraftIds.length,
      pricingCount: expiredPricingIds.length,
    });
  }
}

/** Expires confirmed/priced orders that have been waiting for over a day. */
export async function expireStaleOrdersForShop(
  db: DbClient,
  shopId: string,
): Promise<void> {
  const expiredIds = await expireOrders(db, {
    statuses: ["confirmed", "priced"],
    cutoff: cutoffIso(UNPRICED_EXPIRY_HOURS * 60 * 60 * 1000),
    shopId,
  });
  if (expiredIds.length > 0) {
    console.info("[db] expired stale shop orders", {
      shopId,
      count: expiredIds.length,
    });
  }
}

/** Latest in-progress order (draft, confirmed, priced or accepted) for a customer. */
export async function findActiveOrder(
  db: DbClient,
  customerId: string,
): Promise<Order | null> {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .eq("customer_id", customerId)
    .in("status", [...ACTIVE_ORDER_STATUSES])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<OrderRow>();

  if (error) throw dbError("Failed to load active order", error);
  if (!data) return null;
  return withItems(db, data);
}

/**
 * Confirmed orders waiting for the shopkeeper, oldest first (FIFO). The
 * shopkeeper can target a specific order with its short `#ref`.
 */
export async function findConfirmedOrdersForShop(
  db: DbClient,
  shopId: string,
): Promise<Order[]> {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .eq("shop_id", shopId)
    .eq("status", "confirmed")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(20)
    .overrideTypes<OrderRow[], { merge: false }>();

  if (error) throw dbError("Failed to load orders awaiting pricing", error);
  if (!data || data.length === 0) return [];
  return Promise.all(data.map((row) => withItems(db, row)));
}

/** Most recent completed/accepted order, used for "same as last time" reorders. */
export async function findLastReorderableOrder(
  db: DbClient,
  customerId: string,
): Promise<Order | null> {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .eq("customer_id", customerId)
    .in("status", ["accepted", "delivered"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<OrderRow>();

  if (error) throw dbError("Failed to load previous order", error);
  if (!data) return null;
  return withItems(db, data);
}

/** Cancels an active order (confirmed, accepted or priced) and clears pricing state. */
export async function cancelActiveOrder(db: DbClient, orderId: string): Promise<Order> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle<OrderRow>();

  if (loadError) throw dbError("Failed to load order to cancel", loadError);
  if (!current) throw new Error("Order not found");
  assertTransition(current.status, "cancelled");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({
      status: "cancelled",
      pending_questions: [],
      pricing_draft: null,
    })
    .eq("id", orderId)
    .eq("status", current.status)
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to cancel order", updateError);
  if (!updated) throw new Error("Order status changed while cancelling");
  return withItems(db, updated);
}

export interface UpdateOrderCheckoutInput {
  deliveryAddress?: string | null;
  paymentMode?: Order["paymentMode"];
  deliveryTime?: string | null;
}

/**
 * Updates delivery address, payment mode or delivery time on an order that is
 * already with the shopkeeper (confirmed, priced or accepted).
 */
export async function updateOrderCheckoutDetails(
  db: DbClient,
  orderId: string,
  input: UpdateOrderCheckoutInput,
): Promise<Order> {
  const updates: Record<string, unknown> = {};
  if (input.deliveryAddress !== undefined) {
    updates.delivery_address = input.deliveryAddress;
  }
  if (input.paymentMode !== undefined) {
    updates.payment_mode = input.paymentMode;
  }
  if (input.deliveryTime !== undefined) {
    updates.delivery_time = input.deliveryTime;
  }

  const { data: current, error: loadError } = await db
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle<OrderRow>();

  if (loadError) throw dbError("Failed to load order for checkout update", loadError);
  if (!current) throw new Error("Order not found");

  const allowed = new Set(["confirmed", "priced", "accepted"]);
  if (!allowed.has(current.status)) {
    throw new Error(`Order cannot be edited in status: ${current.status}`);
  }

  if (Object.keys(updates).length === 0) {
    return withItems(db, current);
  }

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update(updates)
    .eq("id", orderId)
    .eq("status", current.status)
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to update order checkout details", updateError);
  if (!updated) throw new Error("Order status changed while updating details");
  return withItems(db, updated);
}

export interface CreateDraftOrderInput {
  shopId: string;
  customerId: string;
  items: readonly OrderItemDraft[];
  pendingQuestions: readonly string[];
  deliveryAddress?: string | null;
  paymentMode?: Order["paymentMode"];
  deliveryTime?: string | null;
}

/** Creates a draft order and its items. Cleans up the order if item insertion fails. */
export async function createDraftOrder(
  db: DbClient,
  input: CreateDraftOrderInput,
): Promise<Order> {
  if (input.items.length === 0) {
    throw new Error("Cannot create a draft order without items");
  }

  const { data: orderRow, error: orderError } = await db
    .from("orders")
    .insert({
      shop_id: input.shopId,
      customer_id: input.customerId,
      status: "draft",
      pending_questions: [...input.pendingQuestions],
      delivery_address: input.deliveryAddress ?? null,
      payment_mode: input.paymentMode ?? null,
      delivery_time: input.deliveryTime ?? null,
    })
    .select("*")
    .single<OrderRow>();

  if (orderError || !orderRow) {
    throw dbError("Failed to create draft order", orderError);
  }

  const { data: itemRows, error: itemsError } = await db
    .from("order_items")
    .insert(toItemInsertRows(orderRow.id, input.items))
    .select("*")
    .overrideTypes<OrderItemRow[], { merge: false }>();

  if (itemsError || !itemRows) {
    const { error: cleanupError } = await db
      .from("orders")
      .delete()
      .eq("id", orderRow.id);
    logCleanupFailure("failed draft item insert", cleanupError);
    throw dbError("Failed to create order items", itemsError);
  }

  return toOrder(orderRow, itemRows);
}

export interface ReplaceDraftOrderItemsInput {
  orderId: string;
  items: readonly OrderItemDraft[];
  pendingQuestions: readonly string[];
  /** Omit to keep the draft's existing checkout values. */
  deliveryAddress?: string | null;
  paymentMode?: Order["paymentMode"];
  deliveryTime?: string | null;
}

/**
 * Replaces the items and pending questions of an open draft.
 * PostgREST has no multi-statement transactions, so new items are inserted
 * first and every failure path compensates by restoring the previous state.
 */
export async function replaceDraftOrderItems(
  db: DbClient,
  input: ReplaceDraftOrderItemsInput,
): Promise<Order> {
  if (input.items.length === 0) {
    throw new Error("Cannot replace draft items with an empty list");
  }

  const { data: currentOrder, error: orderError } = await db
    .from("orders")
    .select("*")
    .eq("id", input.orderId)
    .maybeSingle<OrderRow>();

  if (orderError) throw dbError("Failed to load draft order", orderError);
  if (!currentOrder) throw new Error("Draft order not found");
  if (currentOrder.status !== "draft") {
    throw new Error(`Order is no longer a draft (status: ${currentOrder.status})`);
  }

  const previousItems = await fetchOrderItems(db, input.orderId);
  const previousQuestions = toPendingQuestions(currentOrder.pending_questions);

  // 1. Insert the replacement items first so old items are never lost on failure.
  const { data: insertedItems, error: insertError } = await db
    .from("order_items")
    .insert(toItemInsertRows(input.orderId, input.items))
    .select("*")
    .overrideTypes<OrderItemRow[], { merge: false }>();

  if (insertError || !insertedItems) {
    throw dbError("Failed to update order items", insertError);
  }

  const insertedIds = insertedItems.map((row) => row.id);

  // 2. Update pending questions and checkout details while still a draft.
  const draftUpdates: Record<string, unknown> = {
    pending_questions: [...input.pendingQuestions],
  };
  if (input.deliveryAddress !== undefined) {
    draftUpdates.delivery_address = input.deliveryAddress;
  }
  if (input.paymentMode !== undefined) {
    draftUpdates.payment_mode = input.paymentMode;
  }
  if (input.deliveryTime !== undefined) {
    draftUpdates.delivery_time = input.deliveryTime;
  }

  const { data: updatedOrder, error: updateError } = await db
    .from("orders")
    .update(draftUpdates)
    .eq("id", input.orderId)
    .eq("status", "draft")
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError || !updatedOrder) {
    const { error: cleanupError } = await db
      .from("order_items")
      .delete()
      .in("id", insertedIds);
    logCleanupFailure("draft order update", cleanupError);

    if (updateError) throw dbError("Failed to update draft order", updateError);
    throw new Error("Order is no longer a draft");
  }

  // 3. Remove the previous items now that the replacement is in place.
  const previousIds = previousItems.map((row) => row.id);
  if (previousIds.length > 0) {
    const { error: deleteError } = await db
      .from("order_items")
      .delete()
      .in("id", previousIds);

    if (deleteError) {
      const { error: newItemsCleanupError } = await db
        .from("order_items")
        .delete()
        .in("id", insertedIds);
      const { error: questionsRestoreError } = await db
        .from("orders")
        .update({
          pending_questions: previousQuestions,
          delivery_address: currentOrder.delivery_address ?? null,
          payment_mode: currentOrder.payment_mode ?? null,
          delivery_time: currentOrder.delivery_time ?? null,
        })
        .eq("id", input.orderId);

      logCleanupFailure("draft item replacement", newItemsCleanupError);
      logCleanupFailure("draft item replacement", questionsRestoreError);
      throw dbError("Failed to replace draft order items", deleteError);
    }
  }

  return toOrder(updatedOrder, insertedItems);
}

/** Marks a draft as confirmed and clears any old pricing state. */
export async function confirmDraftOrder(db: DbClient, orderId: string): Promise<Order> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load draft order", loadError);
  if (!current) throw new Error("Draft order not found");
  assertTransition(current.status, "confirmed");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ status: "confirmed", pricing_draft: null })
    .eq("id", orderId)
    .eq("status", "draft")
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to confirm order", updateError);
  if (!updated) throw new Error("Order is no longer a draft");
  return withItems(db, updated);
}

/** Saves a partial shopkeeper pricing reply while the order stays confirmed. */
export async function savePricingDraft(
  db: DbClient,
  orderId: string,
  pricing: OrderPricing | null,
): Promise<void> {
  const { data, error } = await db
    .from("orders")
    .update({
      pricing_draft: pricing ? withoutPricingQuestions(pricing) : null,
    })
    .eq("id", orderId)
    .eq("status", "confirmed")
    .select("id")
    .maybeSingle<Pick<OrderRow, "id">>();

  if (error) throw dbError("Failed to save pricing draft", error);
  if (!data) throw new Error("Order is no longer awaiting pricing");
}

export interface PriceOrderItemInput {
  id: string;
  available: boolean;
  unitPrice: number | null;
  note: string | null;
}

export interface PriceOrderInput {
  orderId: string;
  items: readonly PriceOrderItemInput[];
  deliveryCharge: number;
  total: number;
}

/**
 * Saves item availability/prices and the shopkeeper's total, moving the order
 * from `confirmed` to `priced`. Item rows are updated before the status change
 * so a failure leaves the order awaiting pricing and the reply can be retried.
 */
export async function priceOrder(
  db: DbClient,
  input: PriceOrderInput,
): Promise<Order> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", input.orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load order for pricing", loadError);
  if (!current) throw new Error("Order not found");
  assertTransition(current.status, "priced");

  for (const item of input.items) {
    const { data: updatedItem, error: itemError } = await db
      .from("order_items")
      .update({
        available: item.available,
        unit_price: item.available ? item.unitPrice : null,
        note: item.note,
      })
      .eq("id", item.id)
      .eq("order_id", input.orderId)
      .select("*")
      .maybeSingle<OrderItemRow>();

    if (itemError) throw dbError("Failed to save order item pricing", itemError);
    if (!updatedItem) throw new Error("Order item not found while pricing");
  }

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({
      status: "priced",
      delivery_charge: input.deliveryCharge,
      total: input.total,
      pending_questions: [],
      pricing_draft: null,
    })
    .eq("id", input.orderId)
    .eq("status", "confirmed")
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to save order pricing", updateError);
  if (!updated) throw new Error("Order is no longer awaiting pricing");
  return withItems(db, updated);
}

/** Customer accepted the bill: priced → accepted. */
export async function acceptPricedOrder(
  db: DbClient,
  orderId: string,
): Promise<Order> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load priced order", loadError);
  if (!current) throw new Error("Order not found");
  assertTransition(current.status, "accepted");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ status: "accepted" })
    .eq("id", orderId)
    .eq("status", "priced")
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to accept priced order", updateError);
  if (!updated) throw new Error("Order is no longer awaiting total confirmation");
  return withItems(db, updated);
}

/**
 * Customer rejected the bill: priced → confirmed so the shopkeeper can
 * re-enter pricing. Previous item prices/total stay for context.
 */
export async function reopenPricedOrder(
  db: DbClient,
  orderId: string,
): Promise<Order> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load priced order", loadError);
  if (!current) throw new Error("Order not found");
  assertTransition(current.status, "confirmed");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ status: "confirmed", pricing_draft: null })
    .eq("id", orderId)
    .eq("status", "priced")
    .select("*")
    .maybeSingle<OrderRow>();

  if (updateError) throw dbError("Failed to reopen priced order", updateError);
  if (!updated) throw new Error("Order is no longer awaiting total confirmation");
  return withItems(db, updated);
}

/** Customer cancelled while viewing the bill: priced → cancelled. */
export async function cancelPricedOrder(db: DbClient, orderId: string): Promise<void> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load priced order", loadError);
  if (!current) throw new Error("Order not found");
  assertTransition(current.status, "cancelled");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ status: "cancelled", pricing_draft: null })
    .eq("id", orderId)
    .eq("status", "priced")
    .select("id")
    .maybeSingle<Pick<OrderRow, "id">>();

  if (updateError) throw dbError("Failed to cancel priced order", updateError);
  if (!updated) throw new Error("Order is no longer awaiting total confirmation");
}

/** Moves a draft to `cancelled`, clearing any pending questions. */
export async function cancelDraftOrder(db: DbClient, orderId: string): Promise<void> {
  const { data: current, error: loadError } = await db
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle<Pick<OrderRow, "status">>();

  if (loadError) throw dbError("Failed to load draft order", loadError);
  if (!current) throw new Error("Draft order not found");
  assertTransition(current.status, "cancelled");

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({ status: "cancelled", pending_questions: [] })
    .eq("id", orderId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle<Pick<OrderRow, "id">>();

  if (updateError) throw dbError("Failed to cancel draft order", updateError);
  if (!updated) throw new Error("Order is no longer a draft");
}
