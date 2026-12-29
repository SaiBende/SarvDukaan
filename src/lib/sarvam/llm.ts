import "server-only";

import type { SarvamAI } from "sarvamai";
import { withTimeout } from "@/lib/async";
import {
  MAX_INBOUND_TEXT_LENGTH,
  MAX_LLM_CALL_MS,
  MAX_EXTRACTED_ORDER_ITEMS,
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_DELIVERY_TIME_LENGTH,
  MAX_ORDER_ITEM_NAME_LENGTH,
  MAX_ORDER_ITEMS,
  MAX_ORDER_NOTE_LENGTH,
  MAX_ORDER_QUESTION_LENGTH,
  MAX_ORDER_QUESTIONS,
  MAX_ORDER_UNIT_LENGTH,
  MAX_PRICE_VALUE,
} from "@/lib/orders/limits";
import {
  OrderDraftFormatError,
  OrderPricingFormatError,
  OrderTooManyItemsError,
  parseOrderDraftJson,
  parseOrderPricingJson,
  type OrderDraft,
  type OrderPricing,
} from "@/lib/orders/schemas";
import { safeSlice } from "@/lib/privacy";
import { getSarvamClient, SARVAM_MODELS } from "./client";

function deadlineError(label: string): Error {
  const error = new Error(`${label} timed out after ${MAX_LLM_CALL_MS}ms`);
  error.name = "TimeoutError";
  return error;
}

/** Runs one model call within the remaining shared LLM time budget. */
async function callChatWithinDeadline<T>(
  startedAt: number,
  label: string,
  call: () => Promise<T>,
): Promise<T> {
  const remaining = MAX_LLM_CALL_MS - (Date.now() - startedAt);
  if (remaining <= 0) throw deadlineError(label);
  return withTimeout(call(), remaining, label);
}

const ORDER_DRAFT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "unclear", "deliveryAddress", "paymentMode", "deliveryTime"],
  properties: {
    items: {
      type: "array",
      maxItems: MAX_EXTRACTED_ORDER_ITEMS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "quantity", "unit", "note"],
        properties: {
          name: {
            type: "string",
            maxLength: MAX_ORDER_ITEM_NAME_LENGTH,
            description: "Item name as the customer said it",
          },
          quantity: {
            type: ["number", "null"],
            description: "Normalised numeric quantity, or null when unclear",
          },
          unit: {
            type: ["string", "null"],
            maxLength: MAX_ORDER_UNIT_LENGTH,
            description: "Normalised unit (kg, g, litre, ml, packet, piece) or null",
          },
          note: {
            type: ["string", "null"],
            maxLength: MAX_ORDER_NOTE_LENGTH,
            description: "Any qualifier or ambiguity about this item",
          },
        },
      },
    },
    unclear: {
      type: "array",
      maxItems: MAX_ORDER_QUESTIONS,
      items: { type: "string", maxLength: MAX_ORDER_QUESTION_LENGTH },
      description:
        "One short clarifying question per unclear item or quantity; empty when the order is clear",
    },
    deliveryAddress: {
      type: ["string", "null"],
      maxLength: MAX_ORDER_ADDRESS_LENGTH,
      description:
        "Full delivery address stated by the customer (house/flat, street, area, city, pincode), or null",
    },
    paymentMode: {
      type: ["string", "null"],
      description:
        'Payment preference: "cash" for COD/cash on delivery, "upi" for UPI/online/pay now/pay before, "udhaar" for udhaar/khata/pay later, or null',
    },
    deliveryTime: {
      type: ["string", "null"],
      maxLength: MAX_ORDER_DELIVERY_TIME_LENGTH,
      description:
        'Requested delivery time as a short phrase, e.g. "as soon as possible", "by 7 pm", "tomorrow morning", or null',
    },
  },
} as const;

