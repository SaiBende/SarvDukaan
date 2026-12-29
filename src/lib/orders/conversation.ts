import {
  MAX_ORDER_QUESTION_LENGTH,
  MAX_ORDER_QUESTIONS,
} from "@/lib/orders/limits";
import type { PricingIssue } from "@/lib/orders/pricing";
import { orderRef, type ItemGuardIssue } from "@/lib/orders/guards";
import { formatKhataDate } from "@/lib/orders/khata";
import { roundMoney, type OrderItemDraft } from "@/lib/orders/schemas";
import type { KhataEntry, Order, OrderItem, PaymentMode } from "@/lib/orders/types";
import { truncateText } from "@/lib/privacy";

export type ReplyLanguage = "hinglish" | "hindi" | "marathi" | "english";
/** Stored language codes keep Devanagari Hindi (hi-IN) separate from Roman Hinglish (hi-Latn-IN). */
export type StoredLanguage = "hi-IN" | "hi-Latn-IN" | "mr-IN" | "en-IN";
export type CustomerIntent = "confirm" | "cancel" | "continue";
export type PricingDecision = "accept" | "reject" | "cancel" | "other";

const DEVANAGARI_RE = /[\u0900-\u097F]/u;
const MARATHI_DEVANAGARI_RE =
  /(आहे|आहेत|करा|करू|पाहिजे|नाही|होय|बरोबर|मला|तुम्ही|आणि|द्या|घ्या|किती|आणखी|पण|माझ|तुझ|हवे|हवी|नको|सांगा|चालेल)/u;
const HINGLISH_MARKER_RE =
  /\b(hai|hain|haan|han|nahi|nahin|chahiye|chahie|bhej|bhejo|bhejdo|karo|kardo|karein|kijiye|dijiye|batao|bata|dedo|mujhe|mera|meri|aur|ek|ka|ki|ke|ko|se|mein|wala|wali|sahi|theek|thik|bhai|bhaiya|didi|jaldi|abhi|thoda|kuch|sab|ho|gaya|gayi|karna|karni|dena|lena|kitna|kitne|kaise|kya|kaun|dedh|paav|pav|doodh|atta|chawal|dal|tel|sabzi|masala|namak|cheeni|paneer|dahi|makhan|biscuit|sabun|tiktak)\b/i;
const ENGLISH_MARKER_RE =
  /\b(please|pls|send|need|want|add|remove|confirm|yes|no|thanks|thank|the|and|with|for|my|me|i|we|some|this|that|what|when|how|would|could|can|should|you)\b/i;

/**
 * Infers the reply language from the latest customer message. Null when ambiguous.
 * Short confirm/cancel replies ("haan", "confirm", "cancel karo") are language-neutral
 * so they do not flip a customer's stored language preference.
 */
export function detectReplyLanguage(text: string): ReplyLanguage | null {
  const trimmed = text.trim();
  if (!trimmed || isLanguageNeutralReply(trimmed)) return null;

  if (DEVANAGARI_RE.test(trimmed)) {
    return MARATHI_DEVANAGARI_RE.test(trimmed) ? "marathi" : "hindi";
  }
  if (HINGLISH_MARKER_RE.test(trimmed)) return "hinglish";
  if (ENGLISH_MARKER_RE.test(trimmed)) return "english";
  return null;
}

/**
 * True for empty messages and short intent replies (confirm, cancel or pricing
 * acknowledgement) that should keep the stored language preference unchanged.
 */
export function isLanguageNeutralReply(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  const tokens = normalizeIntentText(trimmed).split(" ");
  const isAcknowledgement = tokens.every((token) => CONFIRM_TOKENS.has(token));
  return (
    isAcknowledgement ||
    classifyCustomerIntent(trimmed) !== "continue" ||
    classifyPricingReply(trimmed) !== "other"
  );
}

/**
 * Infers the reply language for a voice note. Short acknowledgements stay
 * language-neutral; otherwise the STT language code disambiguates Roman
 * code-mixed speech, while Devanagari script remains the strongest signal.
 */
export function detectSpokenReplyLanguage(
  text: string,
  speechLanguageCode: string | null | undefined,
): ReplyLanguage | null {
  const trimmed = text.trim();
  if (!trimmed || isLanguageNeutralReply(trimmed)) return null;

  const code = (speechLanguageCode ?? "").trim().toLowerCase();
  const isMarathiCode = code === "mr" || code.startsWith("mr-") || code.startsWith("mr_");
  const isHindiCode = code === "hi" || code.startsWith("hi-") || code.startsWith("hi_");
  const isEnglishCode = code === "en" || code.startsWith("en-") || code.startsWith("en_");

  if (DEVANAGARI_RE.test(trimmed)) {
    if (isMarathiCode || MARATHI_DEVANAGARI_RE.test(trimmed)) return "marathi";
    return "hindi";
  }
  if (isMarathiCode) return "marathi";
  if (isEnglishCode) return "english";
  if (isHindiCode) return "hinglish";

  return detectReplyLanguage(trimmed);
}

export function replyLanguageFromStored(storedLanguage: string): ReplyLanguage {
  const value = storedLanguage.toLowerCase();
  if (value.startsWith("mr")) return "marathi";
  if (value.startsWith("en")) return "english";
  if (value.startsWith("hi-latn") || value === "hi-latn-in") return "hinglish";
  if (value.startsWith("hi")) return "hindi";
  return "hinglish";
}

export function toStoredLanguage(language: ReplyLanguage): StoredLanguage {
  switch (language) {
    case "marathi":
      return "mr-IN";
    case "english":
      return "en-IN";
    case "hindi":
      return "hi-IN";
    case "hinglish":
      return "hi-Latn-IN";
  }
}

const CANCEL_TOKENS = new Set([
  "cancel",
  "canceled",
  "cancelled",
  "कैंसिल",
  "कॅन्सल",
  "रद्द",
]);

const CANCEL_FILLER = new Set([
  ...CANCEL_TOKENS,
  "karo",
  "kar",
  "kardo",
  "karna",
  "do",
  "de",
  "dein",
  "dijiye",
  "please",
  "pls",
  "it",
  "order",
  "my",
  "the",
  "this",
  "that",
  "now",
  "yaar",
  "bhai",
  "bhaiya",
  "ji",
  "hai",
  "is",
  "ise",
  "ko",
  "ye",
  "yeh",
  "wala",
  "wali",
  "mujhe",
  "mera",
  "meri",
  "i",
  "want",
  "to",
  "need",
  "kuch",
  "abhi",
  "bas",
  "ऑर्डर",
  "आर्डर",
  "कुछ",
  "मुझे",
  "हमें",
  "मला",
  "आम्हाला",
  "काही",
  "करो",
  "कर",
  "करा",
  "दो",
  "करना",
  "है",
  "इसे",
  "ये",
  "को",
]);

const CANCEL_PHRASES = [
  "nahi chahiye",
  "nahin chahiye",
  "mat bhejo",
  "mat bhejna",
  "rehne do",
  "not needed",
  "don't send",
  "dont send",
  "नहीं चाहिए",
  "मत भेजो",
  "रहने दो",
  "नको",
  "पाठवू नका",
  "नको पाठवू",
];

const CONFIRM_TOKENS = new Set([
  "haan",
  "han",
  "ha",
  "h",
  "ji",
  "yes",
  "y",
  "yeah",
  "yep",
  "yup",
  "ok",
  "okay",
  "okey",
  "sure",
  "correct",
  "right",
  "done",
  "confirm",
  "confirmed",
  "sahi",
  "theek",
  "thik",
  "bilkul",
  "good",
  "hai",
  "ho",
  "gaya",
  "gayi",
  "all",
  "sab",
  "looks",
  "please",
  "pls",
  "kar",
  "karo",
  "kardo",
  "do",
  "dein",
  "bhai",
  "bhaiya",
  "order",
  "it",
  "this",
  "is",
  "now",
  "thank",
  "thanks",
  "you",
  "हाँ",
  "हां",
  "हो",
  "होय",
  "सही",
  "ठीक",
  "बरोबर",
  "बिल्कुल",
  "कन्फर्म",
  "गया",
  "गई",
  "है",
  "हैं",
  "कर",
  "करो",
  "करा",
  "दो",
  "दीजिए",
  "जी",
  "आहे",
]);

const CONFIRM_CORES = new Set([
  "haan",
  "han",
  "ha",
  "h",
  "ji",
  "yes",
  "y",
  "yeah",
  "yep",
  "yup",
  "ok",
  "okay",
  "okey",
  "sure",
  "correct",
  "right",
  "done",
  "confirm",
  "confirmed",
  "sahi",
  "theek",
  "thik",
  "bilkul",
  "good",
  "हाँ",
  "हां",
  "हो",
  "होय",
  "सही",
  "ठीक",
  "बरोबर",
  "बिल्कुल",
  "कन्फर्म",
  "आहे",
]);

function normalizeIntentText(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:'"“”‘’()\-–—।]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CANCEL_PHRASE_TOKENS = CANCEL_PHRASES.flatMap((phrase) =>
  normalizeIntentText(phrase).split(" "),
);

const CANCEL_ALLOWED_TOKENS = new Set([...CANCEL_FILLER, ...CANCEL_PHRASE_TOKENS]);

function containsTokenPhrase(tokens: string[], phrase: string): boolean {
  const phraseTokens = normalizeIntentText(phrase).split(" ");
  if (phraseTokens.length === 0 || phraseTokens[0] === "") return false;

  for (let start = 0; start <= tokens.length - phraseTokens.length; start += 1) {
    if (phraseTokens.every((token, offset) => tokens[start + offset] === token)) {
      return true;
    }
  }
  return false;
}

/**
 * Classifies a short customer reply while a draft order is open.
 * A message counts as confirm/cancel only when every token belongs to that
 * intent's vocabulary; messages like "haan 1 kg atta" or "atta nahi chahiye"
 * stay in the "continue" path so they are treated as order changes instead.
 */
export function classifyCustomerIntent(text: string): CustomerIntent {
  const normalized = normalizeIntentText(text);
  if (!normalized) return "continue";

  const tokens = normalized.split(" ");

  if (
    tokens.some((token) => CANCEL_TOKENS.has(token)) &&
    tokens.every((token) => CANCEL_FILLER.has(token))
  ) {
    return "cancel";
  }

  if (
    CANCEL_PHRASES.some((phrase) => containsTokenPhrase(tokens, phrase)) &&
    tokens.every((token) => CANCEL_ALLOWED_TOKENS.has(token))
  ) {
    return "cancel";
  }

  if (
    tokens.length <= 8 &&
    tokens.some((token) => CONFIRM_CORES.has(token)) &&
    tokens.every((token) => CONFIRM_TOKENS.has(token))
  ) {
    return "confirm";
  }

  return "continue";
}

const PRICING_ACCEPT_TOKENS = new Set([
  ...CONFIRM_TOKENS,
  "total",
  "bill",
  "amount",
  "price",
  "rupaye",
  "rupees",
  "chalega",
  "accept",
  "accepted",
  "barabar",
  "perfect",
  "badhiya",
  "ekdum",
]);

const PRICING_POSITIVE_CORES = new Set([
  ...CONFIRM_CORES,
  "chalega",
  "accept",
  "accepted",
  "barabar",
  "perfect",
  "badhiya",
]);

const PRICING_NEGATIVE_CORES = new Set([
  "nahi",
  "nahin",
  "na",
  "no",
  "nako",
  "galat",
  "wrong",
  "incorrect",
  "reject",
  "rejected",
  "zyada",
  "jyada",
  "kam",
  "not",
  "never",
  "नहीं",
  "नको",
  "गलत",
  "कम",
  "ज़्यादा",
  "ज्यादा",
]);

const PRICING_REJECT_TOKENS = new Set([
  ...PRICING_NEGATIVE_CORES,
  "total",
  "bill",
  "amount",
  "price",
  "rupaye",
  "rupees",
  "paisa",
  "paise",
  "hai",
  "hain",
  "ho",
  "raha",
  "rahi",
  "rahe",
  "lag",
  "lagta",
  "lagti",
  "is",
  "ye",
  "yeh",
  "kya",
  "sahi",
  "theek",
  "thik",
  "bahut",
  "bohot",
  "karo",
  "kar",
  "do",
  "dena",
  "de",
  "dijiye",
  "bhejo",
  "phir",
  "se",
  "dobara",
  "change",
  "badlo",
  "badal",
  "update",
  "correct",
  "right",
  "aapka",
  "apka",
  "mera",
  "meri",
  "order",
  "ka",
  "ki",
  "ke",
  "mein",
  "me",
  "hoga",
  "hua",
  "hui",
  "bilkul",
  "ji",
  "bhai",
  "bhaiya",
  "yaar",
  "please",
  "pls",
  "to",
  "toh",
  "i",
  "want",
  "this",
  "that",
  "the",
  "it",
  "my",
  "kitna",
  "kyun",
  "kyu",
  "aise",
  "kaise",
  "kyun",
  "mat",
  "dena",
  "padta",
  "padti",
  "lagta",
  "lagti",
  "lag",
  "lag raha",
  "lag rahi",
  "zyada",
  "ज्यादा",
  "ज़्यादा",
  "गलत",
  "नहीं",
  "नको",
  "नही",
  "कम",
  "बहुत",
  "ज्यादा",
  "ज़्यादा",
  "बिल",
  "कुल",
  "रकम",
  "राशि",
  "है",
  "हैं",
  "हो",
  "रहा",
  "रही",
  "सही",
  "ठीक",
  "करो",
  "कर",
  "दो",
  "दीजिए",
  "भेजो",
  "फिर",
  "से",
  "दोबारा",
  "का",
  "की",
  "के",
  "में",
  "मे",
  "ऑर्डर",
  "आर्डर",
  "जी",
  "भाई",
  "भैया",
  "यार",
  "प्लीज",
  "नया",
  "नई",
  "बदलो",
  "बदल",
  "करना",
  "होगा",
  "हुआ",
  "हुई",
]);

