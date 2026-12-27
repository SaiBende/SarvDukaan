/**
 * Privacy helpers shared by the webhook, logs and reply formatting.
 * Keep message bodies, addresses, profile names and media URLs out of logs and
 * raw webhook audit payloads.
 */

export type SafeWebhookPayload = Record<string, string>;

const WEBHOOK_ALLOWLIST = [
  "MessageSid",
  "SmsMessageSid",
  "AccountSid",
  "MessageType",
  "MessageStatus",
  "NumMedia",
  "NumSegments",
  "ChannelPrefix",
  "ChannelTo",
] as const;

/**
 * Keeps only non-sensitive Twilio metadata for the webhook_events audit row.
 * Body, ProfileName, From/To phone numbers and MediaUrl* are deliberately
 * dropped; the sender phone is already stored separately for rate limiting.
 */
export function sanitizeWebhookPayload(
  params: Record<string, string>,
): SafeWebhookPayload {
  const safe: SafeWebhookPayload = {};
  for (const key of WEBHOOK_ALLOWLIST) {
    const value = params[key];
    if (typeof value === "string" && value.length > 0) {
      safe[key] = value.slice(0, 200);
    }
  }
  return safe;
}

/** Masks phone numbers for logs, keeping the last 4 digits only. */
export function maskPhone(phone: string): string {
  const compact = phone.replace(/\s+/g, "");
  if (compact.length <= 4) return "****";
  return `***${compact.slice(-4)}`;
}

const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/**
 * Scrubs phone numbers and email addresses from arbitrary error/log text.
 * Used before writing unexpected upstream error messages to logs.
 */
export function redactSensitiveText(text: string): string {
  return text
    .replace(EMAIL_RE, "[redacted-email]")
    .replace(PHONE_RE, (match) => maskPhone(match));
}

/** Cleans a WhatsApp profile name before persistence or display. */
export function sanitizeProfileName(name: string | null | undefined): string | null {
  if (typeof name !== "string") return null;
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned.slice(0, 80) : null;
}

function safeSlice(value: string, end: number): string {
  if (end <= 0) return "";
  const slice = value.slice(0, end);
  // Never leave a dangling high surrogate when slicing UTF-16 code units.
  return /[\uD800-\uDBFF]$/.test(slice) ? slice.slice(0, -1) : slice;
}

/** Truncates user-visible free text safely without splitting surrogate pairs. */
export function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  if (maxLength <= 0) return "";
  return `${safeSlice(value, Math.max(0, maxLength - 1))}…`;
}

export { safeSlice };
