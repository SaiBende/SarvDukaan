import "server-only";

import type { SarvamAI } from "sarvamai";
import { withTimeout } from "@/lib/async";
import { MAX_TRANSLATE_CALL_MS } from "@/lib/orders/limits";
import { getSarvamClient, SARVAM_MODELS } from "./client";

export interface TranslateInput {
  text: string;
  sourceLanguage: SarvamAI.TranslateSourceLanguage;
  targetLanguage: SarvamAI.TranslateTargetLanguage;
  /** Mayura mode; defaults to conversational phrasing. */
  mode?: SarvamAI.TranslateMode;
  /** Optional post-processing script, e.g. `roman` for Hinglish output. */
  outputScript?: SarvamAI.TransliterateMode;
  numeralsFormat?: SarvamAI.NumeralsFormat;
}

/**
 * Translates message text between Indian languages and English using Mayura.
 * Do not pass item names or numeric fields here — keep the canonical order in
 * structured data and translate only human-readable text.
 */
export async function translateText(input: TranslateInput): Promise<string> {
  const response = await withTimeout(
    getSarvamClient().text.translate({
      input: input.text,
      source_language_code: input.sourceLanguage,
      target_language_code: input.targetLanguage,
      model: SARVAM_MODELS.translate,
      mode: input.mode ?? "modern-colloquial",
      ...(input.outputScript ? { output_script: input.outputScript } : {}),
      ...(input.numeralsFormat ? { numerals_format: input.numeralsFormat } : {}),
    }),
    MAX_TRANSLATE_CALL_MS,
    "Mayura translate",
  );

  return response.translated_text;
}

export interface TransliterateInput {
  text: string;
  sourceLanguage: SarvamAI.TransliterateSourceLanguage;
  targetLanguage: SarvamAI.TranslatiterateTargetLanguage;
  numeralsFormat?: SarvamAI.NumeralsFormat;
  spokenForm?: boolean;
}

/** Converts text between scripts, e.g. Roman Hinglish ↔ Devanagari. */
export async function transliterateText(input: TransliterateInput): Promise<string> {
  const response = await withTimeout(
    getSarvamClient().text.transliterate({
      input: input.text,
      source_language_code: input.sourceLanguage,
      target_language_code: input.targetLanguage,
      numerals_format: input.numeralsFormat,
      spoken_form: input.spokenForm,
    }),
    MAX_TRANSLATE_CALL_MS,
    "Mayura transliterate",
  );

  return response.transliterated_text;
}

export interface LanguageIdentification {
  languageCode: string | null;
  scriptCode: string | null;
}

/** Detects the language and script of a short text message. */
export async function identifyLanguage(text: string): Promise<LanguageIdentification> {
  const response = await withTimeout(
    getSarvamClient().text.identifyLanguage({ input: text }),
    MAX_TRANSLATE_CALL_MS,
    "Mayura identify language",
  );

  return {
    languageCode: response.language_code ?? null,
    scriptCode: response.script_code ?? null,
  };
}