export const ORDER_EXTRACTION_INSTRUCTIONS = `You extract kirana (grocery) orders and checkout details from WhatsApp messages for an Indian neighbourhood shop.
- Messages may be in Hindi, Marathi, English or a code-mixed Hinglish/Marathi style, in Devanagari or Roman script.
- Keep item names close to how the customer said them (e.g. "Parle-G", "atta", "tel"). Do not translate brand names.
- Normalise spoken quantities and Indian units: "dedh kilo" -> 1.5 kg, "do packet" -> 2 packet, "ek dozen" -> 12 piece, "paav" -> 0.25 kg.
- For a single countable packaged item where the unit is obvious ("ek Parle-G", "do Maggi"), use piece or packet as the unit instead of asking.
- If an item or quantity is ambiguous (e.g. "2 atta" with no unit), keep the quantity as stated and add one short question to "unclear".
- Write every question in "unclear" in the same language and script as the customer's message.
- Extract checkout details when the customer states them; otherwise use null. Never invent them:
  - deliveryAddress: the full delivery address (house/flat, street, area, city, pincode/landmark). If the customer only says "home", "ghar" or "same address", leave it null unless a saved delivery address is provided in the context (then keep/use the saved address).
  - paymentMode: "cash" for COD / cash on delivery / cash; "upi" for UPI / pay now / pay before / prepaid / GPay / PhonePe / Paytm; "udhaar" for udhaar / khata / pay later / baad mein. Otherwise null. If the customer mentions a credit/debit card, set paymentMode null (cards are not supported; the bot will ask them to choose COD, UPI or Udhaar). Do not treat a delivery-time phrase like "baad mein bhejna" as a payment mode.
  - deliveryTime: requested delivery timing, short (e.g. "within 30 minutes", "by 7 pm", "tomorrow morning"). Leave null for ASAP/"jaldi" and for phrases that are not a delivery time.
- Do not treat address, payment or delivery-time phrases as order items.
- If the message contains no order items (greeting, thanks, unrelated chat), return an empty items list and an empty unclear list, but still fill checkout details if clearly stated.
- A message may list more than 25 items: still return every item you find (up to 50) so the app can show the 25-item limit message instead of silently dropping items.
- Never invent a price or add items the customer did not ask for.
Return only JSON that matches the provided schema.`;

export interface OrderExtractionContextItem {
  name: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
}

export interface OrderExtractionCheckoutContext {
  deliveryAddress: string | null;
  paymentMode: string | null;
  deliveryTime: string | null;
}

export interface ExtractOrderOptions {
  /** Current draft items when the customer is replying about an open draft. */
  previousItems?: readonly OrderExtractionContextItem[];
  /** Questions the bot asked about the draft, so the reply can be applied correctly. */
  previousQuestions?: readonly string[];
  /** Current checkout details on the draft so replies only change what the customer mentions. */
  previousCheckout?: OrderExtractionCheckoutContext;
}

/** One retry for malformed model output; API errors are never retried here. */
const MAX_EXTRACTION_ATTEMPTS = 2;

