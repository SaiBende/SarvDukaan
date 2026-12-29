import { z } from "zod";
import {
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_DELIVERY_TIME_LENGTH,
  MAX_ORDER_ITEM_NAME_LENGTH,
  MAX_ORDER_ITEMS,
  MAX_ORDER_NOTE_LENGTH,
  MAX_ORDER_QUESTION_LENGTH,
  MAX_ORDER_QUESTIONS,
  MAX_ORDER_UNIT_LENGTH,
  MAX_PRICE_VALUE,
  MAX_SCHEMA_QUANTITY,
} from "@/lib/orders/limits";
import { truncateText } from "@/lib/privacy";

export const orderItemDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_ITEM_NAME_LENGTH)
    .describe("Item name as the customer said it, keeping brand names intact"),
  quantity: z
    .number()
    .positive()
    .max(MAX_SCHEMA_QUANTITY)
    .nullable()
    .describe("Normalised numeric quantity, or null when not stated or unclear"),
  unit: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_UNIT_LENGTH)
    .nullable()
    .describe("Normalised unit such as kg, g, litre, ml, packet, piece; null when unclear"),
  note: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_NOTE_LENGTH)
    .nullable()
    .describe("Optional qualifier or ambiguity about this item"),
});

export const paymentModeSchema = z.enum(["cash", "upi", "udhaar"]);

export const orderDraftSchema = z.object({
  items: z.array(orderItemDraftSchema).max(MAX_ORDER_ITEMS),
  unclear: z
    .array(z.string().trim().max(MAX_ORDER_QUESTION_LENGTH))
    .max(MAX_ORDER_QUESTIONS)
    .describe("Short clarifying questions for unclear items or quantities"),
  deliveryAddress: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_ADDRESS_LENGTH)
    .nullable()
    .default(null)
    .describe("Full delivery address stated by the customer, or null"),
  paymentMode: paymentModeSchema
    .nullable()
    .default(null)
    .describe("Payment preference: cash (COD), upi (pay now) or udhaar (pay later)"),
  deliveryTime: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_DELIVERY_TIME_LENGTH)
    .nullable()
    .default(null)
    .describe("Requested delivery time stated by the customer, or null"),
});

export type OrderItemDraft = z.infer<typeof orderItemDraftSchema>;
export type OrderDraft = z.infer<typeof orderDraftSchema>;
export type DraftPaymentMode = z.infer<typeof paymentModeSchema>;

export const orderItemPricingSchema = z.object({
  position: z
    .number()
    .int()
    .min(0)
    .max(MAX_ORDER_ITEMS - 1)
    .describe("Zero-based position of the order item being priced"),
  available: z
    .boolean()
    .nullable()
    .describe("Whether the shopkeeper has the item, or null when not stated"),
  unitPrice: z
    .number()
    .nonnegative()
    .max(MAX_PRICE_VALUE)
    .nullable()
    .describe("Price in rupees for one unit of the item, or null when not stated"),
  note: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_NOTE_LENGTH)
    .nullable()
    .describe("Optional qualifier such as out-of-stock reason"),
  substitute: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ORDER_NOTE_LENGTH)
    .nullable()
    .default(null)
    .describe("Replacement item proposed by the shopkeeper when the item is unavailable"),
});

