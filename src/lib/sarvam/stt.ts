import "server-only";

import type { SarvamAI } from "sarvamai";
import { withTimeout } from "@/lib/async";
import { MAX_STT_CALL_MS } from "@/lib/orders/limits";
import { getSarvamClient, SARVAM_MODELS } from "./client";

export type SpeechMode = "transcribe" | "translate" | "verbatim" | "translit" | "codemix";

export type SpeechLanguageCode = SarvamAI.SpeechToTextLanguage;

export interface TranscribeInput {
  /** Audio file, e.g. a Twilio voice note (OGG/Opus, 30 seconds or less). */
  audio: File;
  /** Use `codemix` for Hinglish and Marathi-English voice notes. */
  mode?: SpeechMode;
  /** Defaults to auto-detection. */
  languageCode?: SpeechLanguageCode;
  /** Optional vocabulary hints (brand names, places) for Saaras v4. */
  keyterms?: string[];
}

export interface TranscriptResult {
  transcript: string;
  languageCode: string | null;
  languageProbability: number | null;
  requestId: string | null;
}

export async function transcribeAudio(input: TranscribeInput): Promise<TranscriptResult> {
  const response = await withTimeout(
    getSarvamClient().speechToText.transcribe({
      file: input.audio,
      model: SARVAM_MODELS.stt,
      mode: input.mode ?? "codemix",
      language_code: input.languageCode ?? "unknown",
      keyterms: input.keyterms,
    }),
    MAX_STT_CALL_MS,
    "Sarvam STT",
  );

  return {
    transcript: response.transcript,
    languageCode: response.language_code ?? null,
    languageProbability: response.language_probability ?? null,
    requestId: response.request_id ?? null,
  };
}
