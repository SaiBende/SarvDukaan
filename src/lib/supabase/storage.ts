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

const VOICE_REPLY_FOLDER = "voice-replies";
const STALE_MEDIA_AGE_MS = 24 * 60 * 60 * 1000;
const CLEANUP_LIST_LIMIT = 100;

type StorageBucketClient = ReturnType<
  ReturnType<typeof createSupabaseAdminClient>["storage"]["from"]
>;

async function removeUploadedObject(
  bucket: StorageBucketClient,
  path: string,
): Promise<void> {
  try {
    await withTimeout(
      bucket.remove([path]),
      MAX_STORAGE_CALL_MS,
      "Supabase media cleanup",
    );
  } catch (error) {
    console.warn("[storage] failed to clean up uploaded media", {
      reason: error instanceof Error ? error.name : "unknown",
    });
  }
}

/**
 * Best-effort cleanup of signed voice-reply objects past their signed-URL
 * lifetime. Runs in the background after a new upload so storage does not grow
 * without bound from random UUID object paths.
 */
async function pruneStaleVoiceReplies(
  bucket: StorageBucketClient,
  currentPath: string,
): Promise<void> {
  try {
    const listed = await withTimeout(
      bucket.list(VOICE_REPLY_FOLDER, { limit: CLEANUP_LIST_LIMIT }),
      MAX_STORAGE_CALL_MS,
      "Supabase media cleanup list",
    );
    if (listed.error || !listed.data || listed.data.length === 0) return;

    const cutoff = Date.now() - STALE_MEDIA_AGE_MS;
    const stale = listed.data
      .filter((entry) => {
        if (!entry.name || !entry.created_at) return false;
        const createdAt = Date.parse(entry.created_at);
        return Number.isFinite(createdAt) && createdAt < cutoff;
      })
      .map((entry) => `${VOICE_REPLY_FOLDER}/${entry.name}`)
      .filter((path) => path !== currentPath);
    if (stale.length === 0) return;

    const removed = await withTimeout(
      bucket.remove(stale),
      MAX_STORAGE_CALL_MS,
      "Supabase media cleanup remove",
    );
    if (removed.error) {
      console.warn("[storage] failed to prune stale voice replies", {
        reason: removed.error.message,
      });
    }
  } catch (error) {
    console.warn("[storage] failed to prune stale voice replies", {
      reason: error instanceof Error ? error.name : "unknown",
    });
  }
}

/**
 * Uploads a short-lived outbound media file (for example a Bulbul voice reply)
 * to a private Supabase Storage bucket and returns a signed HTTPS URL Twilio
 * can fetch. Objects are addressed with random paths and never contain phone
 * numbers or message text. If signing fails the orphan object is removed, and
 * old expired voice-reply objects are pruned best-effort.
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
    await removeUploadedObject(bucket, input.path);
    throw new Error(
      `Supabase media signed URL failed: ${signed.error?.message ?? "no URL returned"}`,
    );
  }

  void pruneStaleVoiceReplies(bucket, input.path);
  return signed.data.signedUrl;
}
