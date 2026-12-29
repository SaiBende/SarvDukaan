import "server-only";

import twilio from "twilio";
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
 * Reads a fetch response body in a stream with a hard running byte cap, so a
 * missing or lying Content-Length header cannot buffer an oversized download.
 */
export async function readResponseBytesWithLimit(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new Error(`Twilio media exceeds the ${maxBytes} byte limit`);
    }
    return buffer;
  }

  const reader = response.body.getReader();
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
        throw new Error(`Twilio media exceeds the ${maxBytes} byte limit`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/**
 * Downloads inbound Twilio media, e.g. a customer's voice note or list photo.
 * Twilio media URLs require HTTP Basic auth with the account credentials.
 * Downloads are time-boxed with one AbortController covering fetch and body
 * streaming, and size-capped while streaming before bytes are buffered (#21–#23).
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
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, MAX_MEDIA_DOWNLOAD_MS);

  try {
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
      await response.body?.cancel().catch(() => undefined);
      throw new Error(`Twilio media exceeds the ${MAX_MEDIA_BYTES} byte limit`);
    }

    const bytes = await readResponseBytesWithLimit(response, MAX_MEDIA_BYTES);
    return new File([bytes], filename, { type: contentType });
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error(
        `Twilio media download timed out after ${MAX_MEDIA_DOWNLOAD_MS}ms`,
      );
      timeoutError.name = "TimeoutError";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
