import "server-only";

import type { SarvamAI } from "sarvamai";
import { getSarvamClient, SARVAM_MODELS } from "./client";
import { orderDraftSchema, type OrderDraft } from "@/lib/orders/schemas";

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
- Never invent a price or add items the customer did not ask for.
Return only JSON that matches the provided schema.`;

function parseJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Sarvam 105B returned invalid JSON for order extraction");
  }
}

/**
 * Extracts a structured order draft (items, quantities, units, clarifying questions)
 * from a text message or transcript using Sarvam 105B with a strict JSON schema.
 */
export async function extractOrderItems(text: string): Promise<OrderDraft> {
  const response = await getSarvamClient().chat.completions({
    model: SARVAM_MODELS.chat,
    messages: [
      { role: "system", content: ORDER_EXTRACTION_INSTRUCTIONS },
      { role: "user", content: text },
    ],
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

  const raw = response.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("Sarvam 105B returned an empty order extraction response");
  }

  return orderDraftSchema.parse(parseJsonObject(raw));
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
