import type { PricingIssue } from "@/lib/orders/pricing";
import { roundMoney, type OrderItemDraft } from "@/lib/orders/schemas";
import type { OrderItem } from "@/lib/orders/types";

export type ReplyLanguage = "hinglish" | "hindi" | "marathi" | "english";
export type StoredLanguage = "hi-IN" | "mr-IN" | "en-IN";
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
  return "hinglish";
}

export function toStoredLanguage(language: ReplyLanguage): StoredLanguage {
  switch (language) {
    case "marathi":
      return "mr-IN";
    case "english":
      return "en-IN";
    case "hindi":
    case "hinglish":
      return "hi-IN";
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
      "Abhi text aur voice note orders chal rahe hain. Photo support jald aa raha hai — list type karke ya voice note mein bhej dijiye.",
    hindi:
      "अभी टेक्स्ट और वॉइस नोट ऑर्डर चल रहे हैं। फोटो सपोर्ट जल्द आ रहा है — लिस्ट टाइप करके या वॉइस नोट में भेज दीजिए।",
    marathi:
      "सध्या टेक्स्ट आणि व्हॉइस नोट ऑर्डर सुरू आहेत. फोटो सपोर्ट लवकरच येत आहे — यादी टाइप करून किंवा व्हॉइस नोटमध्ये पाठवा.",
    english:
      "Text and voice-note orders are supported right now. Photo lists are coming soon — please type your list or send a voice note.",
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
  noPendingPricing: {
    hinglish: "Abhi koi confirmed order pricing ke liye pending nahi hai.",
    hindi: "अभी कोई कन्फर्म ऑर्डर प्राइसिंग के लिए पेंडिंग नहीं है।",
    marathi: "सध्या कोणतीही कन्फर्म ऑर्डर प्राइसिंगसाठी प्रलंबित नाही.",
    english: "There is no confirmed order waiting for pricing right now.",
  },
  shopMediaUnsupported: {
    hinglish:
      "Abhi pricing text ya voice note se hi le rahe hain. Photo support jald aa raha hai — availability aur total text ya voice note mein bhejiye.",
    hindi:
      "अभी प्राइसिंग टेक्स्ट या वॉइस नोट से ही ली जा रही है। फोटो सपोर्ट जल्द आ रहा है — उपलब्धता और कुल राशि टेक्स्ट या वॉइस नोट में भेजिए।",
    marathi:
      "सध्या प्राइसिंग टेक्स्ट किंवा व्हॉइस नोटमधूनच घेतली जाते. फोटो सपोर्ट लवकरच येत आहे — उपलब्धता आणि एकूण रक्कम टेक्स्ट किंवा व्हॉइस नोटमध्ये पाठवा.",
    english:
      "Pricing replies are accepted as text or voice notes right now. Photo support is coming soon — please send availability and the total as text or a voice note.",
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

export function buildMediaUnsupportedReply(language: ReplyLanguage): string {
  return COPY.mediaUnsupported[language];
}

export function buildVoiceEmptyReply(language: ReplyLanguage): string {
  return COPY.voiceEmpty[language];
}

export function buildVoiceTranscriptionFailedReply(language: ReplyLanguage): string {
  return COPY.voiceFailed[language];
}

export function buildCancelledReply(language: ReplyLanguage): string {
  return COPY.cancelled[language];
}

export function buildConfirmedReply(language: ReplyLanguage): string {
  return COPY.confirmed[language];
}

export function buildOrderInProgressReply(language: ReplyLanguage): string {
  return COPY.orderInProgress[language];
}

export function buildErrorMessage(language: ReplyLanguage): string {
  return COPY.error[language];
}

export function buildTotalAcceptedReply(language: ReplyLanguage): string {
  return COPY.totalAccepted[language];
}

export function buildTotalRejectedReply(language: ReplyLanguage): string {
  return COPY.totalRejected[language];
}

export function formatMoney(value: number): string {
  return `₹${formatQuantity(roundMoney(Math.max(0, value)))}`;
}

type PricedBillItem = Pick<
  OrderItem,
  "name" | "quantity" | "unit" | "available" | "unitPrice" | "note"
>;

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
}

/** Final bill sent to the customer after the shopkeeper prices the order. */
export function buildPricedBillReply({
  items,
  deliveryCharge,
  total,
  language,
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

  return joinBlocks([
    COPY.billIntro[language],
    bullets(items.map((item) => formatBillItemLine(item, language))),
    summary.join("\n"),
    COPY.billConfirmPrompt[language],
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

  questions.push(...unclear);
  return cleanQuestions(questions);
}

export function buildPricingQuestionsReply(
  questions: readonly string[],
  language: ReplyLanguage,
): string {
  const cleaned = cleanQuestions([...questions]);
  if (cleaned.length === 0) return COPY.shopNewOrderAsk[language];

  return joinBlocks([
    COPY.shopPricingQuestionsIntro[language],
    bullets(cleaned),
    COPY.shopPricingQuestionsFooter[language],
  ]);
}

export function buildShopkeeperPricingPrompt(
  items: Pick<OrderItemDraft, "name" | "quantity" | "unit">[],
  language: ReplyLanguage,
): string {
  return joinBlocks([
    COPY.shopPricingPromptIntro[language],
    bullets(items.map(formatOrderItemLine)),
    COPY.shopNewOrderAsk[language],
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
  language?: ReplyLanguage;
}

export function buildShopkeeperNewOrderMessage({
  customerName,
  customerPhone,
  items,
  language = "hinglish",
}: ShopkeeperOrderInput): string {
  return joinBlocks([
    COPY.shopNewOrderTitle[language],
    bullets(items.map(formatOrderItemLine)),
    customerLabel(customerName, customerPhone, language),
    COPY.shopNewOrderAsk[language],
  ]);
}

export interface ShopkeeperPricingAckInput {
  customerName: string | null;
  customerPhone: string;
  deliveryCharge: number;
  total: number;
  language: ReplyLanguage;
}

export function buildShopkeeperPricingAck({
  customerName,
  customerPhone,
  deliveryCharge,
  total,
  language,
}: ShopkeeperPricingAckInput): string {
  const totalLine =
    `${COPY.billTotalLabel[language]}: ${formatMoney(total)}` +
    (deliveryCharge > 0
      ? ` (${COPY.billDeliveryLabel[language]}: ${formatMoney(deliveryCharge)})`
      : "");

  return joinBlocks([
    COPY.shopBillSentTitle[language],
    customerLabel(customerName, customerPhone, language),
    totalLine,
    COPY.shopWaitingForCustomer[language],
  ]);
}

export interface ShopkeeperTotalAcceptedInput {
  customerName: string | null;
  customerPhone: string;
  total: number;
  language: ReplyLanguage;
}

export function buildShopkeeperTotalAcceptedMessage({
  customerName,
  customerPhone,
  total,
  language,
}: ShopkeeperTotalAcceptedInput): string {
  return joinBlocks([
    formatTemplate(COPY.shopTotalAccepted[language], {
      total: formatMoney(total),
    }),
    customerLabel(customerName, customerPhone, language),
    COPY.shopAcceptedNext[language],
  ]);
}

export interface ShopkeeperTotalRejectedInput {
  customerName: string | null;
  customerPhone: string;
  total: number;
  customerMessage?: string;
  language: ReplyLanguage;
}

export function buildShopkeeperTotalRejectedMessage({
  customerName,
  customerPhone,
  total,
  customerMessage,
  language,
}: ShopkeeperTotalRejectedInput): string {
  const blocks = [
    formatTemplate(COPY.shopTotalRejected[language], {
      total: formatMoney(total),
    }),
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
  language: ReplyLanguage;
}

export function buildShopkeeperOrderCancelledMessage({
  customerName,
  customerPhone,
  language,
}: ShopkeeperOrderCancelledInput): string {
  return joinBlocks([
    COPY.shopOrderCancelled[language],
    customerLabel(customerName, customerPhone, language),
  ]);
}