function isPricingNumberToken(token: string): boolean {
  return /^(?:₹|rs\.?|inr)?\d+$/iu.test(token);
}

/**
 * Classifies a customer's reply to a priced bill. Confirmation uses the same
 * strict vocabulary as draft confirmation; rejection is deliberately narrow
 * so a question or an unrelated message does not accidentally reopen pricing.
 */
export function classifyPricingReply(text: string): PricingDecision {
  const normalized = normalizeIntentText(text);
  if (!normalized) return "other";

  if (classifyCustomerIntent(text) === "cancel") return "cancel";

  const tokens = normalized.split(" ");
  const tokenAllowed = (allowed: Set<string>) => (token: string) =>
    allowed.has(token) || isPricingNumberToken(token);

  if (
    tokens.length <= 10 &&
    tokens.some((token) => PRICING_NEGATIVE_CORES.has(token)) &&
    tokens.every(tokenAllowed(PRICING_REJECT_TOKENS))
  ) {
    return "reject";
  }

  if (classifyCustomerIntent(text) === "confirm") return "accept";

  if (
    tokens.length <= 8 &&
    tokens.some((token) => PRICING_POSITIVE_CORES.has(token)) &&
    tokens.every(tokenAllowed(PRICING_ACCEPT_TOKENS))
  ) {
    return "accept";
  }

  return "other";
}

const ACK_TOKENS = new Set([
  "thanks",
  "thank",
  "thanku",
  "thx",
  "dhanyavaad",
  "dhanyavad",
  "dhanyawad",
  "shukriya",
  "shukria",
  "achha",
  "accha",
  "acha",
  "badhiya",
  "great",
  "fine",
  "cool",
  "got",
  "it",
  "samajh",
  "samjha",
  "samjhi",
  "mil",
  "mila",
  "gaya",
  "gayi",
  "theek",
  "thik",
  "ok",
  "okay",
  "okey",
  "haan",
  "han",
  "ha",
  "ji",
  "good",
  "nice",
  "done",
  "sure",
  "right",
  "correct",
  "hmm",
  "hmmm",
  "you",
  "bhaiya",
  "bhai",
  "didi",
  "yaar",
  "धन्यवाद",
  "शुक्रिया",
  "आभार",
  "आभारी",
  "ठीक",
  "अच्छा",
  "समझ",
  "समझा",
  "समजल",
  "मिल",
  "मिला",
  "गया",
  "गई",
  "हाँ",
  "हां",
  "जी",
  "हो",
  "होय",
  "बरोबर",
  "आहे",
]);

const ACK_CORES = new Set([
  "thanks",
  "thank",
  "thanku",
  "thx",
  "dhanyavaad",
  "dhanyavad",
  "dhanyawad",
  "shukriya",
  "shukria",
  "ok",
  "okay",
  "okey",
  "achha",
  "accha",
  "acha",
  "samajh",
  "samjha",
  "samjhi",
  "got",
  "done",
  "good",
  "nice",
  "fine",
  "great",
  "cool",
  "hmm",
  "hmmm",
  "धन्यवाद",
  "शुक्रिया",
  "आभार",
  "आभारी",
  "अच्छा",
  "समझ",
  "समझा",
  "समजल",
  "हाँ",
  "हां",
  "जी",
]);

/** Short thanks/acknowledgement messages need no LLM call. */
export function isAcknowledgementOrThanks(text: string): boolean {
  const normalized = normalizeIntentText(text);
  if (!normalized) return false;
  const tokens = normalized.split(" ");
  if (tokens.length > 6) return false;
  return (
    tokens.some((token) => ACK_CORES.has(token)) &&
    tokens.every((token) => ACK_TOKENS.has(token))
  );
}

const GREETING_WORDS = new Set([
  "hi",
  "hii",
  "hiii",
  "hello",
  "helo",
  "hey",
  "namaste",
  "namaskar",
  "namaskaram",
  "salaam",
  "salam",
  "sat",
  "sri",
  "akal",
  "good",
  "morning",
  "afternoon",
  "evening",
  "gm",
  "bhaiya",
  "bhai",
  "didi",
  "ji",
  "yaar",
  "हैलो",
  "नमस्ते",
  "नमस्कार",
  "सलाम",
  "राम",
  "जय",
  "श्री",
  "कृष्ण",
  "केम",
  "छो",
]);

/** True when the message is only a greeting, with no order content. */
export function isPureGreeting(text: string): boolean {
  const normalized = normalizeIntentText(text);
  if (!normalized) return false;
  const tokens = normalized.split(" ");
  if (tokens.length > 5) return false;
  return tokens.every((token) => GREETING_WORDS.has(token));
}

const STATUS_INTENT_RE =
  /\b(?:status|order\s+status|kab\s+aay?ega|kab\s+tak\s+aay?ega|kitni\s+der|kitna\s+time|order\s+kah[aa]n?|mera\s+order|my\s+order|track|kya\s+chal\s+raha|delivery\s+kab|kab\s+milega)\b|स्थिति|कब\s+आएगा|कब\s+तक|कहाँ\s+है|कहा\s+है|मेरा\s+ऑर्डर|माझी\s+ऑर्डर|केव्हा\s+येईल|कुठे\s+आहे|ट्रॅक/iu;

/** Customer is asking what happened to their order, not placing a new one. */
export function isOrderStatusIntent(text: string): boolean {
  const normalized = normalizeIntentText(text);
  return normalized.length > 0 && STATUS_INTENT_RE.test(normalized);
}

export function formatQuantity(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/\.?0+$/, "");
}

export function formatOrderItemLine(
  item: Pick<OrderItemDraft, "name" | "quantity" | "unit">,
): string {
  const name = item.name.trim();
  const unit = item.unit?.trim() || null;
  const quantity = item.quantity === null ? null : formatQuantity(item.quantity);

  if (quantity && unit) return `${name} — ${quantity} ${unit}`;
  if (quantity) return `${name} — ${quantity}`;
  if (unit) return `${name} — ${unit}`;
  return name;
}

