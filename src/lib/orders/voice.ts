import type { InboundMedia } from "@/lib/twilio/inbound";

const AUDIO_EXTENSIONS: Record<string, string> = {
  "audio/aac": "aac",
  "audio/amr": "amr",
  "audio/flac": "flac",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/opus": "ogg",
  "audio/wav": "wav",
  "audio/webm": "webm",
  "audio/x-m4a": "m4a",
  "audio/x-wav": "wav",
};

/** Normalises a media content type and checks whether it is audio. */
export function isAudioContentType(contentType: string): boolean {
  const normalized = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  return normalized.startsWith("audio/");
}

/**
 * Picks the inbound audio attachment to transcribe. WhatsApp voice notes arrive
 * as audio/ogg; other audio attachments are handled the same way.
 */
export function findVoiceMedia(media: readonly InboundMedia[]): InboundMedia | null {
  return media.find((item) => isAudioContentType(item.contentType)) ?? null;
}

/** Picks a filename with an audio extension for the Sarvam STT upload. */
export function voiceMediaFilename(contentType: string): string {
  const normalized = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  const extension = AUDIO_EXTENSIONS[normalized] ?? "ogg";
  return `whatsapp-voice-note.${extension}`;
}

/** Collapses stray STT whitespace; returns an empty string for blank output. */
export function normalizeVoiceTranscript(transcript: string): string {
  return transcript.replace(/\s+/g, " ").trim();
}
