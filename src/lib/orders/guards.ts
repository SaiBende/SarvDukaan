import { safeSlice } from "@/lib/privacy";
import {
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_DELIVERY_TIME_LENGTH,
} from "./limits";
import { normalizePaymentMode, type OrderItemDraft } from "./schemas";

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
  return trimmed.length > 0 ? safeSlice(trimmed, MAX_ORDER_ADDRESS_LENGTH) : null;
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
  if (cleaned.length > MAX_ORDER_DELIVERY_TIME_LENGTH) {
    return { value: null, invalid: true };
  }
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

const EXPLICIT_NEW_ORDER_PATTERNS = [
  /\b(?:new|another|separate|different|second|next)\s+order\b/i,
  /\b(?:naya|nayi|alag|doosra|dusra|dusri|dusre)\s+order\b/i,
  /\b(?:ek\s+aur|one\s+more)\s+order\b/i,
  /(?:नया|नई|अलग|दूसरा|दूसरी|नवीन|वेगळी|वेगळा)\s*ऑर्डर/u,
  /ऑर्डर\s*(?:अलग|वेगळी)/u,
];

/**
 * True when a customer explicitly asks for a separate new order while an
 * earlier confirmed order is still waiting for the shopkeeper. Without this
 * marker, item messages on a confirmed order add to that order instead.
 */
export function isExplicitNewOrderIntent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 200) return false;
  return EXPLICIT_NEW_ORDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

const VAGUE_ITEM_NAMES = new Set([
  "item",
  "items",
  "something",
  "anything",
  "stuff",
  "things",
  "thing",
  "saman",
  "saaman",
  "samman",
  "kuch",
  "kuchh",
  "grocery",
  "groceries",
  "order",
  "list",
  "cheez",
  "cheeze",
  "cheezen",
  "chiz",
  "vastu",
  "वस्तू",
  "सामान",
  "कुछ",
  "आइटम",
  "ऑर्डर",
  "वस्तु",
  "चीज़",
  "चीज",
  "चीजें",
  "माल",
]);

function normalizeItemName(name: string): string {
  return name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:'"“”‘’()\-–—]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeOnlyQuantity(name: string): boolean {
  const normalized = normalizeItemName(name);
  if (!normalized) return true;
  return /^(?:\d+(?:\.\d+)?\s*)?(?:kg|kgs|kilo|kilos|g|gm|gram|grams|litre|liter|ltr|l|ml|packet|packets|pack|piece|pieces|pcs|dozen)?$/i.test(
    normalized,
  );
}

function isAmbiguousItemName(name: string): boolean {
  const normalized = normalizeItemName(name);
  if (!normalized || normalized.length < 2) return true;
  if (VAGUE_ITEM_NAMES.has(normalized)) return true;
  return looksLikeOnlyQuantity(normalized);
}

const WEIGHT_VOLUME_UNITS = new Set([
  "kg",
  "kgs",
  "kilo",
  "kilos",
  "kilogram",
  "kilograms",
  "litre",
  "liter",
  "litres",
  "liters",
  "ltr",
  "l",
]);
const SMALL_WEIGHT_VOLUME_UNITS = new Set([
  "g",
  "gm",
  "gms",
  "gram",
  "grams",
  "ml",
  "millilitre",
  "milliliter",
  "millilitres",
  "milliliters",
]);
const COUNT_UNITS = new Set([
  "packet",
  "packets",
  "pack",
  "packs",
  "piece",
  "pieces",
  "pc",
  "pcs",
  "dozen",
  "dozens",
  "bottle",
  "bottles",
  "box",
  "boxes",
  "bar",
  "bars",
  "sachet",
  "sachets",
  "pouch",
  "pouches",
  "tube",
  "tubes",
  "tin",
  "tins",
  "can",
  "cans",
  "biscuit",
  "biscuits",
  "soap",
  "soaps",
  "egg",
  "eggs",
  "bunch",
  "bunches",
]);

const MAX_WEIGHT_VOLUME_QUANTITY = 100;
const MAX_SMALL_WEIGHT_VOLUME_QUANTITY = 100_000;
const MAX_COUNT_QUANTITY = 500;
const MAX_UNKNOWN_UNIT_QUANTITY = 1_000;