const COPY = {
  itemsIntro: {
    hinglish: "Namaste! Aapka order samajh aa gaya:",
    hindi: "नमस्ते! आपका ऑर्डर समझ आ गया:",
    marathi: "नमस्कार! तुमची ऑर्डर समजली:",
    english: "Here is your order:",
  },
  clarifyIntro: {
    hinglish: "Ek baat confirm karni hai:",
    hindi: "एक बात कन्फर्म करनी है:",
    marathi: "एक गोष्ट कन्फर्म करायची आहे:",
    english: "One quick thing to confirm:",
  },
  clarifyFooter: {
    hinglish: "Bata dijiye, phir order aage badhate hain.",
    hindi: "बता दीजिए, फिर ऑर्डर आगे बढ़ाते हैं.",
    marathi: "सांगा, मग ऑर्डर पुढे नेतो.",
    english: "Let me know and we'll continue.",
  },
  confirmPrompt: {
    hinglish: "Sab sahi hai? Confirm karein.",
    hindi: "सब सही है? कन्फर्म करें.",
    marathi: "सर्व बरोबर आहे? कन्फर्म करा.",
    english: "Does this look right? Reply to confirm.",
  },
  noItems: {
    hinglish:
      'Bataiye, kya order karna hai? Jaise: "2 kilo atta aur ek Parle-G".',
    hindi:
      'बताइए, क्या ऑर्डर करना है? जैसे: "2 किलो आटा और एक पारले-जी"।',
    marathi:
      'सांगा, काय ऑर्डर करायची आहे? उदा.: "2 किलो आटा आणि एक पारले-जी".',
    english:
      'Tell me what you\'d like to order, for example: "2 kg atta and one Parle-G".',
  },
  mediaUnsupported: {
    hinglish:
      "Abhi text, voice note aur photo se order le sakte hain. Ye attachment samajh nahi aaya — list type karke, voice note mein ya saaf photo bhej dijiye.",
    hindi:
      "अभी टेक्स्ट, वॉइस नोट और फोटो से ऑर्डर ले सकते हैं। यह अटैचमेंट समझ नहीं आया — लिस्ट टाइप करके, वॉइस नोट में या साफ फोटो भेज दीजिए।",
    marathi:
      "सध्या टेक्स्ट, व्हॉइस नोट आणि फोटोमधून ऑर्डर घेऊ शकतो. हे अटॅचमेंट समजले नाही — यादी टाइप करून, व्हॉइस नोटमध्ये किंवा साफ फोटो पाठवा.",
    english:
      "You can order by text, voice note or photo. I couldn't read that attachment — please type your list, send a voice note or share a clear photo.",
  },
  photoFailed: {
    hinglish:
      "Photo padh nahi paye. Thodi saaf photo bhejiye, ya list text/voice note mein bhej dijiye.",
    hindi:
      "फोटो पढ़ नहीं पाए। थोड़ी साफ फोटो भेजिए, या लिस्ट टेक्स्ट/वॉइस नोट में भेज दीजिए।",
    marathi:
      "फोटो वाचता आली नाही. थोडा स्पष्ट फोटो पाठवा, किंवा यादी टेक्स्ट/व्हॉइस नोटमध्ये पाठवा.",
    english:
      "I couldn't read that photo. Please send a clearer photo, or send the list as text or a voice note.",
  },
  voiceEmpty: {
    hinglish:
      "Voice note mein baat samajh nahi aayi. Phir se chhota voice note bhejiye ya text mein likh dijiye.",
    hindi:
      "वॉइस नोट में बात समझ नहीं आई। फिर से छोटा वॉइस नोट भेजिए या टेक्स्ट में लिख दीजिए।",
    marathi:
      "व्हॉइस नोटमधली बात समजली नाही. पुन्हा छोटा व्हॉइस नोट पाठवा किंवा टेक्स्टमध्ये लिहा.",
    english:
      "I couldn't make out the voice note. Please send a shorter voice note again or type your message.",
  },
  voiceFailed: {
    hinglish:
      "Voice note process nahi ho paya. Thodi der baad chhota voice note bhejiye ya text mein likh dijiye.",
    hindi:
      "वॉइस नोट प्रोसेस नहीं हो पाया। थोड़ी देर बाद छोटा वॉइस नोट भेजिए या टेक्स्ट में लिख दीजिए।",
    marathi:
      "व्हॉइस नोट प्रोसेस करता आला नाही. थोड्या वेळाने छोटा व्हॉइस नोट पाठवा किंवा टेक्स्टमध्ये लिहा.",
    english:
      "I couldn't process that voice note. Please try a shorter voice note in a moment or type your message.",
  },
  cancelled: {
    hinglish:
      "Theek hai, order cancel kar diya. Kuch aur chahiye ho to bata dijiye.",
    hindi:
      "ठीक है, ऑर्डर कैंसिल कर दिया। कुछ और चाहिए हो तो बता दीजिए।",
    marathi:
      "ठीक आहे, ऑर्डर कॅन्सल केली. अजून काही हवे असल्यास सांगा.",
    english: "Okay, I've cancelled the order. Tell me if you'd like something else.",
  },
  confirmed: {
    hinglish: "Order confirm ho gaya! Shopkeeper se total ka update aayega.",
    hindi: "ऑर्डर कन्फर्म हो गया! दुकानदार से टोटल का अपडेट आएगा।",
    marathi: "ऑर्डर कन्फर्म झाली! दुकानदाराकडून एकूण रकमेचा अपडेट येईल.",
    english: "Order confirmed! You'll get the total from the shopkeeper next.",
  },
  confirmedHeader: {
    hinglish: "Order confirm ho gaya! Shopkeeper ko bhej diya hai; total ka update aayega.",
    hindi: "ऑर्डर कन्फर्म हो गया! दुकानदार को भेज दिया है; कुल राशि का अपडेट आएगा।",
    marathi: "ऑर्डर कन्फर्म झाली! दुकानदाराला पाठवली आहे; एकूण रकमेचा अपडेट येईल.",
    english: "Order confirmed and sent to the shopkeeper! You'll get the total next.",
  },
  confirmedHeaderPendingNotify: {
    hinglish:
      "Order confirm ho gaya hai, lekin shopkeeper ko abhi notification nahi ja saki. Order save hai — unse seedha baat karke ya unke message karne par total ka update aayega.",
    hindi:
      "ऑर्डर कन्फर्म हो गया है, लेकिन दुकानदार को अभी नोटिफिकेशन नहीं जा सकी। ऑर्डर सेव है — उनसे सीधे बात करें या उनके मैसेज करने पर कुल राशि का अपडेट आएगा।",
    marathi:
      "ऑर्डर कन्फर्म झाली आहे, पण दुकानदाराला आत्ता नोटिफिकेशन जाऊ शकले नाही. ऑर्डर सेव्ह आहे — त्यांच्याशी थेट बोला किंवा त्यांनी मेसेज केल्यावर एकूण रकमेचा अपडेट येईल.",
    english:
      "Your order is confirmed, but the shopkeeper notification could not be delivered right now. The order is saved — message the shopkeeper directly or wait for their reply for the total.",
  },
  confirmedHelp: {
    hinglish:
      "Kuch badalna ho to 'cancel', 'address change', 'payment change' ya 'status' likh dijiye.",
    hindi:
      "कुछ बदलना हो तो 'cancel', 'address change', 'payment change' या 'status' लिख दीजिए।",
    marathi:
      "काही बदलायचे असल्यास 'cancel', 'address change', 'payment change' किंवा 'status' लिहा.",
    english:
      "To change anything, reply with 'cancel', 'address change', 'payment change' or 'status'.",
  },
  orderRefLabel: {
    hinglish: "Order",
    hindi: "ऑर्डर",
    marathi: "ऑर्डर",
    english: "Order",
  },
  cardUnsupportedQuestion: {
    hinglish: "Card payment supported nahi hai — COD, UPI ya Udhaar mein se choose karein.",
    hindi: "कार्ड पेमेंट सपोर्टेड नहीं है — COD, UPI या उधार में से चुनें।",
    marathi: "कार्ड पेमेंट सपोर्टेड नाही — COD, UPI किंवा उधारीमधून निवडा.",
    english: "Card payments aren't supported — please choose COD, UPI or Udhaar.",
  },
  deliveryTimeUnclearQuestion: {
    hinglish:
      "Delivery time samajh nahi aaya — jaise '30 min', '7 baje' ya 'kal subah' bataiye (ASAP ke liye kuch na likhein).",
    hindi:
      "डिलीवरी का समय समझ नहीं आया — जैसे '30 मिनट', '7 बजे' या 'कल सुबह' बताइए (ASAP के लिए कुछ न लिखें)।",
    marathi:
      "डिलिव्हरीची वेळ समजली नाही — उदा. '30 मिनिटे', '7 वाजता' किंवा 'उद्या सकाळी' सांगा (ASAP साठी काही लिहू नका).",
    english:
      "I couldn't understand the delivery time — try '30 minutes', '7 pm' or 'tomorrow morning' (leave it out for ASAP).",
  },
  addressSavedItemsPrompt: {
    hinglish:
      "Address save kar liya: {address}\nAb order items bhejiye — jaise \"2 kilo atta aur ek Parle-G\".",
    hindi:
      "पता सेव कर लिया: {address}\nअब ऑर्डर के आइटम भेजिए — जैसे \"2 किलो आटा और एक पारले-जी\"।",
    marathi:
      "पत्ता सेव्ह केला: {address}\nआता ऑर्डरच्या वस्तू पाठवा — उदा. \"2 किलो आटा आणि एक पारले-जी\".",
    english:
      "Address saved: {address}\nNow send the items you'd like to order — for example \"2 kg atta and one Parle-G\".",
  },
  paymentSavedItemsPrompt: {
    hinglish:
      "Payment preference save kar liya: {payment}\nAb order items bhejiye — jaise \"2 kilo atta aur ek Parle-G\".",
    hindi:
      "भुगतान पसंद सेव कर लिया: {payment}\nअब ऑर्डर के आइटम भेजिए — जैसे \"2 किलो आटा और एक पारले-जी\"।",
    marathi:
      "पेमेंट पसंती सेव्ह केली: {payment}\nआता ऑर्डरच्या वस्तू पाठवा — उदा. \"2 किलो आटा आणि एक पारले-जी\".",
    english:
      "Payment preference saved: {payment}\nNow send the items you'd like to order — for example \"2 kg atta and one Parle-G\".",
  },
  noPreviousOrder: {
    hinglish:
      "Aapka koi pichhla order nahi mila. Items bhejiye, naya order bana denge.",
    hindi: "आपका कोई पिछला ऑर्डर नहीं मिला। आइटम भेजिए, नया ऑर्डर बना देंगे।",
    marathi: "तुमची आधीची ऑर्डर सापडली नाही. वस्तू पाठवा, नवीन ऑर्डर बनवू.",
    english: "I couldn't find a previous order. Send the items and I'll create a new order.",
  },
  detailsUpdated: {
    hinglish: "Order details update kar diye:",
    hindi: "ऑर्डर की जानकारी अपडेट कर दी:",
    marathi: "ऑर्डरची माहिती अपडेट केली:",
    english: "Order details updated:",
  },
  statusTitle: {
    hinglish: "Aapka order:",
    hindi: "आपका ऑर्डर:",
    marathi: "तुमची ऑर्डर:",
    english: "Your order:",
  },
  statusLine: {
    hinglish: "Status: {status}",
    hindi: "स्थिति: {status}",
    marathi: "स्थिती: {status}",
    english: "Status: {status}",
  },
  statusHelp: {
    hinglish: "Badlav ya cancel karne ke liye reply kijiye.",
    hindi: "बदलाव या कैंसिल करने के लिए रिप्लाई कीजिए।",
    marathi: "बदल किंवा कॅन्सल करण्यासाठी रिप्लाय करा.",
    english: "Reply to change details or cancel.",
  },
  statusDraft: {
    hinglish: "Draft (details pending)",
    hindi: "ड्राफ्ट (जानकारी बाकी)",
    marathi: "ड्राफ्ट (माहिती बाकी)",
    english: "Draft (details pending)",
  },
  statusConfirmed: {
    hinglish: "Shopkeeper ke paas (total ka intezaar)",
    hindi: "दुकानदार के पास (कुल राशि का इंतज़ार)",
    marathi: "दुकानदाराकडे (एकूण रकमेची प्रतीक्षा)",
    english: "With the shopkeeper (waiting for total)",
  },
  statusPriced: {
    hinglish: "Bill bheja gaya (aapke confirm karne ka intezaar)",
    hindi: "बिल भेजा गया (आपके कन्फर्म करने का इंतज़ार)",
    marathi: "बिल पाठवले (तुमच्या कन्फर्मची प्रतीक्षा)",
    english: "Bill sent (waiting for your confirmation)",
  },
  statusAccepted: {
    hinglish: "Accept (delivery ki taiyari)",
    hindi: "स्वीकार (डिलीवरी की तैयारी)",
    marathi: "स्वीकार (डिलिव्हरीची तयारी)",
    english: "Accepted (preparing for delivery)",
  },
  statusDelivered: {
    hinglish: "Delivered",
    hindi: "डिलीवर हो गया",
    marathi: "डिलिव्हर झाली",
    english: "Delivered",
  },
  statusCancelled: {
    hinglish: "Cancelled",
    hindi: "कैंसिल",
    marathi: "कॅन्सल",
    english: "Cancelled",
  },
  statusExpired: {
    hinglish: "Expired",
    hindi: "एक्सपायर",
    marathi: "एक्सपायर",
    english: "Expired",
  },
  orderNeedDetails: {
    hinglish: "Confirm karne ke liye ek hi message mein ye bata dijiye:",
    hindi: "ऑर्डर कन्फर्म करने के लिए एक ही मैसेज में ये बता दीजिए:",
    marathi: "ऑर्डर कन्फर्म करण्यासाठी एकाच मेसेजमध्ये हे सांगा:",
    english: "To confirm, send these details in one message:",
  },
  askAddress: {
    hinglish: "Delivery address (ghar/flat, street, area, city, pincode)",
    hindi: "डिलीवरी पता (घर/फ्लैट, गली, एरिया, शहर, पिनकोड)",
    marathi: "डिलिव्हरी पत्ता (घर/फ्लॅट, रस्ता, भाग, शहर, पिनकोड)",
    english: "Delivery address (house/flat, street, area, city, pincode)",
  },
  askPayment: {
    hinglish: "Payment: COD / UPI (abhi) / Udhaar (baad mein)",
    hindi: "भुगतान: COD / UPI (अभी) / उधार (बाद में)",
    marathi: "पेमेंट: COD / UPI (आता) / उधारी (नंतर)",
    english: "Payment: COD / UPI (pay now) / Udhaar (pay later)",
  },
  deliveryTimeHint: {
    hinglish: "Delivery time bhi bata sakte hain (na batayein to ASAP).",
    hindi: "डिलीवरी का समय भी बता सकते हैं (न बताएँ तो ASAP)।",
    marathi: "डिलिव्हरीची वेळ पण सांगू शकता (न सांगितल्यास ASAP).",
    english: "You can also mention a delivery time (defaults to ASAP).",
  },
  addressLabel: {
    hinglish: "Address",
    hindi: "पता",
    marathi: "पत्ता",
    english: "Address",
  },
  paymentLabel: {
    hinglish: "Payment",
    hindi: "भुगतान",
    marathi: "पेमेंट",
    english: "Payment",
  },
  deliveryTimeLabel: {
    hinglish: "Delivery time",
    hindi: "डिलीवरी का समय",
    marathi: "डिलिव्हरीची वेळ",
    english: "Delivery time",
  },
  asap: {
    hinglish: "ASAP (jitni jaldi ho sake)",
    hindi: "ASAP (जितनी जल्दी हो सके)",
    marathi: "ASAP (शक्य तितक्या लवकर)",
    english: "ASAP (as soon as possible)",
  },
  paymentCash: {
    hinglish: "COD (cash on delivery)",
    hindi: "COD (कैश ऑन डिलीवरी)",
    marathi: "COD (कॅश ऑन डिलिव्हरी)",
    english: "COD (cash on delivery)",
  },
  paymentUpi: {
    hinglish: "UPI (abhi pay)",
    hindi: "UPI (अभी भुगतान)",
    marathi: "UPI (आता पेमेंट)",
    english: "UPI (pay now)",
  },
  paymentUdhaar: {
    hinglish: "Udhaar (baad mein)",
    hindi: "उधार (बाद में)",
    marathi: "उधारी (नंतर)",
    english: "Udhaar (pay later)",
  },
  orderInProgress: {
    hinglish:
      "Aapka order shopkeeper ke paas hai. Total aur availability ka update aate hi hum batayenge.",
    hindi:
      "आपका ऑर्डर दुकानदार के पास है। कुल राशि और उपलब्धता का अपडेट आते ही हम आपको बताएँगे।",
    marathi:
      "तुमची ऑर्डर दुकानदाराकडे आहे. एकूण रक्कम आणि उपलब्धतेचा अपडेट आल्यावर आम्ही तुम्हाला सांगू.",
    english:
      "Your order is with the shopkeeper. I'll update you as soon as the total and availability are confirmed.",
  },
  orderAccepted: {
    hinglish:
      "Aapka order accept ho chuka hai. Shopkeeper delivery ki taiyari kar rahe hain. Naya order karna ho to items bhej dijiye.",
    hindi:
      "आपका ऑर्डर स्वीकार हो चुका है। दुकानदार डिलीवरी की तैयारी कर रहे हैं। नया ऑर्डर करना हो तो आइटम भेज दीजिए।",
    marathi:
      "तुमची ऑर्डर स्वीकार झाली आहे. दुकानदार डिलिव्हरीची तयारी करत आहेत. नवीन ऑर्डर करायची असल्यास वस्तू पाठवा.",
    english:
      "Your order is accepted and the shopkeeper is preparing it for delivery. To order again, just send your items.",
  },
  error: {
    hinglish:
      "Kuch technical dikkat aa gayi. Thodi der baad dobara bhej dijiye.",
    hindi: "कुछ तकनीकी दिक्कत आ गई। थोड़ी देर बाद दोबारा भेज दीजिए।",
    marathi: "काहीतरी तांत्रिक अडचण आली. थोड्या वेळाने पुन्हा पाठवा.",
    english: "Something went wrong on our side. Please try again in a moment.",
  },
  missingQty: {
    hinglish: "{name} — kitna chahiye?",
    hindi: "{name} — कितना चाहिए?",
    marathi: "{name} — किती हवे?",
    english: "{name} — how much?",
  },
  missingUnit: {
    hinglish: "{qty} {name} — kis unit mein? (jaise kg, packet, litre, piece)",
    hindi: "{qty} {name} — किस यूनिट में? (जैसे kg, packet, litre, piece)",
    marathi: "{qty} {name} — कोणत्या युनिटमध्ये? (उदा. kg, packet, litre, piece)",
    english: "{qty} {name} — which unit? (e.g. kg, packet, litre, piece)",
  },
  shopNewOrderTitle: {
    hinglish: "Naya order confirm hua (SarvDukaan):",
    hindi: "नया ऑर्डर कन्फर्म हुआ (SarvDukaan):",
    marathi: "नवीन ऑर्डर कन्फर्म झाली (SarvDukaan):",
    english: "New order confirmed (SarvDukaan):",
  },
  shopNewOrderAsk: {
    hinglish: "Availability aur total (delivery charge ke saath) reply kijiye.",
    hindi: "उपलब्धता और कुल राशि (डिलीवरी चार्ज सहित) भेज दीजिए।",
    marathi: "उपलब्धता आणि एकूण रक्कम (डिलिव्हरी चार्जसह) कळवा.",
    english: "Reply with availability and the final total (including any delivery charge).",
  },
  shopPricingPromptIntro: {
    hinglish: "Is order ki availability aur total bhejiye:",
    hindi: "इस ऑर्डर की उपलब्धता और कुल राशि भेज दीजिए:",
    marathi: "या ऑर्डरची उपलब्धता आणि एकूण रक्कम कळवा:",
    english: "Send availability and the total for this order:",
  },
  shopPricingQuestionsIntro: {
    hinglish: "Bill bhejne se pehle ek baat confirm karni hai:",
    hindi: "बिल भेजने से पहले एक बात कन्फर्म करनी है:",
    marathi: "बिल पाठवण्याआधी एक गोष्ट कन्फर्म करायची आहे:",
    english: "One quick thing to confirm before I send the bill:",
  },
  shopPricingQuestionsFooter: {
    hinglish: "Bata dijiye, phir bill customer ko bhej denge.",
    hindi: "बता दीजिए, फिर बिल ग्राहक को भेज देंगे।",
    marathi: "सांगा, मग बिल ग्राहकाला पाठवू.",
    english: "Let me know and I'll send the bill to the customer.",
  },
  pricingMissingAvailability: {
    hinglish: "{name} — available hai ya nahi?",
    hindi: "{name} — उपलब्ध है या नहीं?",
    marathi: "{name} — उपलब्ध आहे की नाही?",
    english: "{name} — is it available?",
  },
  pricingTotalMissing: {
    hinglish: "Final total kitna hai? (delivery charge ke saath)",
    hindi: "कुल राशि कितनी है? (डिलीवरी चार्ज सहित)",
    marathi: "एकूण रक्कम किती आहे? (डिलिव्हरी चार्जसह)",
    english: "What is the final total? (including any delivery charge)",
  },
  pricingMismatch: {
    hinglish:
      "Hisab se {computed} banta hai, lekin aapne total {stated} likha hai. Sahi total bataiye.",
    hindi:
      "हिसाब से {computed} बनता है, लेकिन आपने कुल {stated} लिखा है। सही कुल राशि बताइए।",
    marathi:
      "हिशोबाने {computed} होते, पण तुम्ही एकूण {stated} लिहिले आहे. बरोबर एकूण रक्कम सांगा.",
    english:
      "The items and delivery add up to {computed}, but you wrote {stated} as the total. Please send the correct total.",
  },
  shopBillSentTitle: {
    hinglish: "Bill customer ko bhej diya gaya:",
    hindi: "बिल ग्राहक को भेज दिया गया:",
    marathi: "बिल ग्राहकाला पाठवले आहे:",
    english: "Bill sent to the customer:",
  },
  shopWaitingForCustomer: {
    hinglish: "Customer ke confirm karne par hum batayenge.",
    hindi: "ग्राहक के कन्फर्म करने पर हम बताएँगे।",
    marathi: "ग्राहकाने कन्फर्म केल्यावर आम्ही कळवू.",
    english: "I'll let you know once the customer confirms.",
  },
  shopTotalAccepted: {
    hinglish: "Customer ne total {total} confirm kar diya!",
    hindi: "ग्राहक ने कुल {total} कन्फर्म कर दिया!",
    marathi: "ग्राहकाने एकूण {total} कन्फर्म केले!",
    english: "The customer confirmed the total of {total}!",
  },
  shopAcceptedNext: {
    hinglish: "Order accept ho gaya. Delivery aur payment ka intezaam kijiye.",
    hindi: "ऑर्डर स्वीकार हो गया। डिलीवरी और पेमेंट का इंतज़ाम कीजिए।",
    marathi: "ऑर्डर स्वीकार झाली. डिलिव्हरी आणि पेमेंटची व्यवस्था करा.",
    english: "The order is accepted. Please arrange delivery and payment.",
  },
  shopTotalRejected: {
    hinglish: "Customer ne total {total} reject kar diya.",
    hindi: "ग्राहक ने कुल {total} रिजेक्ट कर दिया।",
    marathi: "ग्राहकाने एकूण {total} नाकारले.",
    english: "The customer rejected the total of {total}.",
  },
  shopRejectedAsk: {
    hinglish: "Sahi availability, prices aur naya total reply kijiye.",
    hindi: "सही उपलब्धता, कीमतें और नई कुल राशि भेज दीजिए।",
    marathi: "बरोबर उपलब्धता, किंमती आणि नवीन एकूण रक्कम कळवा.",
    english: "Reply with the correct availability, prices and a new total.",
  },
  shopOrderCancelled: {
    hinglish: "Customer ne order cancel kar diya.",
    hindi: "ग्राहक ने ऑर्डर कैंसिल कर दिया।",
    marathi: "ग्राहकाने ऑर्डर कॅन्सल केली.",
    english: "The customer cancelled the order.",
  },
  shopOrderUpdated: {
    hinglish: "Customer ne order details update ki hain:",
    hindi: "ग्राहक ने ऑर्डर की जानकारी अपडेट की है:",
    marathi: "ग्राहकाने ऑर्डरची माहिती अपडेट केली आहे:",
    english: "The customer updated the order details:",
  },
  shopOrderRefNotFound: {
    hinglish: "Is reference ka koi pending order nahi mila.",
    hindi: "इस रेफरेंस का कोई पेंडिंग ऑर्डर नहीं मिला।",
    marathi: "या रेफरन्सची कोणतीही प्रलंबित ऑर्डर सापडली नाही.",
    english: "No pending order matches that reference.",
  },
  shopPendingOrders: {
    hinglish: "Pending orders: {refs}",
    hindi: "पेंडिंग ऑर्डर: {refs}",
    marathi: "प्रलंबित ऑर्डर: {refs}",
    english: "Pending orders: {refs}",
  },
  shopReplyWithRefHint: {
    hinglish:
      "Ek se zyada order pending hain — sahi order ke liye reply mein uska #ref likhiye (bina ref ke sabse purana order lega).",
    hindi:
      "एक से ज़्यादा ऑर्डर पेंडिंग हैं — सही ऑर्डर के लिए रिप्लाई में उसका #ref लिखिए (बिना ref के सबसे पुराना ऑर्डर लिया जाएगा)।",
    marathi:
      "एकापेक्षा जास्त ऑर्डर प्रलंबित आहेत — योग्य ऑर्डरसाठी रिप्लायमध्ये त्याचा #ref लिहा (ref नसल्यास सर्वात जुनी ऑर्डर घेतली जाईल).",
    english:
      "Multiple orders are pending — include the order's #ref in your reply for the right one (without a ref, the oldest order is used).",
  },
  noPendingPricing: {
    hinglish: "Abhi koi confirmed order pricing ke liye pending nahi hai.",
    hindi: "अभी कोई कन्फर्म ऑर्डर प्राइसिंग के लिए पेंडिंग नहीं है।",
    marathi: "सध्या कोणतीही कन्फर्म ऑर्डर प्राइसिंगसाठी प्रलंबित नाही.",
    english: "There is no confirmed order waiting for pricing right now.",
  },
  shopMediaUnsupported: {
    hinglish:
      "Pricing text, voice note ya photo se bhej sakte hain. Ye attachment samajh nahi aaya — availability aur total text, voice note ya saaf photo mein bhejiye.",
    hindi:
      "प्राइसिंग टेक्स्ट, वॉइस नोट या फोटो से भेज सकते हैं। यह अटैचमेंट समझ नहीं आया — उपलब्धता और कुल राशि टेक्स्ट, वॉइस नोट या साफ फोटो में भेजिए।",
    marathi:
      "प्राइसिंग टेक्स्ट, व्हॉइस नोट किंवा फोटोमधून पाठवू शकता. हे अटॅचमेंट समजले नाही — उपलब्धता आणि एकूण रक्कम टेक्स्ट, व्हॉइस नोट किंवा स्पष्ट फोटोमध्ये पाठवा.",
    english:
      "You can send pricing by text, voice note or photo. I couldn't read that attachment — please send availability and the total as text, a voice note or a clear photo.",
  },
  shopPhotoFailed: {
    hinglish:
      "Photo padh nahi paye. Saaf photo bhejiye, ya availability aur total text/voice note mein bhejiye.",
    hindi:
      "फोटो पढ़ नहीं पाए। साफ फोटो भेजिए, या उपलब्धता और कुल राशि टेक्स्ट/वॉइस नोट में भेजिए।",
    marathi:
      "फोटो वाचता आली नाही. स्पष्ट फोटो पाठवा, किंवा उपलब्धता आणि एकूण रक्कम टेक्स्ट/व्हॉइस नोटमध्ये पाठवा.",
    english:
      "I couldn't read that photo. Please send a clearer photo, or send availability and the total as text or a voice note.",
  },
  billIntro: {
    hinglish: "Dukaandaar ne aapka final bill bheja hai:",
    hindi: "दुकानदार ने आपका फाइनल बिल भेजा है:",
    marathi: "दुकानदाराने तुमचे फायनल बिल पाठवले आहे:",
    english: "The shopkeeper sent your final bill:",
  },
  billUnavailable: {
    hinglish: "Abhi available nahi",
    hindi: "अभी उपलब्ध नहीं",
    marathi: "सध्या उपलब्ध नाही",
    english: "Not available",
  },
  billSubtotalLabel: {
    hinglish: "Items total",
    hindi: "आइटम्स का कुल",
    marathi: "वस्तूंची बेरीज",
    english: "Items total",
  },
  billDeliveryLabel: {
    hinglish: "Delivery",
    hindi: "डिलीवरी",
    marathi: "डिलिव्हरी",
    english: "Delivery",
  },
  billTotalLabel: {
    hinglish: "Total",
    hindi: "कुल",
    marathi: "एकूण",
    english: "Total",
  },
  billConfirmPrompt: {
    hinglish:
      'Sab sahi hai? Confirm karein. Total galat ho to "nahi" likh dijiye.',
    hindi:
      'सब सही है? कन्फर्म करें। कुल राशि गलत हो तो "नहीं" लिख दीजिए।',
    marathi:
      'सर्व बरोबर आहे? कन्फर्म करा. एकूण रक्कम चुकीची असल्यास "नाही" लिहा.',
    english:
      'Does everything look right? Reply to confirm, or say "no" if the total is wrong.',
  },
  substitutionTitle: {
    hinglish: "Badlav (purana → naya):",
    hindi: "बदलाव (पुराना → नया):",
    marathi: "बदल (जुने → नवीन):",
    english: "Substitutions (old → new):",
  },
  substitutionNote: {
    hinglish:
      'Ye badlav is bill mein shamil hain. Manzoor na ho to "nahi" likh dijiye.',
    hindi:
      'ये बदलाव इस बिल में शामिल हैं। मंज़ूर न हो तो "नहीं" लिख दीजिए।',
    marathi:
      'हे बदल या बिलात समाविष्ट आहेत. मंजूर नसल्यास "नाही" लिहा.',
    english:
      'These substitutions are part of this bill. Reply "no" if they do not work for you.',
  },
  billSpeech: {
    hinglish:
      "Aapka bill taiyar hai. {count} items, total {total}{delivery}. Payment: {payment}. Confirm karne ke liye haan likhiye.",
    hindi:
      "आपका बिल तैयार है। {count} आइटम, कुल {total}{delivery}। भुगतान: {payment}। कन्फर्म करने के लिए हाँ लिखिए।",
    marathi:
      "तुमचे बिल तयार आहे. {count} वस्तू, एकूण {total}{delivery}. पेमेंट: {payment}. कन्फर्म करण्यासाठी हो म्हणा.",
    english:
      "Your bill is ready. {count} items, total {total}{delivery}. Payment: {payment}. Reply yes to confirm.",
  },
  billSpeechDelivery: {
    hinglish: ", delivery {charge} ke saath",
    hindi: ", डिलीवरी {charge} सहित",
    marathi: ", डिलिव्हरी {charge} सह",
    english: " (including delivery {charge})",
  },
  billSpeechSubstitutions: {
    hinglish: "Badlav: {changes}.",
    hindi: "बदलाव: {changes}।",
    marathi: "बदल: {changes}.",
    english: "Substitutions: {changes}.",
  },
  billSpeechSubstitutionItem: {
    hinglish: "{old} ki jagah {new}",
    hindi: "{old} की जगह {new}",
    marathi: "{old} च्या जागी {new}",
    english: "{old} replaced with {new}",
  },
  totalAccepted: {
    hinglish:
      "Total confirm ho gaya! Aapka order accept ho gaya hai. Dukaandaar jaldi delivery karenge.",
    hindi:
      "कुल राशि कन्फर्म हो गई! आपका ऑर्डर स्वीकार हो गया है। दुकानदार जल्दी डिलीवरी करेंगे।",
    marathi:
      "एकूण रक्कम कन्फर्म झाली! तुमची ऑर्डर स्वीकार झाली आहे. दुकानदार लवकर डिलिव्हरी करतील.",
    english:
      "Total confirmed! Your order is accepted. The shopkeeper will deliver it soon.",
  },
  totalRejected: {
    hinglish:
      "Theek hai, humne dukaandaar ko naya total bhejne ke liye bol diya hai. Update aate hi batayenge.",
    hindi:
      "ठीक है, हमने दुकानदार को नई कुल राशि भेजने के लिए कह दिया है। अपडेट आते ही बताएँगे।",
    marathi:
      "ठीक आहे, आम्ही दुकानदाराला नवीन एकूण रक्कम पाठवायला सांगितले आहे. अपडेट आल्यावर लगेच कळवू.",
    english:
      "Okay, I've asked the shopkeeper to send a new total. I'll update you as soon as it arrives.",
  },
  customerLabel: {
    hinglish: "Customer:",
    hindi: "ग्राहक:",
    marathi: "ग्राहक:",
    english: "Customer:",
  },
  clarifyGeneric: {
    hinglish:
      "Ek baat thoda unclear hai — item ka naam aur quantity dobara bata dijiye.",
    hindi: "एक बात थोड़ी अस्पष्ट है — आइटम का नाम और मात्रा दोबारा बता दीजिए।",
    marathi: "एक गोष्ट थोडी अस्पष्ट आहे — वस्तूचे नाव आणि प्रमाण पुन्हा सांगा.",
    english: "One detail is unclear — please send the item name and quantity again.",
  },
  ambiguousItem: {
    hinglish: "{name} — exact kaunsa item chahiye? Poora naam ya brand bataiye.",
    hindi: "{name} — असल में कौन सा आइटम चाहिए? पूरा नाम या ब्रांड बताइए।",
    marathi: "{name} — नक्की कोणती वस्तू हवी? पूरे नाव किंवा ब्रँड सांगा.",
    english: "{name} — which exact item do you mean? Please share the full name or brand.",
  },
  absurdQuantity: {
    hinglish: "{name} — {quantity} bahut zyada lag raha hai. Sahi quantity bataiye.",
    hindi: "{name} — {quantity} बहुत ज़्यादा लग रहा है। सही मात्रा बताइए।",
    marathi: "{name} — {quantity} खूप जास्त वाटते आहे. बरोबर प्रमाण सांगा.",
    english: "{name} — {quantity} seems unusually large. Please confirm the quantity.",
  },
  orderItemsAddedTitle: {
    hinglish: "Order update ho gaya — ye items add kar diye:",
    hindi: "ऑर्डर अपडेट हो गया — ये आइटम जोड़ दिए:",
    marathi: "ऑर्डर अपडेट झाली — या वस्तू जोडल्या:",
    english: "Order updated — these items were added:",
  },
  orderTooManyItems: {
    hinglish:
      "Ek order mein zyada se zyada {max} items aa sakte hain. Chhota order bhejiye ya alag order banaiye.",
    hindi:
      "एक ऑर्डर में ज़्यादा से ज़्यादा {max} आइटम आ सकते हैं। छोटा ऑर्डर भेजिए या अलग ऑर्डर बनाइए।",
    marathi:
      "एका ऑर्डरमध्ये जास्तीत जास्त {max} वस्तू असू शकतात. लहान ऑर्डर पाठवा किंवा वेगळी ऑर्डर बनवा.",
    english:
      "An order can have at most {max} items. Please send a smaller order or place a separate order.",
  },
  totalAcceptedUdhaarPending: {
    hinglish:
      "Udhaar order hai — shopkeeper ki approval ka intezaar hai. Approve hone par amount khate mein add hoga.",
    hindi:
      "उधार का ऑर्डर है — दुकानदार की मंज़ूरी का इंतज़ार है। मंज़ूरी मिलने पर राशि खाते में जुड़ेगी।",
    marathi:
      "हा उधारीचा ऑर्डर आहे — दुकानदाराच्या मंजुरीची प्रतीक्षा आहे. मंजुरी मिळाल्यावर रक्कम खात्यात जमा होईल.",
    english:
      "This is an udhaar order — it's waiting for the shopkeeper's approval. The amount will be added to your khata once approved.",
  },
  udhaarApprovedCustomer: {
    hinglish:
      "Shopkeeper ne udhaar approve kar diya hai. ₹{total} aapke khate mein add hue. Abhi kul khata: ₹{balance}.",
    hindi:
      "दुकानदार ने उधार मंज़ूर कर दिया है। ₹{total} आपके खाते में जोड़े गए। अभी कुल खाता: ₹{balance}।",
    marathi:
      "दुकानदाराने उधारी मंजूर केली आहे. ₹{total} तुमच्या खात्यात जमा केले. सध्या एकूण खाते: ₹{balance}.",
    english:
      "The shopkeeper approved your udhaar. ₹{total} was added to your khata. Current khata balance: ₹{balance}.",
  },
  udhaarRejectedCustomer: {
    hinglish:
      "Shopkeeper ne is order ka udhaar approve nahi kiya. Kripya COD ya UPI choose karke bhejiye.",
    hindi:
      "दुकानदार ने इस ऑर्डर का उधार मंज़ूर नहीं किया। कृपया COD या UPI चुनकर भेजिए।",
    marathi:
      "दुकानदाराने या ऑर्डरची उधारी मंजूर केली नाही. कृपया COD किंवा UPI निवडून पाठवा.",
    english:
      "The shopkeeper did not approve udhaar for this order. Please choose COD or UPI and reply.",
  },
  orderDelivered: {
    hinglish: "Aapka order #{ref} deliver ho gaya hai!",
    hindi: "आपका ऑर्डर #{ref} डिलीवर हो गया है!",
    marathi: "तुमची ऑर्डर #{ref} डिलिव्हर झाली आहे!",
    english: "Your order #{ref} has been delivered!",
  },
  paymentRecorded: {
    hinglish: "Payment record ho gaya: ₹{total}. Dhanyavaad!",
    hindi: "भुगतान दर्ज हो गया: ₹{total}। धन्यवाद!",
    marathi: "पेमेंट नोंदवले गेले: ₹{total}. धन्यवाद!",
    english: "Payment recorded: ₹{total}. Thank you!",
  },
  khataBalance: {
    hinglish: "Aapka khata balance: ₹{balance}.",
    hindi: "आपका खाता बैलेंस: ₹{balance}।",
    marathi: "तुमचे खाते शिल्लक: ₹{balance}.",
    english: "Your khata balance: ₹{balance}.",
  },
  shopUdhaarPendingAsk: {
    hinglish:
      "Udhaar order hai — approve karne ke liye 'approve #{ref}' ya reject ke liye 'reject #{ref}' bhejiye.",
    hindi:
      "यह उधार का ऑर्डर है — मंज़ूरी के लिए 'approve #{ref}' या अस्वीकार करने के लिए 'reject #{ref}' भेजिए।",
    marathi:
      "ही उधारीची ऑर्डर आहे — मंजुरीसाठी 'approve #{ref}' किंवा नकारासाठी 'reject #{ref}' पाठवा.",
    english:
      "This is an udhaar order — reply 'approve #{ref}' to approve or 'reject #{ref}' to decline.",
  },
  shopDeliveredAck: {
    hinglish: "Order #{ref} delivered mark ho gaya.",
    hindi: "ऑर्डर #{ref} डिलीवर दर्ज हो गया।",
    marathi: "ऑर्डर #{ref} डिलिव्हर नोंदवली.",
    english: "Order #{ref} marked as delivered.",
  },
  shopPaymentAck: {
    hinglish: "Payment record ho gaya: order #{ref}, ₹{total}.",
    hindi: "भुगतान दर्ज हो गया: ऑर्डर #{ref}, ₹{total}।",
    marathi: "पेमेंट नोंदवले: ऑर्डर #{ref}, ₹{total}.",
    english: "Payment recorded: order #{ref}, ₹{total}.",
  },
  shopUdhaarApprovedAck: {
    hinglish:
      "Udhaar approve ho gaya: order #{ref}, ₹{total} khate mein add hue. Customer ka kul khata: ₹{balance}.",
    hindi:
      "उधार मंज़ूर हो गया: ऑर्डर #{ref}, ₹{total} खाते में जोड़े गए। ग्राहक का कुल खाता: ₹{balance}।",
    marathi:
      "उधारी मंजूर झाली: ऑर्डर #{ref}, ₹{total} खात्यात जमा केले. ग्राहकाचे एकूण खाते: ₹{balance}.",
    english:
      "Udhaar approved: order #{ref}, ₹{total} added to the customer's khata. Current khata balance: ₹{balance}.",
  },
  shopUdhaarRejectedAck: {
    hinglish:
      "Order #{ref} ka udhaar reject kar diya. Customer ko COD/UPI choose karne ke liye kaha hai.",
    hindi:
      "ऑर्डर #{ref} का उधार अस्वीकार कर दिया। ग्राहक को COD/UPI चुनने के लिए कहा है।",
    marathi:
      "ऑर्डर #{ref} ची उधारी नाकारली. ग्राहकाला COD/UPI निवडण्यास सांगितले आहे.",
    english:
      "Udhaar for order #{ref} was rejected. I've asked the customer to choose COD or UPI.",
  },
  shopCommandNoMatching: {
    hinglish: "Is command ke liye koi pending order nahi mila.",
    hindi: "इस कमांड के लिए कोई पेंडिंग ऑर्डर नहीं मिला।",
    marathi: "या कमांडसाठी कोणतीही प्रलंबित ऑर्डर सापडली नाही.",
    english: "I couldn't find a pending order for that command.",
  },
  shopCommandNeedsAccepted: {
    hinglish:
      "Ye command sirf accepted order par chalti hai — pehle customer bill confirm kare.",
    hindi:
      "यह कमांड सिर्फ़ स्वीकार किए गए ऑर्डर पर चलती है — पहले ग्राहक बिल कन्फर्म करे।",
    marathi:
      "ही कमांड फक्त स्वीकारलेल्या ऑर्डरवर चालते — आधी ग्राहकाने बिल कन्फर्म करावे.",
    english:
      "That command works only on an accepted order — the customer needs to confirm the bill first.",
  },
  shopUdhaarApproveBeforeDeliver: {
    hinglish:
      "Order #{ref} udhaar hai — pehle 'approve #{ref}' ya 'reject #{ref}' bhejiye, phir delivered mark kijiye.",
    hindi:
      "ऑर्डर #{ref} उधार है — पहले 'approve #{ref}' या 'reject #{ref}' भेजिए, फिर डिलीवर दर्ज कीजिए।",
    marathi:
      "ऑर्डर #{ref} उधारीची आहे — आधी 'approve #{ref}' किंवा 'reject #{ref}' पाठवा, मग डिलिव्हर नोंदवा.",
    english:
      "Order #{ref} is an udhaar order — reply 'approve #{ref}' or 'reject #{ref}' first, then mark it delivered.",
  },
  shopUdhaarNotPending: {
    hinglish: "Order #{ref} ka udhaar approval pending nahi hai.",
    hindi: "ऑर्डर #{ref} की उधार मंज़ूरी पेंडिंग नहीं है।",
    marathi: "ऑर्डर #{ref} ची उधारी मंजुरी प्रलंबित नाही.",
    english: "Order #{ref} has no pending udhaar approval.",
  },
  shopUdhaarRejectedWaiting: {
    hinglish:
      "Order #{ref} ka udhaar reject ho chuka hai — customer ke COD/UPI choose karne ka intezaar hai.",
    hindi:
      "ऑर्डर #{ref} का उधार अस्वीकार हो चुका है — ग्राहक के COD/UPI चुनने का इंतज़ार है।",
    marathi:
      "ऑर्डर #{ref} ची उधारी नाकारली आहे — ग्राहकाने COD/UPI निवडण्याची वाट पाहत आहे.",
    english:
      "Udhaar for order #{ref} was already rejected — waiting for the customer to choose COD or UPI.",
  },
  khataHistoryTitle: {
    hinglish: "Khata history (latest pehle):",
    hindi: "खाता विवरण (नवीनतम पहले):",
    marathi: "खाते तपशील (नवीनतम आधी):",
    english: "Khata history (latest first):",
  },
  khataHistoryEmpty: {
    hinglish: "Abhi tak koi khata entry nahi hai.",
    hindi: "अभी तक कोई खाता प्रविष्टि नहीं है।",
    marathi: "अद्याप कोणतीही खाते नोंद नाही.",
    english: "There are no khata entries yet.",
  },
  khataHistoryMore: {
    hinglish: "… aur purani entries bhi hain.",
    hindi: "… और पुरानी प्रविष्टियाँ भी हैं।",
    marathi: "… आणि जुन्या नोंदी देखील आहेत.",
    english: "… and older entries exist too.",
  },
  khataEntryUdhaar: {
    hinglish: "Udhaar",
    hindi: "उधार",
    marathi: "उधारी",
    english: "Udhaar",
  },
  khataEntryPayment: {
    hinglish: "Payment",
    hindi: "भुगतान",
    marathi: "पेमेंट",
    english: "Payment",
  },
  shopKhataSummaryTitle: {
    hinglish: "Khata summary — kul bakaya ₹{total} ({count} customers):",
    hindi: "खाता सारांश — कुल बकाया ₹{total} ({count} ग्राहक):",
    marathi: "खाते सारांश — एकूण बाकी ₹{total} ({count} ग्राहक):",
    english: "Khata summary — total outstanding ₹{total} ({count} customers):",
  },
  shopKhataSummaryEmpty: {
    hinglish: "Abhi kisi customer ka khata bakaya nahi hai.",
    hindi: "अभी किसी ग्राहक का खाता बकाया नहीं है।",
    marathi: "सध्या कोणत्याही ग्राहकाचे खाते बाकी नाही.",
    english: "No customer has an outstanding khata balance right now.",
  },
  shopKhataSummaryMore: {
    hinglish: "… aur {count} customers",
    hindi: "… और {count} ग्राहक",
    marathi: "… आणि {count} ग्राहक",
    english: "… and {count} more customers",
  },
  shopKhataSummaryReminded: {
    hinglish: "reminded {date}",
    hindi: "रिमाइंडर: {date}",
    marathi: "आठवण: {date}",
    english: "reminded {date}",
  },
  shopKhataSummaryHint: {
    hinglish:
      "Reminder bhejne ke liye: 'remind khata all' ya 'remind khata 9876543210'.",
    hindi:
      "रिमाइंडर भेजने के लिए: 'remind khata all' या 'remind khata 9876543210'।",
    marathi:
      "आठवण पाठवण्यासाठी: 'remind khata all' किंवा 'remind khata 9876543210'.",
    english:
      "To send reminders: 'remind khata all' or 'remind khata 9876543210'.",
  },
  khataReminderUsage: {
    hinglish:
      "Kis customer ko reminder bhejna hai? 'remind khata all' ya 'remind khata <phone number>' bhejiye.",
    hindi:
      "किस ग्राहक को रिमाइंडर भेजना है? 'remind khata all' या 'remind khata <फोन नंबर>' भेजिए।",
    marathi:
      "कोणत्या ग्राहकाला आठवण पाठवायची? 'remind khata all' किंवा 'remind khata <फोन नंबर>' पाठवा.",
    english:
      "Who should get the reminder? Reply 'remind khata all' or 'remind khata <phone number>'.",
  },
  khataReminderNoPendingForPhone: {
    hinglish: "Is number ka koi pending khata balance nahi mila.",
    hindi: "इस नंबर का कोई बकाया खाता बैलेंस नहीं मिला।",
    marathi: "या नंबरचे कोणतेही बाकी खाते शिल्लक सापडले नाही.",
    english: "I couldn't find an outstanding khata balance for that number.",
  },
  khataReminderAmbiguous: {
    hinglish:
      "Ye number ek se zyada customers se match karta hai — poora 10-digit number bhejiye.",
    hindi:
      "यह नंबर एक से ज़्यादा ग्राहकों से मेल खाता है — पूरा 10 अंकों का नंबर भेजिए।",
    marathi:
      "हा नंबर एकापेक्षा जास्त ग्राहकांशी जुळतो — पूरा 10 अंकी नंबर पाठवा.",
    english:
      "That number matches more than one customer — please send the full 10-digit number.",
  },
  khataReminderAllClear: {
    hinglish:
      "Koi pending khata balance nahi hai — reminder bhejne ki zaroorat nahi.",
    hindi:
      "कोई बकाया खाता बैलेंस नहीं है — रिमाइंडर भेजने की ज़रूरत नहीं।",
    marathi:
      "कोणतेही बाकी खाते शिल्लक नाही — आठवण पाठवण्याची गरज नाही.",
    english: "There are no outstanding khata balances — no reminder needed.",
  },
  khataReminderSentTitle: {
    hinglish: "Khata reminder bhej diya ({count}):",
    hindi: "खाता रिमाइंडर भेज दिया ({count}):",
    marathi: "खाते आठवण पाठवली ({count}):",
    english: "Khata reminder sent ({count}):",
  },
  khataReminderFailedNote: {
    hinglish:
      "{count} reminder bhej nahi paaye — thodi der baad dobara try kijiye.",
    hindi:
      "{count} रिमाइंडर नहीं भेज पाए — थोड़ी देर बाद दोबारा कोशिश कीजिए।",
    marathi:
      "{count} आठवणी पाठवता आल्या नाहीत — थोड्या वेळाने पुन्हा प्रयत्न करा.",
    english:
      "Couldn't send {count} reminder(s) — please try again in a little while.",
  },
  khataReminderRemainingNote: {
    hinglish:
      "… aur {count} customers bache hain, agli baar 'remind khata all' bhejiye.",
    hindi:
      "… और {count} ग्राहक बाकी हैं, अगली बार 'remind khata all' भेजिए।",
    marathi:
      "… आणि {count} ग्राहक शिल्लक आहेत, पुढच्या वेळी 'remind khata all' पाठवा.",
    english:
      "… {count} more customers remain; send 'remind khata all' again next time.",
  },
  khataReminderNamed: {
    hinglish:
      "Namaste {name}, {shop} se yaad dila rahe hain — aapka khata balance ₹{balance} hai. Kripya samay par payment kar dijiye. Dhanyavaad.",
    hindi:
      "नमस्ते {name}, {shop} से याद दिला रहे हैं — आपका खाता बैलेंस ₹{balance} है। कृपया समय पर भुगतान कर दीजिए। धन्यवाद।",
    marathi:
      "नमस्कार {name}, {shop} कडून आठवण देत आहोत — तुमचे खाते शिल्लक ₹{balance} आहे. कृपया वेळेवर पेमेंट करा. धन्यवाद.",
    english:
      "Hello {name}, a gentle reminder from {shop} — your khata balance is ₹{balance}. Please make the payment at your convenience. Thank you.",
  },
  khataReminderGeneric: {
    hinglish:
      "Namaste, {shop} se yaad dila rahe hain — aapka khata balance ₹{balance} hai. Kripya samay par payment kar dijiye. Dhanyavaad.",
    hindi:
      "नमस्ते, {shop} से याद दिला रहे हैं — आपका खाता बैलेंस ₹{balance} है। कृपया समय पर भुगतान कर दीजिए। धन्यवाद।",
    marathi:
      "नमस्कार, {shop} कडून आठवण देत आहोत — तुमचे खाते शिल्लक ₹{balance} आहे. कृपया वेळेवर पेमेंट करा. धन्यवाद.",
    english:
      "Hello, a gentle reminder from {shop} — your khata balance is ₹{balance}. Please make the payment at your convenience. Thank you.",
  },
} as const satisfies Record<string, Record<ReplyLanguage, string>>;

