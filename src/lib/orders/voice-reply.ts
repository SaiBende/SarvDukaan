import "server-only";

import { randomUUID } from "node:crypto";
import type { SarvamAI } from "sarvamai";
import { serverEnv } from "@/lib/env";
import { MAX_TTS_TEXT_LENGTH } from "@/lib/orders/limits";
import { safeSlice } from "@/lib/privacy";
import { synthesizeSpeech } from "@/lib/sarvam/tts";
import { transliterateText } from "@/lib/sarvam/translate";
import { uploadAndSignMedia } from "@/lib/supabase/storage";
import type { ReplyLanguage } from "./conversation";

export interface VoiceProfile {
  languageCode: SarvamAI.TextToSpeechLanguage;
  speaker: SarvamAI.TextToSpeechSpeaker;
}

/**
 * Bulbul v4 Flash personas per reply language. Hinglish uses the Hindi
 * customer voice; optional Mayura transliteration to Devanagari can be enabled
 * with VOICE_TRANSLITERATION_ENABLED=true (off by default to save a Sarvam call
 * per Hinglish voice reply).
 */
const VOICE_PROFILES: Record<ReplyLanguage, VoiceProfile> = {
  hinglish: { languageCode: "hi-IN", speaker: "ritu_hi_customer" },
  hindi: { languageCode: "hi-IN", speaker: "ritu_hi_customer" },
  marathi: { languageCode: "mr-IN", speaker: "ishita_mr_conversational" },
  english: { languageCode: "en-IN", speaker: "ishita_en_customer" },
};

export function voiceProfileFor(language: ReplyLanguage): VoiceProfile {
  return VOICE_PROFILES[language];
}

/** Cleans reply formatting and caps speech well under Bulbul's 2,500-character limit. */
export function sanitizeSpeechText(
  text: string,
  language: ReplyLanguage = "hinglish",
): string {
  const currencyWord = language === "english" ? "rupees" : "rupaye";
  const cleaned = text
    .replace(/\*\*/g, "")
    .replace(/₹\s*/g, `${currencyWord} `)
    .replace(/[•#*_`]/g, " ")
    .replace(/→/g, " se ")
    .replace(/[—–]/g, ", ")
    .replace(/\r?\n+/g, ". ")
    .replace(/\s+/g, " ")
    .replace(/(?:\.\s*){2,}/g, ". ")
    .trim();
  return safeSlice(cleaned, MAX_TTS_TEXT_LENGTH);
}

/**
 * Prepares text for speech. Roman Hinglish is transliterated to Devanagari
 * using Mayura only when VOICE_TRANSLITERATION_ENABLED=true; by default the
 * Hinglish text is spoken directly to avoid an extra Mayura call per reply.
 * Other languages are already in their native script. Falls back to the
 * original text when transliteration is disabled or fails.
 */
export async function prepareTextForSpeech(
  text: string,
  language: ReplyLanguage,
): Promise<string> {
  if (language !== "hinglish") return text;
  if (!/[A-Za-z]/.test(text)) return text;
  if (!serverEnv.voiceTransliterationEnabled()) return text;
  try {
    const transliterated = await transliterateText({
      text,
      sourceLanguage: "en-IN",
      targetLanguage: "hi-IN",
      spokenForm: true,
    });
    const cleaned = transliterated.trim();
    return cleaned.length > 0 ? cleaned : text;
  } catch {
    return text;
  }
}

export interface CreateVoiceReplyInput {
  text: string;
  language: ReplyLanguage;
}

/**
 * Synthesises a Bulbul v4 Flash OGG/Opus voice note and hosts it at a
 * short-lived signed URL for Twilio. Returns null on any failure (or when
 * voice replies are disabled) so callers can always fall back to text.
 */
export async function createVoiceReplyUrl(
  input: CreateVoiceReplyInput,
): Promise<string | null> {
  if (!serverEnv.voiceRepliesEnabled()) return null;

  const speechText = sanitizeSpeechText(input.text, input.language);
  if (!speechText) return null;

  try {
    const prepared = safeSlice(
      await prepareTextForSpeech(speechText, input.language),
      MAX_TTS_TEXT_LENGTH,
    );
    const profile = voiceProfileFor(input.language);
    // synthesizeSpeech already applies MAX_TTS_CALL_MS internally.
    const synthesized = await synthesizeSpeech({
      text: prepared,
      languageCode: profile.languageCode,
      speaker: profile.speaker,
      outputCodec: "opus",
      sampleRate: 24000,
      enablePreprocessing: true,
    });

    return await uploadAndSignMedia({
      path: `voice-replies/${Date.now()}-${randomUUID()}.ogg`,
      data: new Uint8Array(synthesized.audio),
      contentType: synthesized.mimeType,
      expiresInSeconds: 3600,
    });
  } catch (error) {
    console.warn("[voice] voice reply unavailable; sending text only", {
      language: input.language,
      reason: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}
