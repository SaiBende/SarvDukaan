import "server-only";

import { withTimeout } from "@/lib/async";
import { serverEnv } from "@/lib/env";
import { MAX_STORAGE_CALL_MS } from "@/lib/orders/limits";
import { createSupabaseAdminClient } from "./admin";

export interface UploadMediaInput {
  path: string;
  data: Uint8Array;
  contentType: string;
  expiresInSeconds?: number;
}

/**
 * Uploads a short-lived outbound media file (for example a Bulbul voice reply)
 * to a private Supabase Storage bucket and returns a signed HTTPS URL Twilio
 * can fetch. Objects are addressed with random paths and never contain phone
 * numbers or message text.
 */
export async function uploadAndSignMedia(
  input: UploadMediaInput,
): Promise<string> {
  const bucket = createSupabaseAdminClient().storage.from(serverEnv.mediaBucket());

  const upload = await withTimeout(
    bucket.upload(input.path, input.data, {
      contentType: input.contentType,
      upsert: false,
    }),
    MAX_STORAGE_CALL_MS,
    "Supabase media upload",
  );
  if (upload.error) {
    throw new Error(`Supabase media upload failed: ${upload.error.message}`);
  }

  const signed = await withTimeout(
    bucket.createSignedUrl(input.path, input.expiresInSeconds ?? 3600),
    MAX_STORAGE_CALL_MS,
    "Supabase signed URL",
  );
  if (signed.error || !signed.data?.signedUrl) {
    throw new Error(
      `Supabase media signed URL failed: ${signed.error?.message ?? "no URL returned"}`,
    );
  }

  return signed.data.signedUrl;
}
