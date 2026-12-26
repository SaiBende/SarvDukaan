import "server-only";

import { dbError, isUniqueViolation, type DbClient } from "./client";

export interface RecordWebhookEventInput {
  messageSid: string;
  /** Normalised sender phone (E.164). */
  fromPhone: string;
  /** Raw Twilio form parameters, kept for audit and debugging. */
  payload: Record<string, string>;
}

export type RecordWebhookEventResult =
  | { duplicate: false; eventId: string }
  | { duplicate: true; eventId: null };

/**
 * Persists an inbound webhook event.
 * The unique `message_sid` constraint makes duplicate Twilio deliveries
 * (retries or concurrent attempts) detectable without a separate query.
 */
export async function recordWebhookEvent(
  db: DbClient,
  input: RecordWebhookEventInput,
): Promise<RecordWebhookEventResult> {
  const { data, error } = await db
    .from("webhook_events")
    .insert({
      message_sid: input.messageSid,
      from_phone: input.fromPhone,
      payload: input.payload,
    })
    .select("id")
    .single<{ id: string }>();

  if (!error && data) {
    return { duplicate: false, eventId: data.id };
  }

  if (isUniqueViolation(error)) {
    return { duplicate: true, eventId: null };
  }

  throw dbError("Failed to record webhook event", error);
}

export async function markWebhookEventProcessed(
  db: DbClient,
  eventId: string,
): Promise<void> {
  const { error } = await db
    .from("webhook_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("id", eventId);

  if (error) throw dbError("Failed to mark webhook event processed", error);
}