function bullets(lines: string[]): string {
  return lines.map((line) => `• ${line}`).join("\n");
}

function joinBlocks(blocks: string[]): string {
  return blocks.filter((block) => block.length > 0).join("\n\n");
}

function formatTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? values[key] : match,
  );
}

function orderRefLine(
  ref: string | null | undefined,
  language: ReplyLanguage,
): string {
  return ref ? `${COPY.orderRefLabel[language]} #${ref}` : "";
}

function cleanQuestions(questions: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const question of questions) {
    const trimmed = question.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
  }
  return cleaned;
}

/**
 * Questions for items that still lack a quantity or unit. Only used when the
 * model did not already return clarifying questions for the draft.
 */
export function deriveMissingDetailQuestions(
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[],
  language: ReplyLanguage,
): string[] {
  const questions: string[] = [];

  for (const item of items) {
    if (item.quantity === null) {
      questions.push(
        formatTemplate(COPY.missingQty[language], { name: item.name.trim() }),
      );
    } else if (!item.unit || !item.unit.trim()) {
      questions.push(
        formatTemplate(COPY.missingUnit[language], {
          qty: formatQuantity(item.quantity),
          name: item.name.trim(),
        }),
      );
    }
  }

  return cleanQuestions(questions);
}

export interface ItemsReplyInput {
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[];
  questions?: string[];
  language: ReplyLanguage;
}