function isAbsurdQuantity(quantity: number, unit: string | null): boolean {
  if (!Number.isFinite(quantity) || quantity <= 0) return true;
  const normalizedUnit = (unit ?? "").trim().toLowerCase();
  if (WEIGHT_VOLUME_UNITS.has(normalizedUnit)) {
    return quantity > MAX_WEIGHT_VOLUME_QUANTITY;
  }
  if (SMALL_WEIGHT_VOLUME_UNITS.has(normalizedUnit)) {
    return quantity > MAX_SMALL_WEIGHT_VOLUME_QUANTITY;
  }
  if (COUNT_UNITS.has(normalizedUnit)) {
    return quantity > MAX_COUNT_QUANTITY;
  }
  return quantity > MAX_UNKNOWN_UNIT_QUANTITY;
}

export type ItemGuardIssue =
  | { kind: "ambiguous_item"; name: string }
  | { kind: "absurd_quantity"; name: string; quantity: number; unit: string | null };

export type GuardableOrderItem = Pick<OrderItemDraft, "name" | "quantity" | "unit">;

/**
 * Deterministic guards for item extraction mistakes the model can make:
 * vague item names ("saman", "kuch") and implausibly large quantities.
 * These block confirmation and become localised clarifying questions.
 */
export function findItemIssues(items: readonly GuardableOrderItem[]): ItemGuardIssue[] {
  const issues: ItemGuardIssue[] = [];
  for (const item of items) {
    const name = item.name.trim();
    if (isAmbiguousItemName(name)) {
      issues.push({ kind: "ambiguous_item", name });
    }
    if (item.quantity !== null && isAbsurdQuantity(item.quantity, item.unit)) {
      issues.push({
        kind: "absurd_quantity",
        name,
        quantity: item.quantity,
        unit: item.unit,
      });
    }
  }
  return issues;
}

export type ShopkeeperAction =
  | "approve_udhaar"
  | "reject_udhaar"
  | "deliver"
  | "record_payment";

export interface ShopkeeperCommand {
  actions: ShopkeeperAction[];
  ref: string | null;
}

// "udhaar" + a request to approve in Hindi/Marathi.
const APPROVE_UDHAAR_RE =
  /\b(?:approve|approved|approval)\b|\b(?:udhaar|udhar|khata)\s+(?:ok|okay|theek|thik|haan|han|yes|chalega|done)\b|उधार(?:ी)?\s*(?:ठीक|हाँ|हां|होय|मंजूर|स्वीकार)|(?:मंजूर|स्वीकार)/iu;
// Explicit rejection verbs are unambiguous commands. Negated phrases like
// "udhaar nahi" also appear in pricing replies ("udhaar nahi, total 170"), so
// they only count when the message is shaped like a command (no pricing text).
const EXPLICIT_REJECT_RE =
  /\b(?:reject|rejected|decline|declined)\b|(?:नकार|नाकार|नामंजूर|अस्वीकार)/iu;
const UDHAAR_REJECT_PHRASE_RE =
  /\b(?:udhaar|udhar|khata)\s+(?:nahi|nahin|na|cancel)\b|\b(?:nahi|nahin|na|cancel)\s+(?:udhaar|udhar|khata)\b|उधार(?:ी)?\s*(?:नहीं|ना|नको|नाही|रद्द)|(?:नहीं|ना|नको|नाही)\s*उधार(?:ी)?/iu;
const PRICING_TEXT_HINT_RE =
  /\d|₹|\b(?:total|rupees?|rupaye?|rs|price|charge|delivery|available|stock|subtotal)\b|(?:कुल|दाम|कीमत|किंमत|उपलब्ध|डिलीवरी|डिलिव्हरी|चार्ज)/iu;
const DELIVERED_RE =
  /\bdeliver(?:ed)?\b|\bdelivery\s+(?:done|complete|completed|ho\s+gayi|ho\s+gaya|kar\s+diya|kar\s+di)\b|डिलीवर(?!ी)|डिलीवरी\s*(?:हो\s*गई|हो\s*गया|हो\s*गयी|कर\s*दी|कर\s*दिया)|पहुंचा|पहुँचा|पहोचव|पोहोचव|पोहोचले|पोहोचली/iu;
const PAYMENT_RE =
  /\b(?:paid|payment\s+(?:received|recieved|done|complete|completed|mil\s+gaya|mil\s+gayi|ho\s+gaya|ho\s+gayi)|received\s+payment|cash\s+received|upi\s+received|paisa\s+mil\s+gaya|paise\s+mil\s+gaye|paisa\s+aa\s+gaya|paise\s+aa\s+gaye)\b|पेमेंट\s*(?:मिल|हो\s*गया|हो\s*गई)|भुगतान\s*(?:मिल|हो\s*गया|हो\s*गई)|पैसे\s*(?:मिल|आ)\s*गए|पैसे\s*मिळाले|पेमेंट\s*मिळाले/iu;