export const orderPricingSchema = z.object({
  items: z.array(orderItemPricingSchema).max(MAX_ORDER_ITEMS),
  deliveryCharge: z
    .number()
    .nonnegative()
    .max(MAX_PRICE_VALUE)
    .nullable()
    .describe("Delivery charge in rupees, or null when not stated"),
  total: z
    .number()
    .nonnegative()
    .max(MAX_PRICE_VALUE)
    .nullable()
    .describe("Final total in rupees stated by the shopkeeper, or null when not stated"),
  unclear: z
    .array(z.string().trim().max(MAX_ORDER_QUESTION_LENGTH))
    .max(MAX_ORDER_QUESTIONS)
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

/**
 * Thrown when extraction finds more items than a single order can hold.
 * This is a user-facing limit, not a model formatting error, so callers reply
 * with a friendly 25-item message instead of retrying the extraction call.
 */
export class OrderTooManyItemsError extends Error {
  readonly itemCount: number;
  readonly maxItems: number;

  constructor(itemCount: number, maxItems: number) {
    super(`Order has ${itemCount} items; maximum is ${maxItems}`);
    this.name = "OrderTooManyItemsError";
    this.itemCount = itemCount;
    this.maxItems = maxItems;
  }
}

function normalizeOptionalText(value: unknown, lowerCase = false): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return value;

  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return lowerCase ? trimmed.toLowerCase() : trimmed;
}

const PAYMENT_NEGATIONS = new Set([
  "nahi",
  "nahin",
  "nhi",
  "na",
  "mat",
  "bina",
  "no",
  "not",
  "never",
  "without",
  "dont",
  "cancel",
  "नहीं",
  "ना",
  "नको",
  "नाही",
  "मत",
  "बिना",
]);

const PAYMENT_KEYWORDS: ReadonlyArray<{
  mode: DraftPaymentMode;
  tokens: readonly string[];
}> = [
  { mode: "cash", tokens: ["cod"] },
  { mode: "cash", tokens: ["cash"] },
  { mode: "cash", tokens: ["ondelivery"] },
  { mode: "cash", tokens: ["cashondelivery"] },
  { mode: "cash", tokens: ["payondelivery"] },
  { mode: "cash", tokens: ["on", "delivery"] },
  { mode: "cash", tokens: ["नकद"] },
  { mode: "cash", tokens: ["कैश"] },
  { mode: "udhaar", tokens: ["udhaar"] },
  { mode: "udhaar", tokens: ["udhar"] },
  { mode: "udhaar", tokens: ["udhari"] },
  { mode: "udhaar", tokens: ["khata"] },
  { mode: "udhaar", tokens: ["khatha"] },
  { mode: "udhaar", tokens: ["khatabook"] },
  { mode: "udhaar", tokens: ["paylater"] },
  { mode: "udhaar", tokens: ["pay", "later"] },
  { mode: "udhaar", tokens: ["baadme"] },
  { mode: "udhaar", tokens: ["baadmein"] },
  { mode: "udhaar", tokens: ["baad", "me"] },
  { mode: "udhaar", tokens: ["baad", "mein"] },
  { mode: "udhaar", tokens: ["उधार"] },
  { mode: "udhaar", tokens: ["उधारी"] },
  { mode: "udhaar", tokens: ["खाता"] },
  { mode: "udhaar", tokens: ["खाते"] },
  { mode: "upi", tokens: ["upi"] },
  { mode: "upi", tokens: ["paynow"] },
  { mode: "upi", tokens: ["pay", "now"] },
  { mode: "upi", tokens: ["paybefore"] },
  { mode: "upi", tokens: ["pay", "before"] },
  { mode: "upi", tokens: ["prepaid"] },
  { mode: "upi", tokens: ["gpay"] },
  { mode: "upi", tokens: ["g", "pay"] },
  { mode: "upi", tokens: ["googlepay"] },
  { mode: "upi", tokens: ["google", "pay"] },
  { mode: "upi", tokens: ["phonepe"] },
  { mode: "upi", tokens: ["phone", "pe"] },
  { mode: "upi", tokens: ["paytm"] },
  { mode: "upi", tokens: ["scan"] },
  { mode: "upi", tokens: ["qr"] },
  { mode: "upi", tokens: ["online"] },
  { mode: "upi", tokens: ["onlinepay"] },
  { mode: "upi", tokens: ["onlinepayment"] },
  { mode: "upi", tokens: ["payonline"] },
  { mode: "upi", tokens: ["pay", "online"] },
  { mode: "upi", tokens: ["online", "pay"] },
  { mode: "upi", tokens: ["online", "payment"] },
  { mode: "upi", tokens: ["यूपीआई"] },
];

interface PaymentKeywordMatch {
  mode: DraftPaymentMode;
  start: number;
  end: number;
}

function tokenizePaymentClauses(value: string): string[][] {
  return value
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[,.!?;:\n/|]+/u)
    .map((clause) => clause.match(/[a-z0-9]+|[\u0900-\u097F]+/gu) ?? [])
    .filter((tokens) => tokens.length > 0);
}

function findPaymentKeywordMatches(tokens: readonly string[]): PaymentKeywordMatch[] {
  const matches: PaymentKeywordMatch[] = [];
  for (const keyword of PAYMENT_KEYWORDS) {
    for (
      let start = 0;
      start + keyword.tokens.length <= tokens.length;
      start += 1
    ) {
      let matchesSequence = true;
      for (let index = 0; index < keyword.tokens.length; index += 1) {
        if (tokens[start + index] !== keyword.tokens[index]) {
          matchesSequence = false;
          break;
        }
      }
      if (matchesSequence) {
        matches.push({
          mode: keyword.mode,
          start,
          end: start + keyword.tokens.length - 1,
        });
      }
    }
  }
  return matches;
}

function isNegatedPaymentMatch(
  tokens: readonly string[],
  match: PaymentKeywordMatch,
  covered: ReadonlySet<number>,
): boolean {
  const after = tokens[match.end + 1];
  if (after && PAYMENT_NEGATIONS.has(after)) return true;

  const before = tokens[match.start - 1];
  if (!before || !PAYMENT_NEGATIONS.has(before)) return false;

  // "khata nahi upi": the negation belongs to the earlier keyword, so UPI is
  // still a positive choice. Only treat a leading negation as negating this
  // keyword when no earlier payment keyword is nearby in the same clause.
  for (let index = match.start - 2; index >= 0 && index >= match.start - 4; index -= 1) {
    if (covered.has(index)) return false;
  }
  return true;
}