export function buildItemsReply({
  items,
  questions = [],
  language,
}: ItemsReplyInput): string {
  const cleanedQuestions = cleanQuestions(questions);

  if (items.length === 0) {
    if (cleanedQuestions.length > 0) {
      return joinBlocks([
        COPY.clarifyIntro[language],
        bullets(cleanedQuestions),
        COPY.clarifyFooter[language],
      ]);
    }
    return COPY.noItems[language];
  }

  if (cleanedQuestions.length > 0) {
    return joinBlocks([
      COPY.clarifyIntro[language],
      bullets(cleanedQuestions),
      COPY.clarifyFooter[language],
    ]);
  }

  return joinBlocks([
    COPY.itemsIntro[language],
    bullets(items.map(formatOrderItemLine)),
    COPY.confirmPrompt[language],
  ]);
}

export type MissingCheckoutField = "address" | "payment";

export interface OrderReviewReplyInput {
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[];
  itemQuestions?: string[];
  missingFields?: readonly MissingCheckoutField[];
  language: ReplyLanguage;
}

/**
 * One combined reply showing the understood items plus every missing detail
 * (item clarifications, delivery address, payment choice) so the customer can
 * finish checkout in a single reply.
 */
export function buildOrderReviewReply({
  items,
  itemQuestions = [],
  missingFields = [],
  language,
}: OrderReviewReplyInput): string {
  const questions = cleanQuestions(itemQuestions);
  if (items.length === 0) {
    return buildItemsReply({ items: [], questions, language });
  }

  const asks = [...questions];
  if (missingFields.includes("address")) asks.push(COPY.askAddress[language]);
  if (missingFields.includes("payment")) asks.push(COPY.askPayment[language]);

  const blocks = [COPY.itemsIntro[language], bullets(items.map(formatOrderItemLine))];
  if (asks.length > 0) {
    blocks.push(COPY.orderNeedDetails[language], bullets(asks));
    if (missingFields.length > 0) blocks.push(COPY.deliveryTimeHint[language]);
  } else {
    blocks.push(COPY.confirmPrompt[language]);
  }
  return joinBlocks(blocks);
}

