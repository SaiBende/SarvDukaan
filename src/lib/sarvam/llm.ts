import "server-only";

import type { SarvamAI } from "sarvamai";
import { getSarvamClient, SARVAM_MODELS } from "./client";
import {
  OrderDraftFormatError,
  OrderPricingFormatError,
  parseOrderDraftJson,
  parseOrderPricingJson,
  type OrderDraft,
  type OrderPricing,
} from "@/lib/orders/schemas";

const ORDER_DRAFT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "unclear"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "quantity", "unit", "note"],
        properties: {
          name: { type: "string", description: "Item name as the customer said it" },
          quantity: {
            type: ["number", "null"],
            description: "Normalised numeric quantity, or null when unclear",
          },
          unit: {
            type: ["string", "null"],
            description: "Normalised unit (kg, g, litre, ml, packet, piece) or null",
          },
          note: {
            type: ["string", "null"],
            description: "Any qualifier or ambiguity about this item",
          },
        },
      },
    },
    unclear: {
      type: "array",
      items: { type: "string" },
      description:
        "One short clarifying question per unclear item or quantity; empty when the order is clear",
    },
  },
} as const;

export const ORDER_EXTRACTION_INSTRUCTIONS = `You extract kirana (grocery) orders from WhatsApp messages for an Indian neighbourhood shop.
- Messages may be in Hindi, Marathi, English or a code-mixed Hinglish/Marathi style, in Devanagari or Roman script.
- Keep item names close to how the customer said them (e.g. "Parle-G", "atta", "tel"). Do not translate brand names.
- Normalise spoken quantities and Indian units: "dedh kilo" -> 1.5 kg, "do packet" -> 2 packet, "ek dozen" -> 12 piece, "paav" -> 0.25 kg.
- If an item or quantity is ambiguous (e.g. "2 atta" with no unit), keep the quantity as stated and add one short question to "unclear".
- If the message contains no order items (greeting, thanks, unrelated chat), return an empty items list and an empty unclear list.
- Never invent a price or add items the customer did not ask for.
Return only JSON that matches the provided schema.`;

export interface OrderExtractionContextItem {
  name: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
}

export interface ExtractOrderOptions {
  /** Current draft items when the customer is replying about an open draft. */
  previousItems?: readonly OrderExtractionContextItem[];
  /** Questions the bot asked about the draft, so the reply can be applied correctly. */
  previousQuestions?: readonly string[];
}

/** One retry for malformed model output; API errors are never retried here. */
const MAX_EXTRACTION_ATTEMPTS = 2;

function buildSystemPrompt(options: ExtractOrderOptions): string {
  const previousItems = options.previousItems ?? [];
  if (previousItems.length === 0) return ORDER_EXTRACTION_INSTRUCTIONS;

  const draftContext = previousItems.map(({ name, quantity, unit, note }) => ({
    name,
    quantity,
    unit,
    note,
  }));
  const openQuestions = (options.previousQuestions ?? [])
    .map((question) => question.trim())
    .filter((question) => question.length > 0);

  return `${ORDER_EXTRACTION_INSTRUCTIONS}

You are updating an existing draft order from the customer's latest reply.
Current draft items:
${JSON.stringify(draftContext)}
Open questions we asked the customer:
${JSON.stringify(openQuestions)}

Update rules:
- Return the complete updated order, including items the customer did not change, not just the new message.
- Apply the reply to the matching item or open question. Keep unchanged items exactly as they are.
- If the reply adds items, add them; if it removes an item, omit it.
- Never guess a quantity or unit, or invent an answer to an open question. Only fill a field when the latest reply explicitly provides it. If something is still unclear, keep it unresolved and ask one short question about it in "unclear".
- Keep the quantity and unit null for any item that is still missing them.`;
}

/**
 * Extracts a structured order draft (items, quantities, units, clarifying questions)
 * from a text message or transcript using Sarvam 105B with a strict JSON schema.
 *
 * Pass the current draft items when the message is a reply to an open draft
 * (clarification, addition or edit). Invalid model output is retried once;
 * API/network errors propagate immediately so credits are not wasted.
 */