/**
 * Maps common ways customers say payment preferences to the stored modes.
 * COD -> cash, UPI/pay now/pay before -> upi, udhaar/khata/pay later -> udhaar.
 * Negated mentions are ignored so phrases like "khata nahi, UPI" or
 * "cash nahi, UPI" resolve to UPI instead of the rejected mode. Card payments
 * and vague timing words ("after", "before", "later") return null so they
 * cannot silently become udhaar/UPI.
 */
export function normalizePaymentMode(value: unknown): DraftPaymentMode | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;

  const lowered = value.toLowerCase();
  const compact = lowered.replace(/[^a-z0-9]/g, "");
  if (
    compact.includes("card") ||
    compact.includes("visa") ||
    compact.includes("master") ||
    /कार्ड|क्रेडिट|डेबिट/u.test(lowered)
  ) {
    return null;
  }

  const positiveModes = new Set<DraftPaymentMode>();
  for (const tokens of tokenizePaymentClauses(lowered)) {
    const matches = findPaymentKeywordMatches(tokens);
    if (matches.length === 0) continue;
    const covered = new Set<number>();
    for (const match of matches) {
      for (let index = match.start; index <= match.end; index += 1) {
        covered.add(index);
      }
    }
    for (const match of matches) {
      if (!isNegatedPaymentMatch(tokens, match, covered)) {
        positiveModes.add(match.mode);
      }
    }
  }

  if (positiveModes.has("cash")) return "cash";
  if (positiveModes.has("udhaar")) return "udhaar";
  if (positiveModes.has("upi")) return "upi";
  return null;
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

  if (Array.isArray(record.items) && record.items.length > MAX_ORDER_ITEMS) {
    throw new OrderTooManyItemsError(record.items.length, MAX_ORDER_ITEMS);
  }

  const items = Array.isArray(record.items)
    ? record.items.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return item;
        const raw = item as Record<string, unknown>;
        const quantity =
          typeof raw.quantity === "number" && Number.isFinite(raw.quantity)
            ? Math.round(raw.quantity * 100) / 100
            : raw.quantity;
        const name =
          typeof raw.name === "string"
            ? truncateText(raw.name.trim(), MAX_ORDER_ITEM_NAME_LENGTH)
            : raw.name;
        const note = normalizeOptionalText(raw.note);

        return {
          ...raw,
          name,
          quantity,
          unit: normalizeOptionalText(raw.unit, true),
          note:
            typeof note === "string"
              ? truncateText(note, MAX_ORDER_NOTE_LENGTH)
              : note,
        };
      })
    : record.items;

  const unclear = Array.isArray(record.unclear)
    ? record.unclear
        .slice(0, MAX_ORDER_QUESTIONS)
        .map((question) =>
          typeof question === "string"
            ? truncateText(question.trim(), MAX_ORDER_QUESTION_LENGTH)
            : question,
        )
    : record.unclear;

  const rawAddress = normalizeOptionalText(record.deliveryAddress);
  const rawDeliveryTime = normalizeOptionalText(record.deliveryTime);
  const parsed = orderDraftSchema.parse({
    ...record,
    items,
    unclear,
    deliveryAddress:
      typeof rawAddress === "string"
        ? truncateText(rawAddress, MAX_ORDER_ADDRESS_LENGTH)
        : rawAddress,
    paymentMode: normalizePaymentMode(record.paymentMode),
    deliveryTime:
      typeof rawDeliveryTime === "string"
        ? truncateText(rawDeliveryTime, MAX_ORDER_DELIVERY_TIME_LENGTH)
        : rawDeliveryTime,
  });

  return {
    items: parsed.items,
    unclear: Array.from(new Set(parsed.unclear.filter((question) => question.length > 0))),
    deliveryAddress: parsed.deliveryAddress,
    paymentMode: parsed.paymentMode,
    deliveryTime: parsed.deliveryTime,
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
        const note = normalizeOptionalText(raw.note);
        const substitute = normalizeOptionalText(raw.substitute);
        return {
          ...raw,
          available: raw.available ?? null,
          unitPrice:
            raw.unitPrice === null || raw.unitPrice === undefined
              ? null
              : typeof raw.unitPrice === "number" && Number.isFinite(raw.unitPrice)
                ? roundMoney(raw.unitPrice)
                : raw.unitPrice,
          note:
            typeof note === "string"
              ? truncateText(note, MAX_ORDER_NOTE_LENGTH)
              : note,
          substitute:
            raw.available === true
              ? null
              : typeof substitute === "string"
                ? truncateText(substitute, MAX_ORDER_NOTE_LENGTH)
                : substitute,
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
    ? record.unclear
        .slice(0, MAX_ORDER_QUESTIONS)
        .map((question) =>
          typeof question === "string"
            ? truncateText(question.trim(), MAX_ORDER_QUESTION_LENGTH)
            : question,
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