export function formatPaymentMode(mode: PaymentMode, language: ReplyLanguage): string {
  switch (mode) {
    case "cash":
      return COPY.paymentCash[language];
    case "upi":
      return COPY.paymentUpi[language];
    case "udhaar":
      return COPY.paymentUdhaar[language];
  }
}

export function formatDeliveryTime(
  deliveryTime: string | null | undefined,
  language: ReplyLanguage,
): string {
  const trimmed = deliveryTime?.trim();
  return trimmed ? trimmed : COPY.asap[language];
}

function checkoutDetailLines(
  details: {
    deliveryAddress?: string | null;
    paymentMode?: PaymentMode | null;
    deliveryTime?: string | null;
  },
  language: ReplyLanguage,
): string[] {
  const lines: string[] = [];
  if (details.deliveryAddress?.trim()) {
    lines.push(`${COPY.addressLabel[language]}: ${details.deliveryAddress.trim()}`);
  }
  if (details.paymentMode) {
    lines.push(
      `${COPY.paymentLabel[language]}: ${formatPaymentMode(details.paymentMode, language)}`,
    );
  }
  if (details.deliveryTime !== undefined) {
    lines.push(
      `${COPY.deliveryTimeLabel[language]}: ${formatDeliveryTime(details.deliveryTime, language)}`,
    );
  }
  return lines;
}

export interface ConfirmedOrderReplyInput {
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[];
  deliveryAddress: string | null;
  paymentMode: PaymentMode | null;
  deliveryTime: string | null;
  language: ReplyLanguage;
  orderRef?: string | null;
  shopkeeperNotified?: boolean;
}

/** Confirmation sent to the customer once an order is complete and forwarded. */
export function buildConfirmedOrderReply({
  items,
  deliveryAddress,
  paymentMode,
  deliveryTime,
  language,
  orderRef,
  shopkeeperNotified = true,
}: ConfirmedOrderReplyInput): string {
  return joinBlocks([
    shopkeeperNotified
      ? COPY.confirmedHeader[language]
      : COPY.confirmedHeaderPendingNotify[language],
    orderRefLine(orderRef, language),
    bullets(items.map(formatOrderItemLine)),
    checkoutDetailLines(
      { deliveryAddress, paymentMode, deliveryTime },
      language,
    ).join("\n"),
    COPY.confirmedHelp[language],
  ]);
}

export function buildAddressSavedReply(
  address: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.addressSavedItemsPrompt[language], {
    address: address.trim(),
  });
}

export function buildPaymentSavedReply(
  paymentMode: PaymentMode,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.paymentSavedItemsPrompt[language], {
    payment: formatPaymentMode(paymentMode, language),
  });
}

export function buildCardUnsupportedQuestion(language: ReplyLanguage): string {
  return COPY.cardUnsupportedQuestion[language];
}

export function buildDeliveryTimeUnclearQuestion(language: ReplyLanguage): string {
  return COPY.deliveryTimeUnclearQuestion[language];
}

export function buildNoPreviousOrderReply(language: ReplyLanguage): string {
  return COPY.noPreviousOrder[language];
}

const CHECKOUT_CLARIFICATION_QUESTIONS = new Set<string>([
  ...Object.values(COPY.cardUnsupportedQuestion),
  ...Object.values(COPY.deliveryTimeUnclearQuestion),
]);

/** True for the synthetic card / delivery-time clarification questions. */
export function isCheckoutClarificationQuestion(question: string): boolean {
  return CHECKOUT_CLARIFICATION_QUESTIONS.has(question.trim());
}

function statusLabel(status: Order["status"], language: ReplyLanguage): string {
  switch (status) {
    case "draft":
      return COPY.statusDraft[language];
    case "confirmed":
      return COPY.statusConfirmed[language];
    case "priced":
      return COPY.statusPriced[language];
    case "accepted":
      return COPY.statusAccepted[language];
    case "delivered":
      return COPY.statusDelivered[language];
    case "cancelled":
      return COPY.statusCancelled[language];
    case "expired":
      return COPY.statusExpired[language];
  }
}

export interface OrderStatusReplyInput {
  order: Pick<
    Order,
    | "id"
    | "status"
    | "items"
    | "total"
    | "deliveryCharge"
    | "deliveryAddress"
    | "deliveryTime"
    | "paymentMode"
  >;
  orderRef?: string | null;
  language: ReplyLanguage;
}

/** Read-only summary of an order for "status" / "kab aayega" questions. */
export function buildOrderStatusReply({
  order,
  orderRef,
  language,
}: OrderStatusReplyInput): string {
  const summary: string[] = [];
  if (order.total !== null) {
    summary.push(`${COPY.billTotalLabel[language]}: ${formatMoney(order.total)}`);
  }
  const detailLines = checkoutDetailLines(
    {
      deliveryAddress: order.deliveryAddress ?? undefined,
      paymentMode: order.paymentMode ?? undefined,
      deliveryTime: order.deliveryTime,
    },
    language,
  );

  return joinBlocks([
    COPY.statusTitle[language],
    orderRefLine(orderRef, language),
    formatTemplate(COPY.statusLine[language], {
      status: statusLabel(order.status, language),
    }),
    bullets(order.items.map(formatOrderItemLine)),
    detailLines.join("\n"),
    summary.join("\n"),
    COPY.statusHelp[language],
  ]);
}

export interface OrderDetailsUpdatedReplyInput {
  orderRef?: string | null;
  deliveryAddress?: string | null;
  paymentMode?: PaymentMode | null;
  deliveryTime?: string | null;
  language: ReplyLanguage;
}

export function buildOrderDetailsUpdatedReply({
  orderRef,
  deliveryAddress,
  paymentMode,
  deliveryTime,
  language,
}: OrderDetailsUpdatedReplyInput): string {
  return joinBlocks([
    COPY.detailsUpdated[language],
    orderRefLine(orderRef, language),
    checkoutDetailLines(
      {
        deliveryAddress: deliveryAddress ?? undefined,
        paymentMode: paymentMode ?? undefined,
        deliveryTime: deliveryTime === undefined ? undefined : deliveryTime,
      },
      language,
    ).join("\n"),
  ]);
}

export function buildMediaUnsupportedReply(language: ReplyLanguage): string {
  return COPY.mediaUnsupported[language];
}