/**
 * Parses short, explicit shopkeeper commands for delivery, payment and
 * udhaar approval. Pricing replies like "atta nahi hai, total 250" do not
 * match because commands require explicit action words.
 */
export function parseShopkeeperCommand(text: string): ShopkeeperCommand | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 200) return null;

  const actions: ShopkeeperAction[] = [];
  const withoutRef = trimmed.replace(/#\s*[a-z0-9]{4,8}\b/gi, " ");
  const reject =
    EXPLICIT_REJECT_RE.test(trimmed) ||
    (UDHAAR_REJECT_PHRASE_RE.test(trimmed) &&
      !PRICING_TEXT_HINT_RE.test(withoutRef));
  const approve = !reject && APPROVE_UDHAAR_RE.test(trimmed);
  if (reject) actions.push("reject_udhaar");
  if (approve) actions.push("approve_udhaar");
  if (DELIVERED_RE.test(trimmed)) actions.push("deliver");
  if (PAYMENT_RE.test(trimmed)) actions.push("record_payment");

  if (actions.length === 0) return null;
  return { actions, ref: extractOrderRef(trimmed) };
}

const KHATA_QUERY_WORDS =
  "kitna|kitne|kitni|balance|baki|baaki|bakaya|due|dikhao|dikha|batao|bata|bataiye|show|check|total|open|pending|kya|summary|report|list|details|detail|statement|history|entries|entry|ledger|records|record|hisaab|hisab|vivran|transactions|outstanding";
const KHATA_QUERY_WORDS_DEVA =
  "कितन|किती|बाकी|बकाया|शिल्लक|बताइए|बताओ|बतावा|दिखाइए|दिखाओ|विवरण|हिसाब|हिशोब|यादी|तपशील|माहिती|नोंद|नोंदी|लिस्ट|डिटेल|जानकारी|एकूण";

const KHATA_INTENT_PATTERNS = [
  // Bare "khata?" or "mera khata batao".
  /^(?:(?:mera|meri|my)\s+)?(?:khata|khatha|khatabook)(?:\s+(?:hai|batao|bata|dikhao|check|please|pls))?\s*[?.!]?$/i,
  /^(?:(?:mera|meri|my)\s+)?(?:udhaar|udhar)\s+(?:khata|khatha)\s*[?.!]?$/i,
  new RegExp(
    `\\b(?:khata|khatha|khatabook|udhaar|udhar)\\b.{0,28}\\b(?:${KHATA_QUERY_WORDS})\\b`,
    "i",
  ),
  new RegExp(
    `\\b(?:${KHATA_QUERY_WORDS})\\b.{0,28}\\b(?:khata|khatha|khatabook|udhaar|udhar)\\b`,
    "i",
  ),
  /\b(?:udhaar|udhar)\b.{0,24}\b(?:kitna|kitne|kitni|balance|baki|baaki|bakaya|due|total)\b/i,
  /^(?:(?:mera|meri|my)\s+)?(?:udhaar|udhar)(?:\s+(?:kitna|kitne|balance|baki|baaki))?\s*[?.!]?$/i,
  new RegExp(
    `(?:खाता|खाते|खातं|खात्या|बकाया|उधारी|उधार).{0,20}(?:${KHATA_QUERY_WORDS_DEVA})`,
    "u",
  ),
  new RegExp(
    `(?:${KHATA_QUERY_WORDS_DEVA}).{0,20}(?:खाता|खाते|खातं|खात्या|उधारी|उधार)`,
    "u",
  ),
];

/**
 * True when a customer is asking for their outstanding khata/udhaar balance.
 * Order messages like "2 kg atta khata pe" are deliberately not matched.
 */
export function isKhataIntent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return KHATA_INTENT_PATTERNS.some((pattern) => pattern.test(trimmed));
}

const EXPLICIT_KHATA_QUERY_RE = new RegExp(
  `\\b(?:kitna|kitne|kitni|balance|baki|baaki|bakaya|due|dikhao|dikha|batao|bata|bataiye|show|check|total|summary|report|list|details|detail|statement|history|entries|entry|ledger|records|record|hisaab|hisab|vivran|transactions|outstanding)\\b|(?:कितन|किती|बाकी|बकाया|शिल्लक|बताइए|बताओ|बतावा|दिखाइए|दिखाओ|विवरण|हिसाब|हिशोब|यादी|तपशील|माहिती|नोंद|नोंदी|लिस्ट|डिटेल|जानकारी|एकूण)`,
  "iu",
);

/**
 * True when the message explicitly asks how much is owed, as opposed to a
 * bare "khata"/"udhaar" reply that may just be answering the payment prompt.
 */
