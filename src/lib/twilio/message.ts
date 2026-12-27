import {
  MAX_WHATSAPP_CHUNKS,
  MAX_WHATSAPP_MESSAGE_LENGTH,
} from "@/lib/orders/limits";
import { safeSlice } from "@/lib/privacy";

/**
 * Splits a long WhatsApp reply into Twilio-safe chunks (WhatsApp free-form
 * bodies are capped around 1600 characters). Prefers paragraph/line/space
 * boundaries and never emits more than `maxChunks` messages.
 */
export function splitWhatsAppText(
  body: string,
  maxLength = MAX_WHATSAPP_MESSAGE_LENGTH,
  maxChunks = MAX_WHATSAPP_CHUNKS,
): string[] {
  const normalized = body.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [""];
  if (normalized.length <= maxLength) return [normalized];

  const chunks: string[] = [];
  let remaining = normalized;

  while (remaining.length > maxLength && chunks.length < maxChunks - 1) {
    const window = safeSlice(remaining, maxLength);
    let cut = window.lastIndexOf("\n");
    if (cut < Math.floor(maxLength * 0.5)) {
      cut = window.lastIndexOf(" ");
    }
    if (cut < Math.floor(maxLength * 0.5)) {
      cut = window.length;
    }
    const chunk = safeSlice(remaining, cut).trimEnd();
    if (chunk) chunks.push(chunk);
    remaining = remaining.slice(chunk.length > 0 ? cut : window.length).trimStart();
    if (!remaining) break;
  }

  if (remaining.length > maxLength) {
    remaining = `${safeSlice(remaining, maxLength - 1).trimEnd()}…`;
  }
  if (remaining) chunks.push(remaining);
  return chunks.length > 0 ? chunks : [safeSlice(normalized, maxLength)];
}