export function buildPhotoExtractionFailedReply(language: ReplyLanguage): string {
  return COPY.photoFailed[language];
}

export function buildShopkeeperPhotoExtractionFailedReply(
  language: ReplyLanguage,
): string {
  return COPY.shopPhotoFailed[language];
}

export function buildVoiceEmptyReply(language: ReplyLanguage): string {
  return COPY.voiceEmpty[language];
}

export function buildVoiceTranscriptionFailedReply(language: ReplyLanguage): string {
  return COPY.voiceFailed[language];
}

export function buildCancelledReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([COPY.cancelled[language], orderRefLine(orderRef, language)]);
}

export function buildConfirmedReply(language: ReplyLanguage): string {
  return COPY.confirmed[language];
}

export function buildOrderInProgressReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([
    COPY.orderInProgress[language],
    orderRefLine(orderRef, language),
  ]);
}

export function buildOrderAcceptedReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([
    COPY.orderAccepted[language],
    orderRefLine(orderRef, language),
  ]);
}

export function buildErrorMessage(language: ReplyLanguage): string {
  return COPY.error[language];
}

export function buildTotalAcceptedReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([COPY.totalAccepted[language], orderRefLine(orderRef, language)]);
}

export function buildTotalRejectedReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([COPY.totalRejected[language], orderRefLine(orderRef, language)]);
}

export function formatMoney(value: number): string {
  return `₹${formatQuantity(roundMoney(Math.max(0, value)))}`;
}

type PricedBillItem = Pick<
  OrderItem,
  "name" | "quantity" | "unit" | "available" | "unitPrice" | "note"
> & { substitute?: string | null };

interface BillSubstitution {
  oldName: string;
  newName: string;
}

function billSubstitutions(items: readonly PricedBillItem[]): BillSubstitution[] {
  const substitutions: BillSubstitution[] = [];
  for (const item of items) {
    if (item.available !== false) continue;
    const substitute = item.substitute?.trim();
    if (!substitute) continue;
    substitutions.push({ oldName: item.name.trim(), newName: substitute });
  }
  return substitutions;
}

function formatBillItemLine(item: PricedBillItem, language: ReplyLanguage): string {
  const base = formatOrderItemLine(item);
  const note = item.note?.trim() ? ` (${item.note.trim()})` : "";

  if (item.available === false) {
    return `${base} — ${COPY.billUnavailable[language]}${note}`;
  }

  if (item.unitPrice !== null) {
    const perUnit = item.unit
      ? `${formatMoney(item.unitPrice)}/${item.unit}`
      : formatMoney(item.unitPrice);
    if (item.quantity !== null) {
      const lineTotal = formatMoney(roundMoney(item.unitPrice * item.quantity));
      return `${base} — ${perUnit} = ${lineTotal}${note}`;
    }
    return `${base} — ${perUnit}${note}`;
  }

  return `${base}${note}`;
}

function computeBillSubtotal(items: readonly PricedBillItem[]): number | null {
  let sum = 0;
  for (const item of items) {
    if (item.available === false) continue;
    if (item.unitPrice === null || item.quantity === null) return null;
    sum += item.unitPrice * item.quantity;
  }
  return roundMoney(sum);
}

export interface PricedBillInput {
  items: readonly PricedBillItem[];
  deliveryCharge: number;
  total: number;
  language: ReplyLanguage;
  paymentMode?: PaymentMode | null;
  deliveryAddress?: string | null;
  deliveryTime?: string | null;
  orderRef?: string | null;
  preface?: string | null;
}

/** Final bill sent to the customer after the shopkeeper prices the order. */
export function buildPricedBillReply({
  items,
  deliveryCharge,
  total,
  language,
  paymentMode,
  deliveryAddress,
  deliveryTime,
  orderRef,
  preface,
}: PricedBillInput): string {
  const subtotal = computeBillSubtotal(items);
  const summary: string[] = [];

  if (subtotal !== null) {
    summary.push(`${COPY.billSubtotalLabel[language]}: ${formatMoney(subtotal)}`);
  }
  if (deliveryCharge > 0) {
    summary.push(`${COPY.billDeliveryLabel[language]}: ${formatMoney(deliveryCharge)}`);
  }
  summary.push(`${COPY.billTotalLabel[language]}: ${formatMoney(total)}`);

  const detailLines = checkoutDetailLines(
    {
      deliveryAddress: deliveryAddress ?? undefined,
      paymentMode: paymentMode ?? undefined,
      deliveryTime: deliveryTime === undefined ? undefined : deliveryTime,
    },
    language,
  );
  const substitutions = billSubstitutions(items);

  return joinBlocks([
    preface?.trim() || "",
    COPY.billIntro[language],
    orderRefLine(orderRef, language),
    bullets(items.map((item) => formatBillItemLine(item, language))),
    substitutions.length > 0 ? COPY.substitutionTitle[language] : "",
    substitutions.length > 0
      ? bullets(
          substitutions.map(
            ({ oldName, newName }) => `${oldName} → ${newName}`,
          ),
        )
      : "",
    substitutions.length > 0 ? COPY.substitutionNote[language] : "",
    summary.join("\n"),
    detailLines.join("\n"),
    COPY.billConfirmPrompt[language],
  ]);
}

export interface PricedBillSpeechInput {
  total: number;
  deliveryCharge: number;
  itemCount: number;
  paymentMode?: PaymentMode | null;
  substitutions?: readonly BillSubstitution[];
  language: ReplyLanguage;
}

/** Short spoken summary for the read-aloud bill voice note. */
export function buildPricedBillSpeech({
  total,
  deliveryCharge,
  itemCount,
  paymentMode,
  substitutions = [],
  language,
}: PricedBillSpeechInput): string {
  const delivery =
    deliveryCharge > 0
      ? formatTemplate(COPY.billSpeechDelivery[language], {
          charge: formatMoney(deliveryCharge),
        })
      : "";
  const payment = paymentMode ? formatPaymentMode(paymentMode, language) : "-";
  const main = formatTemplate(COPY.billSpeech[language], {
    count: String(itemCount),
    total: formatMoney(total),
    delivery,
    payment,
  });

  if (substitutions.length === 0) return main;
  const changes = substitutions
    .map(({ oldName, newName }) =>
      formatTemplate(COPY.billSpeechSubstitutionItem[language], {
        old: oldName,
        new: newName,
      }),
    )
    .join("; ");
  return joinBlocks([
    main,
    formatTemplate(COPY.billSpeechSubstitutions[language], { changes }),
  ]);
}

export function buildPricingIssuesQuestions(
  issues: readonly PricingIssue[],
  unclear: readonly string[],
  language: ReplyLanguage,
): string[] {
  const questions: string[] = [];

  for (const issue of issues) {
    switch (issue.kind) {
      case "availability":
        questions.push(
          formatTemplate(COPY.pricingMissingAvailability[language], {
            name: issue.itemName,
          }),
        );
        break;
      case "total_missing":
        questions.push(COPY.pricingTotalMissing[language]);
        break;
      case "total_mismatch":
        questions.push(
          formatTemplate(COPY.pricingMismatch[language], {
            computed: formatMoney(issue.computedTotal),
            stated: formatMoney(issue.statedTotal),
          }),
        );
        break;
    }
  }

  questions.push(...sanitizeClarifyingQuestions(unclear, language));
  return cleanQuestions(questions);
}

export function buildPricingQuestionsReply(
  questions: readonly string[],
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  const cleaned = cleanQuestions([...questions]);
  if (cleaned.length === 0) return COPY.shopNewOrderAsk[language];

  return joinBlocks([
    COPY.shopPricingQuestionsIntro[language],
    orderRefLine(orderRef, language),
    bullets(cleaned),
    COPY.shopPricingQuestionsFooter[language],
  ]);
}

export interface ShopkeeperPricingPromptOptions {
  orderRef?: string | null;
  pendingRefs?: readonly string[];
}

export function buildShopkeeperPricingPrompt(
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[],
  language: ReplyLanguage,
  options: ShopkeeperPricingPromptOptions = {},
): string {
  const pendingRefs = options.pendingRefs ?? [];
  return joinBlocks([
    COPY.shopPricingPromptIntro[language],
    orderRefLine(options.orderRef, language),
    bullets(items.map(formatOrderItemLine)),
    pendingRefs.length > 1
      ? formatTemplate(COPY.shopPendingOrders[language], {
          refs: pendingRefs.map((ref) => `#${ref}`).join(", "),
        })
      : "",
    pendingRefs.length > 1 ? COPY.shopReplyWithRefHint[language] : "",
    COPY.shopNewOrderAsk[language],
  ]);
}

export function buildShopkeeperOrderRefNotFoundReply(
  pendingRefs: readonly string[],
  language: ReplyLanguage,
): string {
  return joinBlocks([
    COPY.shopOrderRefNotFound[language],
    pendingRefs.length > 0
      ? formatTemplate(COPY.shopPendingOrders[language], {
          refs: pendingRefs.map((ref) => `#${ref}`).join(", "),
        })
      : "",
  ]);
}

export function buildNoPendingPricingReply(language: ReplyLanguage): string {
  return COPY.noPendingPricing[language];
}

export function buildShopkeeperMediaUnsupportedReply(language: ReplyLanguage): string {
  return COPY.shopMediaUnsupported[language];
}

function customerLabel(
  customerName: string | null,
  customerPhone: string,
  language: ReplyLanguage,
): string {
  const customer = customerName
    ? `${customerName} (${customerPhone})`
    : customerPhone;
  return `${COPY.customerLabel[language]} ${customer}`;
}

export interface ShopkeeperOrderInput {
  customerName: string | null;
  customerPhone: string;
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[];
  deliveryAddress?: string | null;
  paymentMode?: PaymentMode | null;
  deliveryTime?: string | null;
  orderRef?: string | null;
  language?: ReplyLanguage;
}

export function buildShopkeeperNewOrderMessage({
  customerName,
  customerPhone,
  items,
  deliveryAddress,
  paymentMode,
  deliveryTime,
  orderRef,
  language = "hinglish",
}: ShopkeeperOrderInput): string {
  return joinBlocks([
    COPY.shopNewOrderTitle[language],
    orderRefLine(orderRef, language),
    bullets(items.map(formatOrderItemLine)),
    checkoutDetailLines(
      {
        deliveryAddress: deliveryAddress ?? undefined,
        paymentMode: paymentMode ?? undefined,
        deliveryTime: deliveryTime === undefined ? undefined : deliveryTime,
      },
      language,
    ).join("\n"),
    customerLabel(customerName, customerPhone, language),
    COPY.shopNewOrderAsk[language],
  ]);
}

export interface ShopkeeperPricingAckInput {
  customerName: string | null;
  customerPhone: string;
  deliveryCharge: number;
  total: number;
  orderRef?: string | null;
  language: ReplyLanguage;
}

export function buildShopkeeperPricingAck({
  customerName,
  customerPhone,
  deliveryCharge,
  total,
  orderRef,
  language,
}: ShopkeeperPricingAckInput): string {
  const totalLine =
    `${COPY.billTotalLabel[language]}: ${formatMoney(total)}` +
    (deliveryCharge > 0
      ? ` (${COPY.billDeliveryLabel[language]}: ${formatMoney(deliveryCharge)})`
      : "");

  return joinBlocks([
    COPY.shopBillSentTitle[language],
    orderRefLine(orderRef, language),
    customerLabel(customerName, customerPhone, language),
    totalLine,
    COPY.shopWaitingForCustomer[language],
  ]);
}

export interface ShopkeeperTotalAcceptedInput {
  customerName: string | null;
  customerPhone: string;
  total: number;
  deliveryAddress?: string | null;
  paymentMode?: PaymentMode | null;
  deliveryTime?: string | null;
  orderRef?: string | null;
  language: ReplyLanguage;
  /** Adds udhaar approve/reject instructions for accepted udhaar orders. */
  udhaarPending?: boolean;
}

export function buildShopkeeperTotalAcceptedMessage({
  customerName,
  customerPhone,
  total,
  deliveryAddress,
  paymentMode,
  deliveryTime,
  orderRef,
  language,
  udhaarPending = false,
}: ShopkeeperTotalAcceptedInput): string {
  return joinBlocks([
    formatTemplate(COPY.shopTotalAccepted[language], {
      total: formatMoney(total),
    }),
    orderRefLine(orderRef, language),
    customerLabel(customerName, customerPhone, language),
    checkoutDetailLines(
      {
        deliveryAddress: deliveryAddress ?? undefined,
        paymentMode: paymentMode ?? undefined,
        deliveryTime: deliveryTime === undefined ? undefined : deliveryTime,
      },
      language,
    ).join("\n"),
    COPY.shopAcceptedNext[language],
    udhaarPending && orderRef
      ? formatTemplate(COPY.shopUdhaarPendingAsk[language], { ref: orderRef })
      : "",
  ]);
}

export interface ShopkeeperTotalRejectedInput {
  customerName: string | null;
  customerPhone: string;
  total: number;
  customerMessage?: string;
  orderRef?: string | null;
  language: ReplyLanguage;
}

export function buildShopkeeperTotalRejectedMessage({
  customerName,
  customerPhone,
  total,
  customerMessage,
  orderRef,
  language,
}: ShopkeeperTotalRejectedInput): string {
  const blocks = [
    formatTemplate(COPY.shopTotalRejected[language], {
      total: formatMoney(total),
    }),
    orderRefLine(orderRef, language),
    customerLabel(customerName, customerPhone, language),
  ];

  const message = customerMessage?.trim();
  if (message) blocks.push(`"${message.slice(0, 500)}"`);
  blocks.push(COPY.shopRejectedAsk[language]);

  return joinBlocks(blocks);
}