export function isKhataBalanceQuery(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return isKhataIntent(trimmed) && EXPLICIT_KHATA_QUERY_RE.test(trimmed);
}

const KHATA_HISTORY_WORDS =
  "history|details|detail|list|statement|entries|entry|ledger|records|record|hisaab|hisab|vivran|transactions";
const KHATA_HISTORY_WORDS_DEVA =
  "विवरण|हिसाब|हिशोब|यादी|तपशील|माहिती|नोंद|नोंदी|लिस्ट|डिटेल|जानकारी";

const KHATA_HISTORY_PATTERNS = [
  new RegExp(
    `\\b(?:khata|khatha|khatabook|udhaar|udhar)\\b.{0,24}\\b(?:${KHATA_HISTORY_WORDS})\\b`,
    "i",
  ),
  new RegExp(
    `\\b(?:${KHATA_HISTORY_WORDS})\\b.{0,24}\\b(?:khata|khatha|khatabook|udhaar|udhar)\\b`,
    "i",
  ),
  new RegExp(
    `(?:खाता|खाते|खातं|खात्या|उधारी|उधार).{0,20}(?:${KHATA_HISTORY_WORDS_DEVA})`,
    "u",
  ),
  new RegExp(
    `(?:${KHATA_HISTORY_WORDS_DEVA}).{0,20}(?:खाता|खाते|खातं|खात्या|उधारी|उधार)`,
    "u",
  ),
];

/**
 * True when a customer wants their recent khata entries (credits and
 * repayments) rather than just the outstanding balance.
 */
export function isKhataHistoryIntent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return KHATA_HISTORY_PATTERNS.some((pattern) => pattern.test(trimmed));
}

const SHOP_KHATA_QUERY_WORDS =
  "summary|report|list|details|detail|statement|history|entries|entry|ledger|records|record|hisaab|hisab|vivran|transactions|dikhao|dikha|batao|bata|bataiye|kitna|kitne|kitni|kis\\s+kis|kaun\\s+kaun|balance|baki|baaki|bakaya|due|outstanding|sabka|sabki|sabhi|sabko|everyone|everybody";
const SHOP_KHATA_QUERY_WORDS_DEVA =
  "सारांश|रिपोर्ट|लिस्ट|विवरण|हिसाब|हिशोब|यादी|तपशील|माहिती|नोंद|नोंदी|डिटेल|जानकारी|कितन|किती|बाकी|बकाया|शिल्लक|बताओ|बताइए|बतावा|दिखाओ|दिखाइए|सभी|सबका|सबकी";
const SHOP_KHATA_LEDGER_WORD =
  "(?:\\b(?:khata|khatha|khatabook|udhaar|udhar)\\b|खाता|खाते|खातं|खात्या|उधारी|उधार)";

const SHOP_KHATA_SUMMARY_PATTERNS = [
  // Bare "khata?" / "udhaar" or with a short polite verb.
  /^(?:(?:mera|meri|my|shop|dukaan|dukan)\s+)?(?:khata|khatha|khatabook|udhaar|udhar)(?:\s+(?:hai|batao|bata|dikhao|check|please|pls))?\s*[?.!]?$/i,
  new RegExp(
    `${SHOP_KHATA_LEDGER_WORD}.{0,28}\\b(?:${SHOP_KHATA_QUERY_WORDS})\\b`,
    "i",
  ),
  new RegExp(
    `\\b(?:${SHOP_KHATA_QUERY_WORDS})\\b.{0,28}${SHOP_KHATA_LEDGER_WORD}`,
    "i",
  ),
  new RegExp(
    `${SHOP_KHATA_LEDGER_WORD}.{0,20}(?:${SHOP_KHATA_QUERY_WORDS_DEVA})`,
    "u",
  ),
  new RegExp(
    `(?:${SHOP_KHATA_QUERY_WORDS_DEVA}).{0,20}${SHOP_KHATA_LEDGER_WORD}`,
    "u",
  ),
  /^(?:मेरा\s+)?(?:खाता|खाते|खातं|खात्या|उधारी|उधार)\s*(?:बताओ|दिखाओ|कितना|किती)?\s*[?।.!]?$/u,
];

/**
 * True when a shopkeeper is asking for the shop-wide khata report (outstanding
 * balances per customer). Deliberately narrower than `isKhataIntent` so
 * pricing replies that mention udhaar and a total (for example "udhaar nahi,
 * total 170") are never mistaken for a report request.
 */
