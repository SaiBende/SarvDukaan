/**
 * Normalises WhatsApp / Twilio phone strings to E.164-ish "+<digits>".
 * Accepts values like "whatsapp:+919876543210", "+919876543210" or "919876543210".
 */
export function normalizeWhatsAppPhone(input: string): string {
  const withoutChannel = input.trim().replace(/^whatsapp:/i, "").trim();
  const compact = withoutChannel.replace(/[\s()-]/g, "");

  if (/^\+\d+$/.test(compact)) return compact;

  const digits = compact.replace(/\D/g, "");
  return digits.length > 0 ? `+${digits}` : compact;
}

export function isSamePhone(a: string, b: string): boolean {
  return normalizeWhatsAppPhone(a) === normalizeWhatsAppPhone(b);
}
