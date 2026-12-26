import { z } from "zod";

export const orderItemDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe("Item name as the customer said it, keeping brand names intact"),
  quantity: z
    .number()
    .positive()
    .max(99_999_999)
    .nullable()
    .describe("Normalised numeric quantity, or null when not stated or unclear"),
  unit: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .nullable()
    .describe("Normalised unit such as kg, g, litre, ml, packet, piece; null when unclear"),
  note: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .nullable()
    .describe("Optional qualifier or ambiguity about this item"),
});

export const orderDraftSchema = z.object({
  items: z.array(orderItemDraftSchema).max(100),
  unclear: z
    .array(z.string().trim().max(500))
    .max(20)
    .describe("Short clarifying questions for unclear items or quantities"),
});

export type OrderItemDraft = z.infer<typeof orderItemDraftSchema>;
export type OrderDraft = z.infer<typeof orderDraftSchema>;

export const orderItemPricingSchema = z.object({
  position: z
    .number()
    .int()
    .min(0)
    .max(999)
    .describe("Zero-based position of the order item being priced"),
  available: z
    .boolean()
    .nullable()
    .describe("Whether the shopkeeper has the item, or null when not stated"),
  unitPrice: z
    .number()
    .nonnegative()
    .max(99_999_999)
    .nullable()
    .describe("Price in rupees for one unit of the item, or null when not stated"),
  note: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .nullable()
    .describe("Optional qualifier such as out-of-stock reason or substitute"),
});

export const orderPricingSchema = z.object({
  items: z.array(orderItemPricingSchema).max(200),
  deliveryCharge: z
    .number()
    .nonnegative()
    .max(99_999_999)
    .nullable()
    .describe("Delivery charge in rupees, or null when not stated"),
  total: z
    .number()
    .nonnegative()
    .max(99_999_999)
    .nullable()
    .describe("Final total in rupees stated by the shopkeeper, or null when not stated"),
  unclear: z
    .array(z.string().trim().max(500))
    .max(20)
    .describe("Short questions for missing or ambiguous pricing details"),
});

export type OrderItemPricing = z.infer<typeof orderItemPricingSchema>;
export type OrderPricing = z.infer<typeof orderPricingSchema>;

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Thrown when the model output is not valid JSON in the expected pricing shape. */
export class OrderPricingFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderPricingFormatError";
  }
}

/** Thrown when the model output is not valid JSON in the expected draft shape. */
export class OrderDraftFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderDraftFormatError";
  }
}

function normalizeOptionalText(value: unknown, lowerCase = false): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return value;

  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return lowerCase ? trimmed.toLowerCase() : trimmed;
}

/**
 * Cleans and validates raw model output into an OrderDraft.
 * Trims text, normalises empty optional fields to null, lowercases units and
 * rounds quantities to two decimals (the precision stored in the database).
 */
export function normalizeOrderDraft(input: unknown): OrderDraft {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new OrderDraftFormatError("Order extraction output must be a JSON object");
  }

  const record = input as Record<string, unknown>;

  const items = Array.isArray(record.items)
    ? record.items.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return item;
        const raw = item as Record<string, unknown>;
        const quantity =
          typeof raw.quantity === "number" && Number.isFinite(raw.quantity)
            ? Math.round(raw.quantity * 100) / 100
            : raw.quantity;

        return {
          ...raw,
          name: typeof raw.name === "string" ? raw.name.trim() : raw.name,
          quantity,
          unit: normalizeOptionalText(raw.unit, true),
          note: normalizeOptionalText(raw.note),
        };
      })
    : record.items;

  const unclear = Array.isArray(record.unclear)
    ? record.unclear.map((question) =>
        typeof question === "string" ? question.trim() : question,
      )
    : record.unclear;

  const parsed = orderDraftSchema.parse({
    ...record,
    items,
    unclear,
  });

  return {
    items: parsed.items,
    unclear: Array.from(new Set(parsed.unclear.filter((question) => question.length > 0))),
  };
}

/** Parses the assistant's text response, tolerating a fenced ```json block. */
export function parseOrderDraftJson(raw: string): OrderDraft {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    throw new OrderDraftFormatError("Sarvam 105B returned invalid JSON for order extraction");
  }

  return normalizeOrderDraft(value);
}

/**
 * Cleans and validates raw model output into an OrderPricing object.
 * Trims text, normalises empty optional fields to null, rounds money to two
 * decimals and dedupes clarifying questions.
 */
export function normalizeOrderPricing(input: unknown): OrderPricing {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new OrderPricingFormatError("Order pricing output must be a JSON object");
  }

  const record = input as Record<string, unknown>;

  const items = Array.isArray(record.items)
    ? record.items.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return item;
        const raw = item as Record<string, unknown>;
        return {
          ...raw,
          available: raw.available ?? null,
          unitPrice:
            raw.unitPrice === null || raw.unitPrice === undefined
              ? null
              : typeof raw.unitPrice === "number" && Number.isFinite(raw.unitPrice)
                ? roundMoney(raw.unitPrice)
                : raw.unitPrice,
          note: normalizeOptionalText(raw.note),
        };
      })
    : record.items;

  const deliveryCharge =
    record.deliveryCharge === null || record.deliveryCharge === undefined
      ? null
      : typeof record.deliveryCharge === "number" && Number.isFinite(record.deliveryCharge)
        ? roundMoney(record.deliveryCharge)
        : record.deliveryCharge;
  const total =
    record.total === null || record.total === undefined
      ? null
      : typeof record.total === "number" && Number.isFinite(record.total)
        ? roundMoney(record.total)
        : record.total;

  const unclear = Array.isArray(record.unclear)
    ? record.unclear.map((question) =>
        typeof question === "string" ? question.trim() : question,
      )
    : record.unclear;

  const parsed = orderPricingSchema.parse({
    ...record,
    items,
    deliveryCharge,
    total,
    unclear,
  });

  return {
    items: parsed.items,
    deliveryCharge: parsed.deliveryCharge,
    total: parsed.total,
    unclear: Array.from(new Set(parsed.unclear.filter((question) => question.length > 0))),
  };
}

/** Parses the pricing model response, tolerating a fenced ```json block. */
export function parseOrderPricingJson(raw: string): OrderPricing {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    throw new OrderPricingFormatError("Sarvam 105B returned invalid JSON for order pricing");
  }

  return normalizeOrderPricing(value);
}
