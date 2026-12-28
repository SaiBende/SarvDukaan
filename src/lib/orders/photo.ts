import type { ReplyLanguage } from "@/lib/orders/conversation";
import type { InboundMedia } from "@/lib/twilio/inbound";

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function normalizeContentType(contentType: string): string {
  return contentType.split(";")[0]?.trim().toLowerCase() ?? "";
}

/** True for raster image attachments WhatsApp sends as list photos. */
export function isImageContentType(contentType: string): boolean {
  const normalized = normalizeContentType(contentType);
  return normalized.startsWith("image/") && !normalized.includes("svg");
}

/** Picks the first image attachment, e.g. a photo of a handwritten list. */
export function findImageMedia(media: readonly InboundMedia[]): InboundMedia | null {
  return media.find((item) => isImageContentType(item.contentType)) ?? null;
}

/** Picks a filename with an image extension for the Sarvam Vision upload. */
export function imageMediaFilename(contentType: string): string {
  const normalized = normalizeContentType(contentType);
  const extension = IMAGE_EXTENSIONS[normalized] ?? "jpg";
  return `whatsapp-order-photo.${extension}`;
}

/** Maps the reply language to the Vision OCR language hint. */
export function visionLanguageForReplyLanguage(language: ReplyLanguage): string {
  switch (language) {
    case "marathi":
      return "mr-IN";
    case "english":
      return "en-IN";
    case "hindi":
    case "hinglish":
      return "hi-IN";
  }
}