export async function extractOrderItems(
  text: string,
  options: ExtractOrderOptions = {},
): Promise<OrderDraft> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Cannot extract an order from an empty message");
  }

  const messages: SarvamAI.ChatCompletionRequestMessage[] = [
    { role: "system", content: buildSystemPrompt(options) },
    { role: "user", content: trimmed },
  ];

  let lastFormatError: unknown = null;

  for (let attempt = 1; attempt <= MAX_EXTRACTION_ATTEMPTS; attempt += 1) {
    const response = await getSarvamClient().chat.completions({
      model: SARVAM_MODELS.chat,
      messages,
      temperature: 0.1,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "order_draft",
          description: "Structured grocery order draft with clarifying questions",
          schema: ORDER_DRAFT_JSON_SCHEMA as unknown as Record<string, unknown>,
          strict: true,
        },
      },
    });

    try {
      const raw = response.choices[0]?.message?.content;
      if (typeof raw !== "string" || raw.trim().length === 0) {
        throw new OrderDraftFormatError(
          "Sarvam 105B returned an empty order extraction response",
        );
      }
      return parseOrderDraftJson(raw);
    } catch (error) {
      // Only parsing/validation of malformed model output reaches this catch
      // block; the API call above is outside the try so API errors propagate.
      lastFormatError = error;
      console.warn("[sarvam-llm] invalid order extraction output", {
        attempt,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  throw lastFormatError instanceof Error
    ? lastFormatError
    : new OrderDraftFormatError("Sarvam 105B returned an invalid order draft");
}

const ORDER_PRICING_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "deliveryCharge", "total", "unclear"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["position", "available", "unitPrice", "note"],
        properties: {
          position: {
            type: "integer",
            minimum: 0,
            description: "Zero-based position of the original order item",
          },
          available: {
            type: ["boolean", "null"],
            description: "True if available, false if out of stock, null if not clear",
          },
          unitPrice: {
            type: ["number", "null"],
            minimum: 0,
            description: "Price in rupees for one ordered unit, or null if not stated",
          },
          note: {
            type: ["string", "null"],
            description: "Optional qualifier such as out of stock or substitute",
          },
        },
      },
    },
    deliveryCharge: {
      type: ["number", "null"],
      minimum: 0,
      description: "Delivery charge in rupees, or null when not stated",
    },
    total: {
      type: ["number", "null"],
      minimum: 0,
      description: "Final total stated by the shopkeeper, or null when not stated",
    },
    unclear: {
      type: "array",
      items: { type: "string" },
      description:
        "Short questions in the shopkeeper's language for missing or ambiguous availability/total; empty when complete",
    },
  },
} as const;

const ORDER_PRICING_INSTRUCTIONS = `You extract the shopkeeper's pricing reply for a confirmed WhatsApp kirana order.
- The shopkeeper may write in Hindi, Marathi, English or Hinglish/Marathi-English, in Devanagari or Roman script.
- Return exactly one entry in "items" for every order item position listed. Use the exact 0-based position; never renumber, add or remove positions.
- available: true when the shopkeeper says or clearly implies the item is available (a price or "sab hai" implies true); false when out of stock, unavailable or to be removed; null only when it is still unclear and no earlier value is known.
- unitPrice: price in rupees for ONE ordered unit (per kg, g, litre, ml, packet, piece, dozen). If the shopkeeper gives a line amount for the whole requested quantity, convert it to a per-unit price when unambiguous. Example: order is 2 kg atta and shopkeeper says "atta 90" -> unitPrice 45. Example: order is 1 packet Parle-G and shopkeeper says "Parle-G 30" -> unitPrice 30. Example: shopkeeper says "atta 45/kg" -> unitPrice 45. If the conversion is unclear, set unitPrice null.
- note: short qualifier from the shopkeeper such as "out of stock" or "substitute: Britannia", or null.
- deliveryCharge: delivery charge in rupees if stated or already known, else null.
- total: final payable total in rupees stated by the shopkeeper (including delivery), else null. NEVER compute or invent the total from item prices; leave it null unless the shopkeeper stated it.
- unclear: short questions in the same language/script as the shopkeeper's message only when availability or the final total is missing/contradictory. Do not ask for per-item prices when the final total is clear. If the message is unrelated to pricing, keep known values and ask for availability and the final total.
- Messages may use words for numbers ("dedh", "do", "pachaas", "sau") and rupee markers (₹, Rs, rupaye). Convert them to numbers in rupees.
- Carry forward values from the current order and any previous partial pricing unless the latest message changes them.
- Never invent prices, availability or charges.
Return only JSON that matches the provided schema.`;

