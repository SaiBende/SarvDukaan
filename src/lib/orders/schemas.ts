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
