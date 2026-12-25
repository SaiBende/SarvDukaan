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

/**
 * Normalises the form fields Twilio sends for an inbound WhatsApp message.
 * Returns null when the payload is missing the identifiers we require.
 */
export function parseTwilioWhatsAppPayload(
  params: Record<string, string>,
): InboundWhatsAppMessage | null {
  const messageSid = params.MessageSid;
  const from = params.From;
  if (!messageSid || !from) return null;

  const numMedia = Number.parseInt(params.NumMedia ?? "0", 10);
  const media: InboundMedia[] = [];

  if (Number.isFinite(numMedia) && numMedia > 0) {
    for (let index = 0; index < numMedia; index += 1) {
      const url = params[`MediaUrl${index}`];
      const contentType = params[`MediaContentType${index}`];
      if (url && contentType) {
        media.push({ url, contentType });
      }
    }
  }

  return {
    messageSid,
    from,
    profileName: params.ProfileName ?? null,
    body: params.Body ?? "",
    media,
  };
}