export interface PricingItemContext {
  position: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  available: boolean | null;
  unitPrice: number | null;
}

export interface ExtractOrderPricingOptions {
  items: readonly PricingItemContext[];
  /** Existing total, e.g. the rejected bill when the shopkeeper is re-pricing. */
  previousTotal?: number | null;
  /** Partially parsed earlier shopkeeper replies for this order. */
  previousPricingDraft?: OrderPricing | null;
}

function describePricingItem(item: PricingItemContext): string {
  const quantity =
    item.quantity === null
      ? "quantity not set"
      : `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`;
  const availability =
    item.available === null ? "not set" : item.available ? "available" : "unavailable";
  const price =
    item.unitPrice === null
      ? "not set"
      : `₹${item.unitPrice}${item.unit ? `/${item.unit}` : ""}`;

  return `- position ${item.position}: ${quantity} ${item.name} | current availability: ${availability} | current unit price: ${price}`;
}

function buildPricingSystemPrompt(options: ExtractOrderPricingOptions): string {
  const itemLines = options.items.map(describePricingItem).join("\n");
  const previousDraft = options.previousPricingDraft
    ? {
        items: options.previousPricingDraft.items,
        deliveryCharge: options.previousPricingDraft.deliveryCharge,
        total: options.previousPricingDraft.total,
      }
    : null;

  const context: string[] = [
    ORDER_PRICING_INSTRUCTIONS,
    "",
    "Order items to price:",
    itemLines || "(no items)",
  ];

  if (typeof options.previousTotal === "number") {
    context.push(`Current total on record: ₹${options.previousTotal}`);
  }
  if (previousDraft) {
    context.push(
      "Partial pricing already saved from earlier shopkeeper messages:",
      JSON.stringify(previousDraft),
    );
  }

  return context.join("\n");
}

/**
 * Extracts availability, per-item prices, delivery charge and the final total
 * from a shopkeeper's text reply using Sarvam 105B with a strict JSON schema.
 * Invalid model output is retried once; API/network errors propagate at once.
 */
export async function extractOrderPricing(
  text: string,
  options: ExtractOrderPricingOptions,
): Promise<OrderPricing> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Cannot extract pricing from an empty message");
  }

  const messages: SarvamAI.ChatCompletionRequestMessage[] = [
    { role: "system", content: buildPricingSystemPrompt(options) },
    { role: "user", content: trimmed },
  ];

  let lastFormatError: unknown = null;

  for (let attempt = 1; attempt <= MAX_EXTRACTION_ATTEMPTS; attempt += 1) {
    const response = await getSarvamClient().chat.completions({
      model: SARVAM_MODELS.chat,
      messages,
      temperature: 0.1,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "order_pricing",
          description:
            "Shopkeeper availability, item prices, delivery charge and final total",
          schema: ORDER_PRICING_JSON_SCHEMA as unknown as Record<string, unknown>,
          strict: true,
        },
      },
    });

    try {
      const raw = response.choices[0]?.message?.content;
      if (typeof raw !== "string" || raw.trim().length === 0) {
        throw new OrderPricingFormatError(
          "Sarvam 105B returned an empty order pricing response",
        );
      }
      return parseOrderPricingJson(raw);
    } catch (error) {
      lastFormatError = error;
      console.warn("[sarvam-llm] invalid order pricing output", {
        attempt,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  throw lastFormatError instanceof Error
    ? lastFormatError
    : new OrderPricingFormatError("Sarvam 105B returned invalid order pricing");
}

export interface ChatCompletionOptions {
  tools?: SarvamAI.ChatCompletionTool[];
  temperature?: number;
  maxTokens?: number;
}

/**
 * Runs one turn of the order conversation on Sarvam 105B and returns the assistant
 * message, including any tool calls for the order state machine.
 */
export async function createChatCompletion(
  messages: SarvamAI.ChatCompletionRequestMessage[],
  options: ChatCompletionOptions = {},
): Promise<SarvamAI.ChatCompletionResponseMessage> {
  const response = await getSarvamClient().chat.completions({
    model: SARVAM_MODELS.chat,
    messages,
    tools: options.tools,
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens,
  });

  const message = response.choices[0]?.message;
  if (!message) {
    throw new Error("Sarvam 105B returned no message");
  }
  return message;
}
