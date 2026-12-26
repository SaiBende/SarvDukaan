import "server-only";

import type { SarvamAI } from "sarvamai";
import { getSarvamClient, SARVAM_MODELS } from "./client";
import {
  OrderDraftFormatError,
  parseOrderDraftJson,
  type OrderDraft,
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
