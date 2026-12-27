import { normalizePaymentMode } from "./schemas";

/** Short, human-friendly order reference shown in customer and shopkeeper messages. */
export function orderRef(orderId: string): string {
  const compact = orderId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return compact.slice(-6) || "ORDER";
}

/** Reads an explicit order reference (e.g. "#AB12CD") from a message. */
export function extractOrderRef(text: string): string | null {
  const match = /(?:^|\s)#\s*([a-z0-9]{4,8})\b/i.exec(text);
  return match ? match[1].toUpperCase() : null;
}

export function mentionsCardPayment(text: string): boolean {
  return /\b(?:credit\s*card|debit\s*card|card|visa|mastercard|rupay\s*card)\b|क्रेडिट\s*कार्ड|डेबिट\s*कार्ड|कार्ड/iu.test(
    text,
  );
}

/**
 * Maps free-form payment text from a customer message when the model missed it.
 * Card phrases deliberately return null; the bot asks the customer to choose
 * COD/UPI/Udhaar instead of silently treating a card as udhaar.
 */
export function paymentModeFromText(text: string): ReturnType<typeof normalizePaymentMode> {
  if (mentionsCardPayment(text)) return null;
  return normalizePaymentMode(text);
}

const VAGUE_ADDRESS_RE =
  /^(?:ghar(?:\s+(?:par|pe|ka|ki))?|home|same(?:\s+(?:address|as\s+(?:last|before|usual|last\s+time)))?|usual|default|saved(?:\s+address)?|wahi|wohi|wahi\s+address|wohi\s+address|old(?:\s+address)?|previous(?:\s+address)?|purana|purani|purana\s+address|purani\s+address|yahi|yahi\s+address|yehi|yehi\s+address|isi\s+address|घर|घरी|घरचा|वही|वही\s+पता|पहले\s+वाला|पहले\s+वाली|पुराना|पुरानी|जुना|जुनी|तेच|तेच\s+पत्ता)$/iu;

export function isVagueAddress(value: string | null | undefined): boolean {
  if (!value) return true;
  const normalized = value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:'"“”‘’()\-–—]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return true;
  if (VAGUE_ADDRESS_RE.test(normalized)) return true;
  // A full delivery address needs more than a one/two character token.
  return normalized.replace(/[^a-z0-9\u0900-\u097F]/gu, "").length < 5;
}

const ADDRESS_UNIT_PREFIX_RE =
  /^(?:flat|flate|house|home|room|plot|door|shop|office|floor|block|wing|tower|building|bldg|f\s*no|h\s*no|d\s*no|फ्लैट|फ्लॅट|मकान|घर)\b/iu;

function cleanAddress(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed.slice(0, 500) : null;
}

/**
 * Replaces a leading flat/house segment in a saved address, e.g.
 * "Flat 302" + "Flat 4B, Kothrud, Pune 411038" -> "Flat 302, Kothrud, Pune 411038".
 */
function mergeUnitFragment(fragment: string, savedAddress: string): string {
  if (fragment.includes(",")) return fragment;
  const savedParts = savedAddress
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (savedParts.length > 0 && ADDRESS_UNIT_PREFIX_RE.test(savedParts[0])) {
    savedParts[0] = fragment;
    return savedParts.join(", ");
  }
  return `${fragment}, ${savedAddress}`;
}

/**
 * Sanitises an extracted delivery address:
 * - rejects vague phrases ("home", "same address", "ghar") and falls back to
 *   the saved address when one exists
 * - merges a partial flat/house correction into the saved full address
 * - truncates to the database/model limit instead of failing validation
 */
export function sanitizeDeliveryAddress(
  raw: string | null | undefined,
  savedAddress: string | null | undefined,
): string | null {
  const cleaned = cleanAddress(raw);
  const saved = cleanAddress(savedAddress);
  if (!cleaned || isVagueAddress(cleaned)) return saved;

  const normalizedCleaned = cleaned.toLowerCase();
  const normalizedSaved = saved?.toLowerCase() ?? "";
  if (saved && normalizedCleaned === normalizedSaved) return saved;

  if (saved && ADDRESS_UNIT_PREFIX_RE.test(cleaned)) {
    if (normalizedSaved.includes(normalizedCleaned)) return saved;
    return mergeUnitFragment(cleaned, saved);
  }

  return cleaned;
}

const ASAP_RE =
  /^(?:asap|as\s+soon\s+as\s+possible|jaldi(?:\s+se)?|turant|abhi|जल्दी(?:\s+से)?|जल्द\s+से\s+जल्द|तुरंत|अभी|लवकर|त्वरित)$/iu;

