import "server-only";

import { SarvamAIClient } from "sarvamai";
import { serverEnv } from "@/lib/env";

/** Model IDs used across SarvDukaan. Keep in sync with the README. */
export const SARVAM_MODELS = {
  stt: "saaras:v4",
  chat: "sarvam-105b-conversations",
  translate: "mayura:v1",
  translateAll: "sarvam-translate:v1",
  tts: "bulbul:v4-flash",
} as const;

let cachedClient: SarvamAIClient | null = null;

/** Returns a shared Sarvam AI client. Server-side only. */
export function getSarvamClient(): SarvamAIClient {
  if (!cachedClient) {
    cachedClient = new SarvamAIClient({
      apiSubscriptionKey: serverEnv.sarvamApiKey(),
    });
  }
  return cachedClient;
}
