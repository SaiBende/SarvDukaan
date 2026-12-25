import "server-only";

import twilio from "twilio";
import { serverEnv } from "@/lib/env";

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

export async function sendWhatsAppMessage(input: SendWhatsAppInput) {
  return getTwilioClient().messages.create({
    from: toWhatsAppAddress(serverEnv.twilioWhatsappNumber()),
    to: toWhatsAppAddress(input.to),
    body: input.body,
    ...(input.mediaUrl ? { mediaUrl: [input.mediaUrl] } : {}),
  });
}

/**
 * Downloads inbound Twilio media, e.g. a customer's voice note or list photo.
 * Twilio media URLs require HTTP Basic auth with the account credentials.
 */
export async function downloadTwilioMedia(
  url: string,
  contentType: string,
  filename = "media",
): Promise<File> {
  const credentials = Buffer.from(
    `${serverEnv.twilioAccountSid()}:${serverEnv.twilioAuthToken()}`,
  ).toString("base64");

  const response = await fetch(url, {
    headers: { Authorization: `Basic ${credentials}` },
  });

  if (!response.ok) {
    throw new Error(`Failed to download Twilio media (${response.status})`);
  }

  const buffer = await response.arrayBuffer();
  return new File([buffer], filename, { type: contentType });
}