export interface ShopkeeperOrderCancelledInput {
  customerName: string | null;
  customerPhone: string;
  orderRef?: string | null;
  language: ReplyLanguage;
}

export function buildShopkeeperOrderCancelledMessage({
  customerName,
  customerPhone,
  orderRef,
  language,
}: ShopkeeperOrderCancelledInput): string {
  return joinBlocks([
    COPY.shopOrderCancelled[language],
    orderRefLine(orderRef, language),
    customerLabel(customerName, customerPhone, language),
  ]);
}

export interface ShopkeeperOrderUpdatedInput extends ShopkeeperOrderInput {
  language: ReplyLanguage;
}

export function buildShopkeeperOrderUpdatedMessage({
  customerName,
  customerPhone,
  items,
  deliveryAddress,
  paymentMode,
  deliveryTime,
  orderRef,
  language,
}: ShopkeeperOrderUpdatedInput): string {
  return joinBlocks([
    COPY.shopOrderUpdated[language],
    orderRefLine(orderRef, language),
    customerLabel(customerName, customerPhone, language),
    bullets(items.map(formatOrderItemLine)),
    checkoutDetailLines(
      {
        deliveryAddress: deliveryAddress ?? undefined,
        paymentMode: paymentMode ?? undefined,
        deliveryTime: deliveryTime === undefined ? undefined : deliveryTime,
      },
      language,
    ).join("\n"),
  ]);
}

/**
 * Checks whether text is already in the language/script expected for a reply.
 * Devanagari Marathi markers distinguish Marathi from Hindi, and Hinglish uses
 * Latin script. Used before asking Mayura to translate a model question.
 */
export function questionMatchesReplyLanguage(
  question: string,
  language: ReplyLanguage,
): boolean {
  const hasDevanagari = DEVANAGARI_RE.test(question);
  const hasLatin = /[A-Za-z]/.test(question);
  if (language === "marathi") {
    return hasDevanagari && MARATHI_DEVANAGARI_RE.test(question);
  }
  if (language === "hindi") {
    return hasDevanagari;
  }
  return !hasDevanagari && hasLatin;
}

function isQuestionInReplyLanguage(
  question: string,
  language: ReplyLanguage,
): boolean {
  const hasDevanagari = DEVANAGARI_RE.test(question);
  const hasLatin = /[A-Za-z]/.test(question);
  if (language === "hindi" || language === "marathi") {
    return hasDevanagari;
  }
  return !hasDevanagari && hasLatin;
}

/**
 * Validates model-generated clarifying questions against the reply language
 * and script. Questions in another language/script (for example English for
 * a Hindi customer, or Hindi for an English customer) are replaced with a
 * localized generic question instead of being passed through verbatim.
 */
export function sanitizeClarifyingQuestions(
  questions: readonly string[],
  language: ReplyLanguage,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of questions) {
    if (typeof raw !== "string") continue;
    const trimmed = truncateText(raw.trim(), MAX_ORDER_QUESTION_LENGTH);
    if (!trimmed) continue;
    const localized = isQuestionInReplyLanguage(trimmed, language)
      ? trimmed
      : COPY.clarifyGeneric[language];
    if (seen.has(localized)) continue;
    seen.add(localized);
    result.push(localized);
    if (result.length >= MAX_ORDER_QUESTIONS) break;
  }

  return result;
}

export function buildGenericClarification(language: ReplyLanguage): string {
  return COPY.clarifyGeneric[language];
}

/** Localized questions for deterministic item guards (#19). */
export function buildItemGuardQuestions(
  issues: readonly ItemGuardIssue[],
  language: ReplyLanguage,
): string[] {
  const questions: string[] = [];

  for (const issue of issues) {
    if (issue.kind === "ambiguous_item") {
      questions.push(
        formatTemplate(COPY.ambiguousItem[language], {
          name: issue.name.trim() || "?",
        }),
      );
      continue;
    }

    const quantity = `${formatQuantity(issue.quantity)}${
      issue.unit ? ` ${issue.unit}` : ""
    }`;
    questions.push(
      formatTemplate(COPY.absurdQuantity[language], {
        name: issue.name.trim() || "?",
        quantity,
      }),
    );
  }

  return cleanQuestions(questions).slice(0, MAX_ORDER_QUESTIONS);
}

function formatTemplateAmount(value: number): string {
  return formatQuantity(roundMoney(Math.max(0, value)));
}

export interface OrderItemsAddedReplyInput {
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[];
  orderRef?: string | null;
  language: ReplyLanguage;
}

export function buildOrderItemsAddedReply({
  items,
  orderRef,
  language,
}: OrderItemsAddedReplyInput): string {
  return joinBlocks([
    COPY.orderItemsAddedTitle[language],
    orderRefLine(orderRef, language),
    bullets(items.map(formatOrderItemLine)),
  ]);
}

export function buildOrderTooManyItemsReply(
  maxItems: number,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.orderTooManyItems[language], {
    max: String(maxItems),
  });
}

export function buildTotalAcceptedUdhaarPendingReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([
    COPY.totalAcceptedUdhaarPending[language],
    orderRefLine(orderRef, language),
  ]);
}

export interface UdhaarApprovedCustomerReplyInput {
  total: number;
  balance: number;
  orderRef?: string | null;
  language: ReplyLanguage;
}

export function buildUdhaarApprovedCustomerReply({
  total,
  balance,
  orderRef,
  language,
}: UdhaarApprovedCustomerReplyInput): string {
  return joinBlocks([
    formatTemplate(COPY.udhaarApprovedCustomer[language], {
      total: formatTemplateAmount(total),
      balance: formatTemplateAmount(balance),
    }),
    orderRefLine(orderRef, language),
  ]);
}

export function buildUdhaarRejectedCustomerReply(
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([
    COPY.udhaarRejectedCustomer[language],
    orderRefLine(orderRef, language),
  ]);
}

export function buildOrderDeliveredReply(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.orderDelivered[language], { ref });
}

export function buildPaymentRecordedReply(
  total: number,
  language: ReplyLanguage,
  orderRef?: string | null,
): string {
  return joinBlocks([
    formatTemplate(COPY.paymentRecorded[language], {
      total: formatTemplateAmount(total),
    }),
    orderRefLine(orderRef, language),
  ]);
}

export function buildKhataBalanceReply(
  balance: number,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.khataBalance[language], {
    balance: formatTemplateAmount(balance),
  });
}

export function buildShopUdhaarPendingAsk(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopUdhaarPendingAsk[language], { ref });
}

export function buildShopDeliveredAck(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopDeliveredAck[language], { ref });
}

export interface ShopPaymentAckInput {
  ref: string;
  total: number;
  language: ReplyLanguage;
}

export function buildShopPaymentAck({
  ref,
  total,
  language,
}: ShopPaymentAckInput): string {
  return formatTemplate(COPY.shopPaymentAck[language], {
    ref,
    total: formatTemplateAmount(total),
  });
}

export interface ShopUdhaarApprovedAckInput {
  ref: string;
  total: number;
  balance: number;
  language: ReplyLanguage;
}

export function buildShopUdhaarApprovedAck({
  ref,
  total,
  balance,
  language,
}: ShopUdhaarApprovedAckInput): string {
  return formatTemplate(COPY.shopUdhaarApprovedAck[language], {
    ref,
    total: formatTemplateAmount(total),
    balance: formatTemplateAmount(balance),
  });
}

export function buildShopUdhaarRejectedAck(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopUdhaarRejectedAck[language], { ref });
}

export function buildShopCommandNoMatching(language: ReplyLanguage): string {
  return COPY.shopCommandNoMatching[language];
}

export function buildShopCommandNeedsAccepted(language: ReplyLanguage): string {
  return COPY.shopCommandNeedsAccepted[language];
}

export function buildShopUdhaarApproveBeforeDeliver(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopUdhaarApproveBeforeDeliver[language], { ref });
}

export function buildShopUdhaarNotPending(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopUdhaarNotPending[language], { ref });
}

export function buildShopUdhaarRejectedWaiting(
  ref: string,
  language: ReplyLanguage,
): string {
  return formatTemplate(COPY.shopUdhaarRejectedWaiting[language], { ref });
}

export interface KhataHistoryReplyInput {
  balance: number;
  entries: readonly Pick<
    KhataEntry,
    "type" | "amount" | "orderId" | "createdAt"
  >[];
  hasMore?: boolean;
  language: ReplyLanguage;
}

function formatKhataEntryLine(
  entry: Pick<KhataEntry, "type" | "amount" | "orderId" | "createdAt">,
  language: ReplyLanguage,
): string {
  const date = formatKhataDate(entry.createdAt);
  const typeLabel =
    entry.type === "udhaar"
      ? COPY.khataEntryUdhaar[language]
      : COPY.khataEntryPayment[language];
  const sign = entry.type === "udhaar" ? "+" : "-";
  const amount = `₹${formatTemplateAmount(entry.amount)}`;
  const ref = entry.orderId ? ` · #${orderRef(entry.orderId)}` : "";
  return `${date ? `${date} · ` : ""}${typeLabel} ${sign}${amount}${ref}`;
}

export function buildKhataHistoryReply({
  balance,
  entries,
  hasMore = false,
  language,
}: KhataHistoryReplyInput): string {
  const balanceLine = formatTemplate(COPY.khataBalance[language], {
    balance: formatTemplateAmount(balance),
  });

  if (entries.length === 0) {
    return joinBlocks([balanceLine, COPY.khataHistoryEmpty[language]]);
  }

  return joinBlocks([
    balanceLine,
    COPY.khataHistoryTitle[language],
    bullets(entries.map((entry) => formatKhataEntryLine(entry, language))),
    hasMore ? COPY.khataHistoryMore[language] : "",
  ]);
}

export interface KhataSummaryAccountInput {
  name: string | null;
  phone: string;
  balance: number;
  lastRemindedAt?: string | null;
}

export interface ShopKhataSummaryReplyInput {
  totalOutstanding: number;
  accounts: readonly KhataSummaryAccountInput[];
  totalAccounts?: number;
  language: ReplyLanguage;
}

export function buildShopKhataSummaryReply({
  totalOutstanding,
  accounts,
  totalAccounts,
  language,
}: ShopKhataSummaryReplyInput): string {
  if (accounts.length === 0) return COPY.shopKhataSummaryEmpty[language];

  const totalCount = totalAccounts ?? accounts.length;
  const lines = accounts.map((account) => {
    const label = account.name
      ? `${account.name} (${account.phone})`
      : account.phone;
    const remindedDate = formatKhataDate(account.lastRemindedAt);
    const reminded = remindedDate
      ? ` (${formatTemplate(COPY.shopKhataSummaryReminded[language], {
          date: remindedDate,
        })})`
      : "";
    return `${label} — ₹${formatTemplateAmount(account.balance)}${reminded}`;
  });
  const remaining = Math.max(0, totalCount - accounts.length);

  return joinBlocks([
    formatTemplate(COPY.shopKhataSummaryTitle[language], {
      total: formatTemplateAmount(totalOutstanding),
      count: String(totalCount),
    }),
    bullets(lines),
    remaining > 0
      ? formatTemplate(COPY.shopKhataSummaryMore[language], {
          count: String(remaining),
        })
      : "",
    COPY.shopKhataSummaryHint[language],
  ]);
}

export interface KhataReminderMessageInput {
  name: string | null;
  balance: number;
  shopName: string;
  language: ReplyLanguage;
}

export function buildKhataReminderMessage({
  name,
  balance,
  shopName,
  language,
}: KhataReminderMessageInput): string {
  const template = name
    ? COPY.khataReminderNamed[language]
    : COPY.khataReminderGeneric[language];
  return formatTemplate(template, {
    name: name ?? "",
    shop: shopName,
    balance: formatTemplateAmount(balance),
  });
}

export interface KhataReminderRecipientInput {
  name: string | null;
  phone: string;
  balance: number;
}

export interface KhataReminderResultReplyInput {
  sent: readonly KhataReminderRecipientInput[];
  failed: number;
  remaining?: number;
  language: ReplyLanguage;
}

export function buildKhataReminderResultReply({
  sent,
  failed,
  remaining = 0,
  language,
}: KhataReminderResultReplyInput): string {
  const blocks: string[] = [];
  if (sent.length > 0) {
    blocks.push(
      formatTemplate(COPY.khataReminderSentTitle[language], {
        count: String(sent.length),
      }),
    );
    blocks.push(
      bullets(
        sent.map((recipient) => {
          const label = recipient.name
            ? `${recipient.name} (${recipient.phone})`
            : recipient.phone;
          return `${label} — ₹${formatTemplateAmount(recipient.balance)}`;
        }),
      ),
    );
  }
  if (failed > 0) {
    blocks.push(
      formatTemplate(COPY.khataReminderFailedNote[language], {
        count: String(failed),
      }),
    );
  }
  if (remaining > 0) {
    blocks.push(
      formatTemplate(COPY.khataReminderRemainingNote[language], {
        count: String(remaining),
      }),
    );
  }
  return joinBlocks(blocks) || COPY.khataReminderAllClear[language];
}

export function buildKhataReminderUsageReply(language: ReplyLanguage): string {
  return COPY.khataReminderUsage[language];
}

export function buildKhataReminderNoPendingForPhoneReply(
  language: ReplyLanguage,
): string {
  return COPY.khataReminderNoPendingForPhone[language];
}

export function buildKhataReminderAmbiguousReply(
  language: ReplyLanguage,
): string {
  return COPY.khataReminderAmbiguous[language];
}

export function buildKhataReminderAllClearReply(
  language: ReplyLanguage,
): string {
  return COPY.khataReminderAllClear[language];
}