export function isShopkeeperKhataSummaryIntent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 160) return false;
  return SHOP_KHATA_SUMMARY_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export interface KhataReminderCommand {
  /** Remind every customer with an outstanding balance (batched). */
  all: boolean;
  /** Phone digits (4-10) identifying one customer, or null when not targeted. */
  phoneSuffix: string | null;
}

const KHATA_REMINDER_WORD_RE =
  /(?:remind(?:er)?|yaad\s+dil\w*|रिमाइंडर|याद\s+दिला\w*|आठवण)/iu;
const KHATA_REMINDER_LEDGER_RE =
  /(?:\b(?:khata|khatha|khatabook|udhaar|udhar)\b|खाता|खाते|खातं|खात्या|उधारी|उधार)/iu;
const KHATA_REMINDER_ALL_RE =
  /\b(?:all|everyone|everybody|sabko|sab\s*ko|sabhi|sab|sare|saare|all\s+customers|sabhi\s+customers)\b|सभी|सबको|सर्व|सगळ्यां/iu;

/**
 * Parses shopkeeper khata reminder commands such as "remind khata all",
 * "khata reminder 9876543210" or "udhaar yaad dilao sabko". A reminder command
 * always names khata/udhaar plus a reminder verb, so pricing replies and
 * delivery/payment commands are not matched.
 */
export function parseKhataReminderCommand(
  text: string,
): KhataReminderCommand | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 160) return null;
  if (
    !KHATA_REMINDER_WORD_RE.test(trimmed) ||
    !KHATA_REMINDER_LEDGER_RE.test(trimmed)
  ) {
    return null;
  }

  const all = KHATA_REMINDER_ALL_RE.test(trimmed);

  // Treat a single formatted phone number (for example "+91 98765 43210") as
  // one candidate while keeping separately delimited numbers apart. Multiple
  // numbers, or a number mixed with "all", are ambiguous and should not turn
  // into a reminder for an accidental suffix such as a year ("all 2026").
  const removeRef = /#[a-z0-9]{4,8}\b/gi;
  const withoutRef = trimmed.replace(removeRef, " ");
  const candidates = [...withoutRef.matchAll(/\+?\d(?:[\s\-().]*\d)*/g)]
    .map((match) => match[0].replace(/\D/g, ""))
    .filter((digits) => digits.length >= 4);

  if (all && candidates.length > 0) return null;
  if (candidates.length > 1) return null;
  if (candidates.length === 0) return { all, phoneSuffix: null };

  let digits = candidates[0];
  if (digits.length > 15) return null;
  if (digits.length > 10) digits = digits.slice(-10);
  return { all: false, phoneSuffix: digits };
}

export interface ExistingOrderItemForMerge {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
}

export interface MergedAddedOrderItems {
  /** Existing item rows whose quantity should be increased. */
  updates: Array<{ id: string; quantity: number }>;
  /** New item rows to append to the order. */
  inserts: OrderItemDraft[];
}

function itemMergeKey(name: string, unit: string | null): string {
  const normalizedUnit = (unit ?? "").trim().toLowerCase();
  return `${normalizeItemName(name)}|${normalizedUnit}`;
}

function roundQuantity(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Merges items the customer adds to an existing confirmed order. Items with
 * the same name and unit have quantities summed; other items are appended.
 * Items without a quantity are always kept as separate lines.
 */
export function mergeAddedOrderItems(
  existing: readonly ExistingOrderItemForMerge[],
  additions: readonly OrderItemDraft[],
): MergedAddedOrderItems {
  const working = existing.map((item) => ({
    id: item.id,
    key: itemMergeKey(item.name, item.unit),
    quantity: item.quantity,
  }));
  const updates = new Map<string, number>();
  const inserts: OrderItemDraft[] = [];

  for (const addition of additions) {
    const key = itemMergeKey(addition.name, addition.unit);
    if (addition.quantity !== null) {
      const existingMatch = working.find(
        (item) => item.key === key && item.quantity !== null,
      );
      if (existingMatch && existingMatch.quantity !== null) {
        const next = roundQuantity(existingMatch.quantity + addition.quantity);
        existingMatch.quantity = next;
        updates.set(existingMatch.id, next);
        continue;
      }

      const insertMatch = inserts.find(
        (item) => itemMergeKey(item.name, item.unit) === key && item.quantity !== null,
      );
      if (insertMatch && insertMatch.quantity !== null) {
        inserts[inserts.indexOf(insertMatch)] = {
          ...insertMatch,
          quantity: roundQuantity(insertMatch.quantity + addition.quantity),
        };
        continue;
      }
    }

    inserts.push({ ...addition });
  }

  return {
    updates: [...updates.entries()].map(([id, quantity]) => ({ id, quantity })),
    inserts,
  };
}
