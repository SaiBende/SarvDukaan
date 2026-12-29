import { after, NextResponse } from "next/server";
import {
  markWebhookEventProcessed,
  recordWebhookEvent,
  type DbClient,
} from "@/lib/db";
import { MAX_WEBHOOK_BODY_BYTES } from "@/lib/orders/limits";
import { processInboundWhatsAppMessage } from "@/lib/orders/service";
import { normalizeWhatsAppPhone } from "@/lib/phone";
import { redactSensitiveText, safeSlice, sanitizeWebhookPayload } from "@/lib/privacy";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  hasInboundMessageContent,
  isTwilioStatusCallback,
  parseTwilioWhatsAppPayload,
} from "@/lib/twilio/inbound";
import { isValidTwilioSignature } from "@/lib/twilio/verify";

/** Allow the asynchronous LLM reply to finish after Twilio's 200 response. */
export const maxDuration = 60;

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

function emptyTwiml(): NextResponse {
  return new NextResponse(EMPTY_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

function safeError(error: unknown): string {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return safeSlice(redactSensitiveText(raw), 1000);
}

/**
 * Reads the raw webhook body while aborting once it exceeds maxBytes, so an
 * oversized or malicious request cannot exhaust function memory.
 */
async function readLimitedBody(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declared = Number.parseInt(contentLength, 10);
    if (Number.isFinite(declared) && declared > maxBytes) return null;
  }
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/** Reconstructs the public URL Twilio signed, including behind ngrok or a proxy. */
function getPublicUrl(request: Request): string {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const url = new URL(request.url);

  if (forwardedProto) {
    url.protocol = `${forwardedProto}:`;
  }
  if (forwardedHost) {
    url.host = forwardedHost;
  }
  return url.toString();
}

export async function POST(request: Request) {
  const rawBody = await readLimitedBody(request, MAX_WEBHOOK_BODY_BYTES);
  if (rawBody === null) {
    return new NextResponse("Payload too large", { status: 413 });
  }
  const params = Object.fromEntries(new URLSearchParams(rawBody));

  try {
    const valid = isValidTwilioSignature({
      signature: request.headers.get("x-twilio-signature"),
      url: getPublicUrl(request),
      params,
    });

    if (!valid) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
  } catch (error) {
    console.error("[twilio-webhook] signature verification failed", {
      error: safeError(error),
    });
    return new NextResponse("Webhook not configured", { status: 500 });
  }

  // Twilio message-status callbacks share the webhook URL but are not inbound
  // messages; ignore them (and other empty webhook calls without media) with
  // empty TwiML so Twilio does not retry and no DB/model work runs.
  if (isTwilioStatusCallback(params)) {
    return emptyTwiml();
  }

  const message = parseTwilioWhatsAppPayload(params);
  if (!message) {
    return new NextResponse("Invalid payload", { status: 400 });
  }
  if (!hasInboundMessageContent(message)) {
    return emptyTwiml();
  }

  let db: DbClient;
  let eventId: string;

  try {
    db = createSupabaseAdminClient();
    const event = await recordWebhookEvent(db, {
      messageSid: message.messageSid,
      fromPhone: normalizeWhatsAppPhone(message.from),
      // Audit row keeps allowlisted Twilio metadata only; message text,
      // profile names, phone numbers and media URLs are never persisted.
      payload: sanitizeWebhookPayload(params),
    });

    if (event.duplicate) {
      console.info("[twilio-webhook] duplicate MessageSid ignored", {
        messageSid: message.messageSid,
      });
      return emptyTwiml();
    }

    eventId = event.eventId;
  } catch (error) {
    // Returning 500 lets Twilio retry when persistence failed before any work.
    console.error("[twilio-webhook] failed to persist webhook event", {
      messageSid: message.messageSid,
      error: safeError(error),
    });
    return new NextResponse("Webhook persistence failed", { status: 500 });
  }

  // Acknowledge immediately with empty TwiML so Twilio does not time out or
  // retry. AI extraction, database writes and the WhatsApp reply run after the
  // response has been sent, inside this route's maxDuration.
  after(async () => {
    try {
      await processInboundWhatsAppMessage(message, db);
      await markWebhookEventProcessed(db, eventId);
    } catch (error) {
      // processInboundWhatsAppMessage already logs details and sends the
      // customer a friendly error reply; leave processed_at null for debugging.
      console.error("[twilio-webhook] async processing failed", {
        messageSid: message.messageSid,
        error: safeError(error),
      });
    }
  });

  return emptyTwiml();
}