function buildSystemPrompt(options: ExtractOrderOptions): string {
  const previousItems = options.previousItems ?? [];
  const hasPreviousItems = options.previousItems !== undefined;
  const hasCheckoutContext = options.previousCheckout !== undefined;
  if (!hasPreviousItems && !hasCheckoutContext) return ORDER_EXTRACTION_INSTRUCTIONS;

  const draftContext = previousItems.map(({ name, quantity, unit, note }) => ({
    name,
    quantity,
    unit,
    note,
  }));
  const openQuestions = (options.previousQuestions ?? [])
    .map((question) => question.trim())
    .filter((question) => question.length > 0);
  const previousCheckout = options.previousCheckout ?? {
    deliveryAddress: null,
    paymentMode: null,
    deliveryTime: null,
  };

  const checkoutRules = [
    "- paymentMode: update only if the customer mentions payment (COD/cash -> \"cash\", UPI/pay now/pay before -> \"upi\", udhaar/khata/pay later -> \"udhaar\"). A credit/debit card is not supported: keep paymentMode unchanged and the bot will ask the customer to choose COD/UPI/Udhaar. Otherwise keep the previous value.",
    "- deliveryTime: update only if the customer mentions a delivery time. Otherwise keep the previous value.",
    "- deliveryAddress: if the customer gives a full new address, return it. If they give a partial correction or extra detail (for example a new flat number), combine it with the previous address into one complete address, replacing the matching flat/house part. If they say \"same address\" or do not mention the address, keep the previous value. Vague phrases like \"ghar\" or \"home\" alone are not a full address: keep the previous value if one exists, otherwise null.",
  ];

  if (!hasPreviousItems) {
    return `${ORDER_EXTRACTION_INSTRUCTIONS}

The customer's current saved/active checkout details (for context only):
${JSON.stringify(previousCheckout)}

Rules for using saved checkout details:
- Extract the items asked for in the latest message. If the message is only a checkout change or an address/payment/time statement with no items, return an empty items list.
- Only return deliveryAddress, paymentMode or deliveryTime values that the customer states or changes in this latest message; leave unmentioned fields null. Do not copy unchanged saved values into the output.
- If the customer gives a new full address, return it. If they give a partial correction such as a new flat number, combine it with the saved address and return the complete updated address. If they say "same address" or only mention another field, leave deliveryAddress null.
- If the customer mentions a card payment, set paymentMode null.
- If the message contains no items and no newly stated checkout details (greeting, thanks, unrelated chat), return empty items, empty unclear and null checkout fields.`;
  }

  return `${ORDER_EXTRACTION_INSTRUCTIONS}

You are updating an existing draft order from the customer's latest reply.
Current draft items:
${JSON.stringify(draftContext)}
Open questions we asked the customer:
${JSON.stringify(openQuestions)}
Current checkout details:
${JSON.stringify(previousCheckout)}

Update rules:
- Return the complete updated order, including items and checkout details the customer did not change, not just the new message.
- Apply the reply to the matching item or open question. Keep unchanged items exactly as they are.
- If the reply only gives an address, payment preference or delivery time, return all existing items unchanged.
- If the reply adds items, add them; if it removes an item, omit it.
${checkoutRules.join("\n")}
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
  const trimmed = safeSlice(text.trim(), MAX_INBOUND_TEXT_LENGTH);
  if (!trimmed) {
    throw new Error("Cannot extract an order from an empty message");
  }

  const messages: SarvamAI.ChatCompletionRequestMessage[] = [
    { role: "system", content: buildSystemPrompt(options) },
    { role: "user", content: trimmed },
  ];

  let lastFormatError: unknown = null;
  const startedAt = Date.now();

  for (let attempt = 1; attempt <= MAX_EXTRACTION_ATTEMPTS; attempt += 1) {
    const response = await callChatWithinDeadline(
      startedAt,
      "Sarvam 105B order extraction",
      () =>
        getSarvamClient().chat.completions({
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
        }),
    );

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
      // Too many items is a valid extraction with a user-facing limit, so it
      // must not be retried as if the JSON were malformed.
      if (error instanceof OrderTooManyItemsError) throw error;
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
      maxItems: MAX_ORDER_ITEMS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["position", "available", "unitPrice", "note", "substitute"],
        properties: {
          position: {
            type: "integer",
            minimum: 0,
            maximum: MAX_ORDER_ITEMS - 1,
            description: "Zero-based position of the original order item",
          },
          available: {
            type: ["boolean", "null"],
            description: "True if available, false if out of stock, null if not clear",
          },
          unitPrice: {
            type: ["number", "null"],
            minimum: 0,
            maximum: MAX_PRICE_VALUE,
            description: "Price in rupees for one ordered unit, or null if not stated",
          },
          note: {
            type: ["string", "null"],
            maxLength: MAX_ORDER_NOTE_LENGTH,
            description: "Optional qualifier such as the out-of-stock reason",
          },
          substitute: {
            type: ["string", "null"],
            maxLength: MAX_ORDER_NOTE_LENGTH,
            description:
              "Replacement item the shopkeeper proposed for an unavailable item, or null when none was mentioned",
          },
        },
      },
    },
    deliveryCharge: {
      type: ["number", "null"],
      minimum: 0,
      maximum: MAX_PRICE_VALUE,
      description: "Delivery charge in rupees, or null when not stated",
    },
    total: {
      type: ["number", "null"],
      minimum: 0,
      maximum: MAX_PRICE_VALUE,
      description: "Final total stated by the shopkeeper, or null when not stated",
    },
    unclear: {
      type: "array",
      maxItems: MAX_ORDER_QUESTIONS,
      items: { type: "string", maxLength: MAX_ORDER_QUESTION_LENGTH },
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
- note: short qualifier from the shopkeeper such as "out of stock" or "packet is damaged", or null. Put a replacement item in "substitute", not in "note".
- substitute: when the shopkeeper says an item is out of stock and offers or mentions a replacement (for example "atta nahi hai, Britannia atta de sakte hain"), set available false, set substitute to the replacement item's short name or description, and keep unitPrice null. Otherwise null. Never invent a substitute the shopkeeper did not mention.
- deliveryCharge: delivery charge in rupees if stated or already known, else null.
- total: final payable total in rupees stated by the shopkeeper (including delivery), else null. NEVER compute or invent the total from item prices; leave it null unless the shopkeeper stated it.
- unclear: short questions in the same language/script as the shopkeeper's message only when availability or the final total is missing/contradictory. Do not ask for per-item prices when the final total is clear. If the message is unrelated to pricing, keep known values and ask for availability and the final total.
- Messages may use words for numbers ("dedh", "do", "pachaas", "sau") and rupee markers (₹, Rs, rupaye). Convert them to numbers in rupees.
- Ignore any order reference token like "#AB12CD" in the message.
- Write questions in "unclear" in the same language and script as the shopkeeper's message.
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
  substitute?: string | null;
}

export interface ExtractOrderPricingOptions {
  items: readonly PricingItemContext[];
  /** Existing total, e.g. the rejected bill when the shopkeeper is re-pricing. */
  previousTotal?: number | null;
  /** Existing delivery charge from the rejected bill when re-pricing. */
  previousDeliveryCharge?: number | null;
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
  const substitute = item.substitute ? ` | current substitute: ${item.substitute}` : "";

  return `- position ${item.position}: ${quantity} ${item.name} | current availability: ${availability} | current unit price: ${price}${substitute}`;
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
  if (typeof options.previousDeliveryCharge === "number") {
    context.push(
      `Current delivery charge on record: ₹${options.previousDeliveryCharge}`,
    );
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
  const trimmed = safeSlice(text.trim(), MAX_INBOUND_TEXT_LENGTH);
  if (!trimmed) {
    throw new Error("Cannot extract pricing from an empty message");
  }

  const messages: SarvamAI.ChatCompletionRequestMessage[] = [
    { role: "system", content: buildPricingSystemPrompt(options) },
    { role: "user", content: trimmed },
  ];

  let lastFormatError: unknown = null;
  const startedAt = Date.now();

  for (let attempt = 1; attempt <= MAX_EXTRACTION_ATTEMPTS; attempt += 1) {
    const response = await callChatWithinDeadline(
      startedAt,
      "Sarvam 105B order pricing",
      () =>
        getSarvamClient().chat.completions({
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
        }),
    );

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
  const response = await withTimeout(
    getSarvamClient().chat.completions({
      model: SARVAM_MODELS.chat,
      messages,
      tools: options.tools,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens,
    }),
    MAX_LLM_CALL_MS,
    "Sarvam 105B chat",
  );

  const message = response.choices[0]?.message;
  if (!message) {
    throw new Error("Sarvam 105B returned no message");
  }
  return message;
}
