import "server-only";

import { serverEnv } from "@/lib/env";
import { translateText } from "@/lib/sarvam/translate";
import {
  MAX_ORDER_QUESTION_LENGTH,
  MAX_ORDER_QUESTIONS,
} from "@/lib/orders/limits";
import {
  buildGenericClarification,
  questionMatchesReplyLanguage,
  sanitizeClarifyingQuestions,
  type ReplyLanguage,
} from "./conversation";
import { safeSlice } from "@/lib/privacy";

interface LocalizationTarget {
  languageCode: "hi-IN" | "mr-IN" | "en-IN";
  outputScript?: "roman";
}

function targetFor(language: ReplyLanguage): LocalizationTarget {
  switch (language) {
    case "marathi":
      return { languageCode: "mr-IN" };
    case "english":
      return { languageCode: "en-IN" };
    case "hindi":
      return { languageCode: "hi-IN" };
    case "hinglish":
      return { languageCode: "hi-IN", outputScript: "roman" };
  }
}

async function translateQuestionBatch(
  questions: readonly string[],
  language: ReplyLanguage,
): Promise<Array<string | null>> {
  const target = targetFor(language);
  try {
    if (!serverEnv.sarvamApiKey()) return questions.map(() => null);
    const input =
      questions.length === 1
        ? questions[0]
        : questions.map((question, index) => `${index + 1}. ${question}`).join("\n");
    const translated = await translateText({
      text: input,
      sourceLanguage: "auto",
      targetLanguage: target.languageCode,
      mode: "modern-colloquial",
      ...(target.outputScript ? { outputScript: target.outputScript } : {}),
    });
    const lines = translated
      .split(/\r?\n/)
      .map((line) =>
        safeSlice(
          line.trim().replace(/^(?:\d+[.)]|[-*•])\s*/, ""),
          MAX_ORDER_QUESTION_LENGTH,
        ),
      )
      .filter((line) => line.length > 0);
    if (lines.length === questions.length) return lines;
    if (questions.length === 1) {
      const trimmed = safeSlice(translated.trim(), MAX_ORDER_QUESTION_LENGTH);
      return [trimmed.length > 0 ? trimmed : null];
    }
    return questions.map(() => null);
  } catch (error) {
    console.warn("[mayura] question translation failed; using fallback copy", {
      language,
      reason: error instanceof Error ? error.name : "unknown",
    });
    return questions.map(() => null);
  }
}

/**
 * Localises model-generated clarifying questions with Mayura when they arrive
 * in another language or script (for example an English question for a Hindi
 * customer or Hindi for a Marathi customer). Questions that already match the
 * reply language are passed through; all questions needing translation are
 * batched into one Mayura call to reduce cost/latency. Failed translations fall
 * back to the deterministic localised generic question instead of leaking a
 * foreign one.
 */
export async function localizeClarifyingQuestions(
  questions: readonly string[],
  language: ReplyLanguage,
): Promise<string[]> {
  const candidates = questions
    .filter((question): question is string => typeof question === "string")
    .map((question) => question.trim())
    .filter((question) => question.length > 0)
    .slice(0, MAX_ORDER_QUESTIONS);
  if (candidates.length === 0) return [];

  const needsTranslation = candidates
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => !questionMatchesReplyLanguage(question, language));
  if (needsTranslation.length === 0) {
    return sanitizeClarifyingQuestions(candidates, language);
  }

  const translatedBatch = await translateQuestionBatch(
    needsTranslation.map(({ question }) => question),
    language,
  );
  const translations = new Map<number, string | null>();
  needsTranslation.forEach(({ index }, batchIndex) => {
    translations.set(index, translatedBatch[batchIndex] ?? null);
  });

  const localized = candidates.map((question, index) => {
    if (questionMatchesReplyLanguage(question, language)) return question;
    const translated = translations.get(index);
    return translated && questionMatchesReplyLanguage(translated, language)
      ? translated
      : buildGenericClarification(language);
  });

  return sanitizeClarifyingQuestions(localized, language);
}
