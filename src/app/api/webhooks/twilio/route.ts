import { after, NextResponse } from "next/server";
import {
  markWebhookEventProcessed,
  recordWebhookEvent,
  type DbClient,
} from "@/lib/db";
import { processInboundWhatsAppMessage } from "@/lib/orders/service";
import { normalizeWhatsAppPhone } from "@/lib/phone";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { parseTwilioWhatsAppPayload } from "@/lib/twilio/inbound";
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
  const rawBody = await request.text();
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
    console.error("[twilio-webhook] signature verification failed", error);
    return new NextResponse("Webhook not configured", { status: 500 });
  }

  const message = parseTwilioWhatsAppPayload(params);
  if (!message) {
    return new NextResponse("Invalid payload", { status: 400 });
  }

  let db: DbClient;
  let eventId: string;

  try {
    db = createSupabaseAdminClient();
    const event = await recordWebhookEvent(db, {
      messageSid: message.messageSid,
      fromPhone: normalizeWhatsAppPhone(message.from),
      payload: params,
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
      error: error instanceof Error ? error.message : String(error),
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
        error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      });
    }
  });

  return emptyTwiml();
}
