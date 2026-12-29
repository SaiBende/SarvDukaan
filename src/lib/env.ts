import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}

function optionalBoolean(name: string, fallback: boolean): boolean {
  const value = optional(name)?.trim().toLowerCase();
  if (!value) return fallback;
  if (["0", "false", "no", "off"].includes(value)) return false;
  if (["1", "true", "yes", "on"].includes(value)) return true;
  return fallback;
}

/**
 * Server-side environment accessors.
 * Values are read lazily so builds and static pages do not require secrets.
 */
export const serverEnv = {
  sarvamApiKey: () => required("SARVAM_API_KEY"),
  twilioAccountSid: () => required("TWILIO_ACCOUNT_SID"),
  twilioAuthToken: () => required("TWILIO_AUTH_TOKEN"),
  twilioWhatsappNumber: () => required("TWILIO_WHATSAPP_NUMBER"),
  shopkeeperPhone: () => required("SHOPKEEPER_PHONE"),
  shopName: () => optional("SHOP_NAME") ?? "SarvDukaan Kirana",
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseSecretKey: () => required("SUPABASE_SECRET_KEY"),
  supabasePublishableKey: () => optional("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  mediaBucket: () => optional("SUPABASE_MEDIA_BUCKET") ?? "sarvdukaan-media",
  voiceRepliesEnabled: () => optionalBoolean("VOICE_REPLIES_ENABLED", true),
  voiceTransliterationEnabled: () =>
    optionalBoolean("VOICE_TRANSLITERATION_ENABLED", false),
} as const;
