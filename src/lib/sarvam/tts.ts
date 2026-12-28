import "server-only";

import type { SarvamAI } from "sarvamai";
import { withTimeout } from "@/lib/async";
import { MAX_TTS_CALL_MS } from "@/lib/orders/limits";
import { getSarvamClient, SARVAM_MODELS } from "./client";

export interface SynthesizeInput {
  text: string;
  languageCode: SarvamAI.TextToSpeechLanguage;
  /** Bulbul v4 Flash voice ID. See the Sarvam voices docs for the full list. */
  speaker: SarvamAI.TextToSpeechSpeaker;
  /**
   * OGG/Opus renders as a native WhatsApp voice-note bubble.
   * Defaults to `opus` at 24 kHz.
   */
  outputCodec?: SarvamAI.TextToSpeechOutputAudioCodec;
  sampleRate?: number;
  /** Normalises numbers and currency before synthesis. */
  enablePreprocessing?: boolean;
}

export interface SynthesizedAudio {
  audio: Buffer;
  mimeType: string;
}

const MIME_TYPES: Partial<Record<SarvamAI.TextToSpeechOutputAudioCodec, string>> = {
  opus: "audio/ogg",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  aac: "audio/aac",
  flac: "audio/flac",
  mulaw: "audio/mulaw",
  alaw: "audio/alaw",
  linear16: "audio/pcm",
};

export async function synthesizeSpeech(input: SynthesizeInput): Promise<SynthesizedAudio> {
  const outputCodec = input.outputCodec ?? "opus";

  const response = await withTimeout(
    getSarvamClient().textToSpeech.convert({
      text: input.text,
      language_code: input.languageCode,
      speaker: input.speaker,
      model: SARVAM_MODELS.tts,
      output_audio_codec: outputCodec,
      speech_sample_rate: input.sampleRate ?? 24000,
      enable_preprocessing: input.enablePreprocessing ?? true,
    }),
    MAX_TTS_CALL_MS,
    "Sarvam TTS",
  );

  const encoded = response.audios[0];
  if (!encoded) {
    throw new Error("Sarvam TTS returned no audio");
  }

  return {
    audio: Buffer.from(encoded, "base64"),
    mimeType: MIME_TYPES[outputCodec] ?? "application/octet-stream",
  };
}
