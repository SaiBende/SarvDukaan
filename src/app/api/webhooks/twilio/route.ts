import { NextResponse } from "next/server";
import { parseTwilioWhatsAppPayload } from "@/lib/twilio/inbound";
import { isValidTwilioSignature } from "@/lib/twilio/verify";

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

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

  // Acknowledge immediately with empty TwiML so Twilio does not time out or retry.
  // Order processing (STT → extraction → persistence → reply via Twilio API) will be
  // added as an asynchronous pipeline in the next phase.
  console.info("[twilio-webhook] received message", {
    messageSid: message.messageSid,
    from: message.from,
    mediaCount: message.media.length,
  });

  return new NextResponse(EMPTY_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}
