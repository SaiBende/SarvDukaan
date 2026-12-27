import "server-only";

import twilio from "twilio";
import { withTimeout } from "@/lib/async";
import { serverEnv } from "@/lib/env";
import { MAX_MEDIA_BYTES, MAX_MEDIA_DOWNLOAD_MS } from "@/lib/orders/limits";
import { splitWhatsAppText } from "./message";

let cachedClient: ReturnType<typeof twilio> | null = null;

export function getTwilioClient(): ReturnType<typeof twilio> {
  if (!cachedClient) {
    cachedClient = twilio(serverEnv.twilioAccountSid(), serverEnv.twilioAuthToken());
  }
  return cachedClient;
}

export function toWhatsAppAddress(phone: string): string {
  return phone.startsWith("whatsapp:") ? phone : `whatsapp:${phone}`;
}

export interface SendWhatsAppInput {
  to: string;
  body: string;
  mediaUrl?: string;
}

async function createWhatsAppMessage(input: SendWhatsAppInput, body: string) {
  return getTwilioClient().messages.create({
    from: toWhatsAppAddress(serverEnv.twilioWhatsappNumber()),
    to: toWhatsAppAddress(input.to),
    body,
    ...(input.mediaUrl ? { mediaUrl: [input.mediaUrl] } : {}),
  });
}

/**
 * Sends a WhatsApp reply, splitting long bodies into ordered chunks so replies
 * stay within WhatsApp/Twilio length limits (#14). Chunks are sent
 * sequentially to preserve order; any failure propagates to the caller.
 */
export async function sendWhatsAppMessage(input: SendWhatsAppInput) {
  const chunks = splitWhatsAppText(input.body);
  let lastResponse: Awaited<ReturnType<typeof createWhatsAppMessage>> | null = null;

  for (let index = 0; index < chunks.length; index += 1) {
    const isLast = index === chunks.length - 1;
    lastResponse = await createWhatsAppMessage(
      {
        to: input.to,
        body: chunks[index],
        ...(isLast && input.mediaUrl ? { mediaUrl: input.mediaUrl } : {}),
      },
      chunks[index],
    );
  }

  return lastResponse;
}

/**
 * Downloads inbound Twilio media, e.g. a customer's voice note or list photo.
 * Twilio media URLs require HTTP Basic auth with the account credentials.
 * Downloads are time-boxed and size-capped before the bytes are buffered (#21–#23).
 */
export async function downloadTwilioMedia(
  url: string,
  contentType: string,
  filename = "media",
): Promise<File> {
  const credentials = Buffer.from(
    `${serverEnv.twilioAccountSid()}:${serverEnv.twilioAuthToken()}`,
  ).toString("base64");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAX_MEDIA_DOWNLOAD_MS);

  try {
    return await withTimeout(
      (async () => {
        const response = await fetch(url, {
          headers: { Authorization: `Basic ${credentials}` },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Failed to download Twilio media (${response.status})`);
        }

        const declaredLength = Number.parseInt(
          response.headers.get("content-length") ?? "",
          10,
        );
        if (Number.isFinite(declaredLength) && declaredLength > MAX_MEDIA_BYTES) {
          throw new Error(`Twilio media exceeds the ${MAX_MEDIA_BYTES} byte limit`);
        }

        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > MAX_MEDIA_BYTES) {
          throw new Error(`Twilio media exceeds the ${MAX_MEDIA_BYTES} byte limit`);
        }
        return new File([buffer], filename, { type: contentType });
      })(),
      MAX_MEDIA_DOWNLOAD_MS,
      "Twilio media download",
    );
  } finally {
    clearTimeout(timer);
  }
}
