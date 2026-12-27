import "server-only";

import { dbError, type DbClient } from "./client";

const DEFAULT_LOCK_TTL_SECONDS = 90;
const DEFAULT_MAX_WAIT_MS = 25_000;
const DEFAULT_RETRY_MS = 350;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function tryAcquireConversationLock(
  db: DbClient,
  phone: string,
  ttlSeconds = DEFAULT_LOCK_TTL_SECONDS,
): Promise<boolean> {
  const { data, error } = await db.rpc("acquire_conversation_lock", {
    p_phone: phone,
    p_ttl_seconds: ttlSeconds,
  });

  if (error) throw dbError("Failed to acquire conversation lock", error);
  return data === true;
}

export async function releaseConversationLock(
  db: DbClient,
  phone: string,
): Promise<void> {
  const { error } = await db.rpc("release_conversation_lock", {
    p_phone: phone,
  });
  if (error) throw dbError("Failed to release conversation lock", error);
}

export interface ConversationLockOptions {
  maxWaitMs?: number;
  retryMs?: number;
  ttlSeconds?: number;
}

/**
 * Serialises processing per sender phone. Burst messages from the same
 * WhatsApp number arrive as parallel `after()` jobs; the later job waits for
 * the earlier one to finish before reading or writing order state.
 */
export async function withConversationLock<T>(
  db: DbClient,
  phone: string,
  fn: () => Promise<T>,
  options: ConversationLockOptions = {},
): Promise<T> {
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const retryMs = options.retryMs ?? DEFAULT_RETRY_MS;
  const deadline = Date.now() + maxWaitMs;

  let acquired = false;
  const firstAttempt = await tryAcquireConversationLock(
    db,
    phone,
    options.ttlSeconds,
  );
  if (firstAttempt) {
    acquired = true;
  } else {
    while (Date.now() < deadline) {
      await sleep(retryMs + Math.floor(Math.random() * 120));
      const attempt = await tryAcquireConversationLock(
        db,
        phone,
        options.ttlSeconds,
      );
      if (attempt) {
        acquired = true;
        break;
      }
    }
  }

  if (!acquired) {
    throw new Error("Conversation is busy and could not be locked in time");
  }

  try {
    return await fn();
  } finally {
    try {
      await releaseConversationLock(db, phone);
    } catch (error) {
      console.error("[db] failed to release conversation lock", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
