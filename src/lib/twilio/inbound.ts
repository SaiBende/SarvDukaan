import { MAX_INBOUND_MEDIA, MAX_INBOUND_TEXT_LENGTH } from "@/lib/orders/limits";
import { safeSlice, sanitizeProfileName } from "@/lib/privacy";

export interface InboundMedia {
  url: string;
  contentType: string;
}

export interface InboundWhatsAppMessage {
  messageSid: string;
  from: string;
  profileName: string | null;
  body: string;
  media: InboundMedia[];
}

const DELIVERY_STATUS_VALUES = new Set([
  "queued",
  "sent",
  "delivered",
  "read",
  "failed",
  "undelivered",
  "accepted",
  "scheduled",
  "canceled",
  "receiving",
]);

/**
 * True for Twilio message-status callbacks that are posted to the same webhook
 * URL. Inbound messages may report "received" in SmsStatus (and sometimes
 * MessageStatus), so only other status values or an explicit status type count
 * as callbacks.
 */
export function isTwilioStatusCallback(params: Record<string, string>): boolean {
  if (params.MessageType === "status") return true;
  const messageStatus = (params.MessageStatus ?? "").trim().toLowerCase();
  if (messageStatus && DELIVERY_STATUS_VALUES.has(messageStatus)) return true;
  const smsStatus = (params.SmsStatus ?? "").trim().toLowerCase();
  return (
    Boolean(smsStatus) &&
    smsStatus !== "received" &&
    DELIVERY_STATUS_VALUES.has(smsStatus) &&
    !params.Body &&
    !(Number.parseInt(params.NumMedia ?? "0", 10) > 0)
  );
}

/** True when an inbound payload has text or at least one usable attachment. */
export function hasInboundMessageContent(
  message: Pick<InboundWhatsAppMessage, "body" | "media">,
): boolean {
  return message.body.trim().length > 0 || message.media.length > 0;
}

/**
 * Normalises the form fields Twilio sends for an inbound WhatsApp message.
 * Returns null when the payload is missing the identifiers we require.
 * Body length, profile name and attachment count are capped so a single
 * message cannot flood downstream model or storage calls (#14/#21).
 */
export function parseTwilioWhatsAppPayload(
  params: Record<string, string>,
): InboundWhatsAppMessage | null {
  const messageSid = safeSlice((params.MessageSid ?? "").trim(), 100);
  const from = safeSlice((params.From ?? "").trim(), 100);
  if (!messageSid || !from) return null;

  const numMedia = Number.parseInt(params.NumMedia ?? "0", 10);
  const media: InboundMedia[] = [];

  if (Number.isFinite(numMedia) && numMedia > 0) {
    const count = Math.min(numMedia, MAX_INBOUND_MEDIA);
    for (let index = 0; index < count; index += 1) {
      const url = params[`MediaUrl${index}`];
      const contentType = params[`MediaContentType${index}`];
      if (url && contentType) {
        media.push({
          url: safeSlice(url, 2000),
          contentType: safeSlice(contentType, 200),
        });
      }
    }
  }

  return {
    messageSid,
    from,
    profileName: sanitizeProfileName(params.ProfileName),
    body: safeSlice(params.Body ?? "", MAX_INBOUND_TEXT_LENGTH),
    media,
  };
}