const IMPOSSIBLE_TIME_RE =
  /\b(?:yesterday|beeta|beet\s+gaya|guzar\s+gaya|past|never|already\s+passed|kabhi\s+nahi|mat\s+bhejo)\b|बीता|बिता|गुजर|कभी\s+नहीं|कधीही\s+नाही|मागे\s+गेले/iu;

const TIME_PATTERN_RE = new RegExp(
  [
    "\\b\\d{1,3}\\s*(?:min|mins|minute|minutes|hour|hours|hr|hrs|ghanta|ghante|ghanto)(?:\\b|(?=\\s|$))",
    "\\b\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm|baje)(?:\\b|(?=\\s|$))",
    "\\d{1,2}(?:[:.]\\d{2})?\\s*(?:बजे|वाजता|वाजून)",
    "\\b(?:today|aaj|tomorrow|kal|parso|tonight|morning|afternoon|evening|night|subah|savere|dopahar|shaam|sham|raat|now|abhi|jaldi|next\\s+week|agle\\s+hafte|this\\s+week|weekend)\\b",
    "\\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar)\\b",
    "\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b",
    "\\b\\d{1,2}\\s*week\\b",
    "मिनट|मिनिट|घंटा|घंटे|तास|आज|कल|परसों|सुबह|सवेरे|दोपहर|शाम|रात|अभी|जल्दी|आता|उद्या|परवा|सकाळ|दुपार|संध्याकाळ|रात्र|लवकर|सोमवार|मंगळवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|वाजता|बजे",
  ].join("|"),
  "iu",
);

export interface DeliveryTimeValidation {
  /** Normalised delivery time, or null for ASAP/unset. */
  value: string | null;
  /** True when the customer stated something we could not understand as a time. */
  invalid: boolean;
}

/**
 * Normalises the optional delivery time. ASAP-like phrases are stored as null
 * (displayed as ASAP); clearly impossible times or unrecognised text are
 * rejected with a clarification question instead of being silently accepted.
 */
export function validateDeliveryTime(
  raw: string | null | undefined,
): DeliveryTimeValidation {
  const cleaned = cleanAddress(raw);
  if (!cleaned) return { value: null, invalid: false };
  if (ASAP_RE.test(cleaned)) return { value: null, invalid: false };
  if (cleaned.length > 80) return { value: null, invalid: true };
  if (IMPOSSIBLE_TIME_RE.test(cleaned)) return { value: null, invalid: true };
  if (!TIME_PATTERN_RE.test(cleaned)) return { value: null, invalid: true };
  return { value: cleaned, invalid: false };
}

const REORDER_PATTERNS = [
  /\b(?:reorder|repeat(?:\s+(?:order|same))?|same\s+(?:as\s+)?(?:last|previous|usual)(?:\s+(?:time|order))?|last\s+(?:order|wala|wali)|previous\s+order|pichh?la\s+order|pichh?li\s+order|phir\s+se\s+(?:bhej|order|wahi|same)|dobara\s+(?:bhej|order)|wahi\s+(?:last|order|wala)|order\s+again|again\s+order)\b/i,
  /(?:पिछला|पिछली|पिछले)\s*(?:ऑर्डर|ऑर्डर\s+फिर|वाला)?|फिर\s*से\s*(?:भेज|ऑर्डर)|वही\s*(?:ऑर्डर|वाला)|दोबारा\s*(?:भेज|ऑर्डर)|पुन्हा\s*(?:मागव|ऑर्डर|पाठव)|मागची\s*ऑर्डर|तेच\s*ऑर्डर/u,
];

const CHECKOUT_CHANGE_RE =
  /\b(?:address|delivery\s+address|flat|house|room|floor|building|apartment|apt|tower|wing|block|sector|colony|nagar|road|street|lane|marg|pincode|pin\s*code|landmark|near|payment|pay|paid|cod|cash|upi|gpay|google\s*pay|phonepe|paytm|udhaar|udhar|khata|card|credit\s*card|debit\s*card|delivery\s+time|time|baje|kal|aaj|tomorrow|today|shaam|sham|morning|evening|night|change|badlo|badal|update|correct|ghar|home)\b|पता|पत्ता|फ्लैट|मकान|पेमेंट|भुगतान|उधार|उधारी|नकद|वेळ|समय|बदल|सुधार|पत्ता बदल|घर/iu;

/** True when a customer's message appears to change address/payment/time. */
export function isCheckoutChangeIntent(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= 300 && CHECKOUT_CHANGE_RE.test(trimmed);
}

export function isReorderIntent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 140) return false;
  return REORDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function normalizeDeliveryAddressText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
