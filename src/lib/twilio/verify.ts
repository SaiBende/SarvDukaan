import "server-only";

import twilio from "twilio";
import { serverEnv } from "@/lib/env";

export interface VerifyTwilioRequestInput {
  signature: string | null;
  /** Full public URL Twilio called, including scheme, host, path and query. */
  url: string;
  params: Record<string, string>;
}

export function isValidTwilioSignature(input: VerifyTwilioRequestInput): boolean {
  if (!input.signature) return false;

  return twilio.validateRequest(
    serverEnv.twilioAuthToken(),
    input.signature,
    input.url,
    input.params,
  );
}
