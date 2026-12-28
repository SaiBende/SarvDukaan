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

async function translateQuestion(
  question: string,
  language: ReplyLanguage,
): Promise<string | null> {
  const target = targetFor(language);
  try {
    if (!serverEnv.sarvamApiKey()) return null;
    const translated = await translateText({
      text: question,
      sourceLanguage: "auto",
      targetLanguage: target.languageCode,
      mode: "modern-colloquial",
      ...(target.outputScript ? { outputScript: target.outputScript } : {}),
    });
    const trimmed = safeSlice(translated.trim(), MAX_ORDER_QUESTION_LENGTH);
    return trimmed.length > 0 ? trimmed : null;
  } catch (error) {
    console.warn("[mayura] question translation failed; using fallback copy", {
      language,
      reason: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}

/**
 * Localises model-generated clarifying questions with Mayura when they arrive
 * in another language or script (for example an English question for a Hindi
 * customer or Hindi for a Marathi customer). Questions that already match the
 * reply language are passed through; failed translations fall back to the
 * deterministic localised generic question instead of leaking a foreign one.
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

  const localized: string[] = [];
  for (const question of candidates) {
    if (questionMatchesReplyLanguage(question, language)) {
      localized.push(question);
      continue;
    }
    const translated = await translateQuestion(question, language);
    const usable =
      translated && questionMatchesReplyLanguage(translated, language)
        ? translated
        : null;
    localized.push(usable ?? buildGenericClarification(language));
  }

  return sanitizeClarifyingQuestions(localized, language);
}
