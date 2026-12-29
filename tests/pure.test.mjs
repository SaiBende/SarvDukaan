import test from "node:test";
import assert from "node:assert/strict";

import { withTimeout } from "@/lib/async";
import { calculateKhataBalance, formatKhataDate } from "@/lib/orders/khata";
import {
  MAX_INBOUND_MEDIA,
  MAX_INBOUND_TEXT_LENGTH,
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_DELIVERY_TIME_LENGTH,
  MAX_ORDER_ITEM_NAME_LENGTH,
  MAX_ORDER_QUESTION_LENGTH,
  MAX_ORDER_QUESTIONS,
  MAX_TTS_TEXT_LENGTH,
  MAX_WHATSAPP_CHUNKS,
  MAX_WHATSAPP_MESSAGE_LENGTH,
} from "@/lib/orders/limits";
import {
  extractOrderRef,
  findItemIssues,
  isExplicitNewOrderIntent,
  isKhataBalanceQuery,
  isKhataHistoryIntent,
  isKhataIntent,
  isShopkeeperKhataSummaryIntent,
  mergeAddedOrderItems,
  orderRef,
  parseKhataReminderCommand,
  parseShopkeeperCommand,
  sanitizeDeliveryAddress,
  validateDeliveryTime,
} from "@/lib/orders/guards";
import {
  buildItemGuardQuestions,
  buildKhataBalanceReply,
  buildKhataHistoryReply,
  buildKhataReminderAllClearReply,
  buildKhataReminderAmbiguousReply,
  buildKhataReminderMessage,
  buildKhataReminderNoPendingForPhoneReply,
  buildKhataReminderResultReply,
  buildKhataReminderUsageReply,
  buildOrderDeliveredReply,
  buildOrderItemsAddedReply,
  buildOrderTooManyItemsReply,
  buildPaymentRecordedReply,
  buildPhotoExtractionFailedReply,
  buildPricedBillReply,
  buildPricedBillSpeech,
  buildShopkeeperPhotoExtractionFailedReply,
  buildShopkeeperTotalAcceptedMessage,
  buildShopKhataSummaryReply,
  buildShopUdhaarApprovedAck,
  buildShopUdhaarPendingAsk,
  buildShopUdhaarRejectedAck,
  buildShopUdhaarRejectedWaiting,
  buildTotalAcceptedUdhaarPendingReply,
  buildUdhaarApprovedCustomerReply,
  buildUdhaarRejectedCustomerReply,
  detectReplyLanguage,
  questionMatchesReplyLanguage,
  replyLanguageFromStored,
  sanitizeClarifyingQuestions,
  toStoredLanguage,
} from "@/lib/orders/conversation";
import {
  findImageMedia,
  imageMediaFilename,
  isImageContentType,
} from "@/lib/orders/photo";
import { mergeOrderPricing, resolveOrderPricing } from "@/lib/orders/pricing";
import {
  normalizeOrderDraft,
  normalizeOrderPricing,
  normalizePaymentMode,
  OrderTooManyItemsError,
} from "@/lib/orders/schemas";
import { sanitizeSpeechText, voiceProfileFor } from "@/lib/orders/voice-reply";
import {
  maskPhone,
  redactSensitiveText,
  safeSlice,
  sanitizeProfileName,
  sanitizeWebhookPayload,
  truncateText,
} from "@/lib/privacy";
import {
  hasInboundMessageContent,
  isTwilioStatusCallback,
  parseTwilioWhatsAppPayload,
} from "@/lib/twilio/inbound";
import { splitWhatsAppText } from "@/lib/twilio/message";

const LANGUAGES = ["hinglish", "hindi", "marathi", "english"];

test("privacy: webhook audit payload keeps allowlisted metadata only", () => {
  const payload = sanitizeWebhookPayload({
    MessageSid: "SMMESSAGE1",
    SmsMessageSid: "SMS1",
    AccountSid: "AC123",
    MessageType: "text",
    MessageStatus: "received",
    NumMedia: "0",
    NumSegments: "1",
    ChannelTo: "whatsapp:+919876543210",
    Body: "2 kg atta, 12 MG Road, COD",
    ProfileName: "Ravi Kumar",
    From: "whatsapp:+919876543210",
    To: "whatsapp:+14155238886",
    MediaUrl0: "https://api.twilio.com/secret-media",
    extra: "ignored",
  });

  assert.deepEqual(payload, {
    MessageSid: "SMMESSAGE1",
    SmsMessageSid: "SMS1",
    AccountSid: "AC123",
    MessageType: "text",
    MessageStatus: "received",
    NumMedia: "0",
    NumSegments: "1",
  });
  assert.equal("ChannelTo" in payload, false);
  assert.equal("Body" in payload, false);
  assert.equal("ProfileName" in payload, false);
  assert.equal("From" in payload, false);
  assert.equal("MediaUrl0" in payload, false);
  assert.deepEqual(sanitizeWebhookPayload({}), {});
});

test("privacy: phone/email redaction, profile names and safe slicing", () => {
  assert.equal(maskPhone("+919876543210"), "***3210");
  assert.equal(maskPhone("123"), "****");
  const redacted = redactSensitiveText(
    "send failed to +91 98765 43210 from ravi@example.com",
  );
  assert.doesNotMatch(redacted, /98765/);
  assert.doesNotMatch(redacted, /ravi@example\.com/);
  assert.match(redacted, /\[redacted-email\]/);
  assert.match(redacted, /\*\*\*3210/);

  assert.equal(sanitizeProfileName("  Ravi\u0000\n Kumar  "), "Ravi Kumar");
  assert.equal(sanitizeProfileName("   "), null);
  assert.equal(sanitizeProfileName(undefined), null);
  assert.equal(sanitizeProfileName("x".repeat(120)).length, 80);
  const emojiProfile = sanitizeProfileName("x".repeat(79) + "😀");
  assert.equal(emojiProfile.length, 79);
  assert.doesNotMatch(emojiProfile, /[\uD800-\uDBFF]$/);
  const emojiMetadata = sanitizeWebhookPayload({
    MessageSid: "SM" + "x".repeat(197) + "😀",
  });
  assert.equal(emojiMetadata.MessageSid.length, 199);
  assert.doesNotMatch(emojiMetadata.MessageSid, /[\uD800-\uDBFF]$/);

  assert.equal(safeSlice("a😀b", 2), "a");
  assert.equal(safeSlice("a😀b", 3), "a😀");
  assert.equal(truncateText("a😀b", 3), "a…");
  assert.equal(truncateText("short", 10), "short");
  assert.equal(truncateText("abcdef", 4), "abc…");
});

test("inbound parser caps body, profile name and media attachments", () => {
  const params = {
    MessageSid: "SM1",
    From: "whatsapp:+919876543210",
    ProfileName: `  Ravi\u0007 ${"K".repeat(120)} `,
    Body: "a".repeat(MAX_INBOUND_TEXT_LENGTH + 500),
    NumMedia: "8",
  };
  for (let i = 0; i < 8; i += 1) {
    params[`MediaUrl${i}`] = `https://api.twilio.com/media-${i}`;
    params[`MediaContentType${i}`] = "image/jpeg";
  }
  const parsed = parseTwilioWhatsAppPayload(params);
  assert.ok(parsed);
  assert.equal(parsed.body.length, MAX_INBOUND_TEXT_LENGTH);
  assert.equal(parsed.media.length, MAX_INBOUND_MEDIA);
  assert.equal(parsed.profileName.length, 80);
  assert.doesNotMatch(parsed.profileName, /[\u0000-\u001f]/);
  assert.equal(parsed.media.at(-1).url, "https://api.twilio.com/media-4");

  assert.equal(parseTwilioWhatsAppPayload({ From: "whatsapp:+91" }), null);
  assert.equal(parseTwilioWhatsAppPayload({ MessageSid: "SM1" }), null);
  const minimal = parseTwilioWhatsAppPayload({ MessageSid: "SM2", From: "whatsapp:+91" });
  assert.deepEqual(minimal, {
    messageSid: "SM2",
    from: "whatsapp:+91",
    profileName: null,
    body: "",
    media: [],
  });
  assert.equal(hasInboundMessageContent(minimal), false);
  assert.equal(hasInboundMessageContent({ ...minimal, body: "hi" }), true);
  assert.equal(
    hasInboundMessageContent({
      ...minimal,
      media: [{ url: "https://api.twilio.com/media", contentType: "audio/ogg" }],
    }),
    true,
  );

  assert.equal(
    isTwilioStatusCallback({ MessageSid: "SM1", MessageStatus: "delivered" }),
    true,
  );
  assert.equal(
    isTwilioStatusCallback({ MessageSid: "SM1", SmsStatus: "delivered" }),
    true,
  );
  assert.equal(isTwilioStatusCallback({ MessageType: "status" }), true);
  assert.equal(
    isTwilioStatusCallback({
      MessageSid: "SM1",
      From: "whatsapp:+91",
      MessageStatus: "received",
      SmsStatus: "received",
      Body: "hi",
    }),
    false,
  );
});

test("async: withTimeout passes results through and rejects slow work", async () => {
  assert.equal(await withTimeout(Promise.resolve(42), 100, "fast"), 42);
  await assert.rejects(
    withTimeout(new Promise(() => undefined), 10, "slow work"),
    (error) => error.name === "TimeoutError" && /slow work/.test(error.message),
  );
});

test("message splitting: chunks respect limits, boundaries and surrogate pairs", () => {
  assert.deepEqual(splitWhatsAppText("  hello\r\nworld  "), ["hello\nworld"]);
  assert.deepEqual(splitWhatsAppText("   "), [""]);

  const lines = Array.from({ length: 20 }, (_, index) => `Line ${index + 1}: ${"x".repeat(40)}`);
  const body = lines.join("\n");
  assert.ok(body.length > 600 && body.length <= 4 * 600);
  const chunks = splitWhatsAppText(body, 600, 4);
  assert.ok(chunks.length > 1 && chunks.length <= 4);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 600);
  }
  assert.equal(chunks.join("\n").replace(/\s+/g, ""), body.replace(/\s+/g, ""));
  assert.equal(chunks.join("").includes("…"), false);

  const capped = splitWhatsAppText("word ".repeat(3000), 100, 2);
  assert.equal(capped.length, 2);
  assert.ok(capped.every((chunk) => chunk.length <= 100));
  assert.match(capped.at(-1), /…$/);

  const emoji = "😀".repeat(100);
  const emojiChunks = splitWhatsAppText(emoji, 15, 3);
  assert.ok(emojiChunks.length <= 3);
  for (const chunk of emojiChunks) {
    assert.ok(chunk.length <= 16);
    assert.doesNotMatch(chunk, /^[\uDC00-\uDFFF]/);
    assert.doesNotMatch(chunk.replace(/…$/, ""), /[\uD800-\uDBFF]$/);
  }
  assert.equal(MAX_WHATSAPP_CHUNKS, 4);
  assert.equal(MAX_WHATSAPP_MESSAGE_LENGTH, 1500);
});

test("guards: order refs and shopkeeper commands", () => {
  assert.equal(orderRef("12345678-90ab-cdef-1234-567890abcdef"), "ABCDEF");
  assert.equal(orderRef("!!!"), "ORDER");
  assert.equal(extractOrderRef("delivered #ab12cd please"), "AB12CD");
  assert.equal(extractOrderRef("no ref here"), null);

  assert.deepEqual(parseShopkeeperCommand("delivered #AB12CD"), {
    actions: ["deliver"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("Payment received #AB12CD"), {
    actions: ["record_payment"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("paid"), {
    actions: ["record_payment"],
    ref: null,
  });
  assert.deepEqual(parseShopkeeperCommand("approve #AB12CD"), {
    actions: ["approve_udhaar"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("reject #AB12CD"), {
    actions: ["reject_udhaar"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("udhaar nahi #AB12CD"), {
    actions: ["reject_udhaar"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("approve and delivered #AB12CD"), {
    actions: ["approve_udhaar", "deliver"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("उधार मंजूर #AB12CD"), {
    actions: ["approve_udhaar"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("डिलीवर हो गया #AB12CD"), {
    actions: ["deliver"],
    ref: "AB12CD",
  });

  assert.deepEqual(parseShopkeeperCommand("उधार नहीं #AB12CD"), {
    actions: ["reject_udhaar"],
    ref: "AB12CD",
  });
  assert.deepEqual(parseShopkeeperCommand("डिलीवरी हो गई #AB12CD"), {
    actions: ["deliver"],
    ref: "AB12CD",
  });

  // Pricing replies are not commands.
  assert.equal(parseShopkeeperCommand("Sab hai, total 170"), null);
  assert.equal(parseShopkeeperCommand("atta 60, Parle-G 30, total 90"), null);
  assert.equal(parseShopkeeperCommand("delivery 20, total 170"), null);
  assert.equal(parseShopkeeperCommand("delivery 20, total 170 #AB12CD"), null);
  assert.equal(parseShopkeeperCommand("udhaar nahi, total 170"), null);
  assert.equal(parseShopkeeperCommand("udhaar nahi, total 170 #AB12CD"), null);
  assert.equal(parseShopkeeperCommand("उधार नहीं, कुल 170"), null);
  assert.equal(parseShopkeeperCommand("डिलीवरी 20, total 170"), null);
  assert.equal(parseShopkeeperCommand("x".repeat(201) + " delivered"), null);
});

test("guards: khata intent, explicit new-order intent and item issues", () => {
  for (const text of [
    "mera khata kitna hai",
    "khata?",
    "khata batao",
    "mera udhaar batao",
    "udhaar kitna hai",
    "मेरा खाता कितना बाकी है",
    "माझे खाते किती शिल्लक",
  ]) {
    assert.equal(isKhataIntent(text), true, text);
  }
  for (const text of [
    "2 kg atta khata pe",
    "khata mein add kar do",
    "2 kg atta",
    "",
    "x".repeat(121),
  ]) {
    assert.equal(isKhataIntent(text), false, text);
  }
  assert.equal(isKhataBalanceQuery("mera khata kitna hai"), true);
  assert.equal(isKhataBalanceQuery("khata summary"), true);
  assert.equal(isKhataBalanceQuery("khata history"), true);
  assert.equal(isKhataBalanceQuery("khata"), false);
  assert.equal(isKhataBalanceQuery("udhaar"), false);
  assert.equal(isKhataBalanceQuery("2 kg atta khata pe"), false);

  for (const text of ["naya order bhejo", "alag order", "new order please", "ek aur order"]) {
    assert.equal(isExplicitNewOrderIntent(text), true, text);
  }
  for (const text of ["2 kg atta aur dal", "order kar do", "atta bhejo"]) {
    assert.equal(isExplicitNewOrderIntent(text), false, text);
  }

  assert.deepEqual(findItemIssues([{ name: "atta", quantity: 2, unit: "kg" }]), []);
  const ambiguous = findItemIssues([
    { name: "saman", quantity: 2, unit: "kg" },
    { name: "kuch", quantity: null, unit: null },
  ]);
  assert.deepEqual(
    ambiguous.map((issue) => [issue.kind, issue.name]),
    [
      ["ambiguous_item", "saman"],
      ["ambiguous_item", "kuch"],
    ],
  );
  const absurd = findItemIssues([
    { name: "atta", quantity: 200, unit: "kg" },
    { name: "Parle-G", quantity: 600, unit: "packet" },
    { name: "doodh", quantity: 50, unit: "litre" },
  ]);
  assert.equal(absurd.length, 2);
  assert.ok(absurd.every((issue) => issue.kind === "absurd_quantity"));
  assert.equal(absurd[0].quantity, 200);
});

test("guards: adding items merges matching quantities and appends the rest", () => {
  const existing = [
    { id: "i1", name: "atta", quantity: 2, unit: "kg" },
    { id: "i2", name: "doodh", quantity: null, unit: "litre" },
  ];
  const merged = mergeAddedOrderItems(existing, [
    { name: "Atta", quantity: 1, unit: "KG", note: null },
    { name: "doodh", quantity: 1, unit: "litre", note: null },
    { name: "doodh", quantity: 2, unit: "litre", note: null },
    { name: "atta", quantity: 1, unit: "packet", note: null },
    { name: "mirchi", quantity: null, unit: null, note: null },
    { name: "mirchi", quantity: null, unit: null, note: null },
  ]);

  assert.deepEqual(merged.updates, [{ id: "i1", quantity: 3 }]);
  assert.deepEqual(merged.inserts, [
    { name: "doodh", quantity: 3, unit: "litre", note: null },
    { name: "atta", quantity: 1, unit: "packet", note: null },
    { name: "mirchi", quantity: null, unit: null, note: null },
    { name: "mirchi", quantity: null, unit: null, note: null },
  ]);
});

test("conversation: stored language distinguishes Devanagari Hindi from Hinglish", () => {
  assert.equal(toStoredLanguage("hinglish"), "hi-Latn-IN");
  assert.equal(toStoredLanguage("hindi"), "hi-IN");
  assert.equal(toStoredLanguage("marathi"), "mr-IN");
  assert.equal(toStoredLanguage("english"), "en-IN");

  assert.equal(replyLanguageFromStored("hi-Latn-IN"), "hinglish");
  assert.equal(replyLanguageFromStored("hi-latn-in"), "hinglish");
  assert.equal(replyLanguageFromStored("hi-IN"), "hindi");
  assert.equal(replyLanguageFromStored("mr-IN"), "marathi");
  assert.equal(replyLanguageFromStored("en-IN"), "english");
  assert.equal(replyLanguageFromStored("unknown"), "hinglish");

  assert.equal(detectReplyLanguage("2 kg atta bhej do"), "hinglish");
  assert.equal(detectReplyLanguage("2 किलो आटा भेज दीजिए"), "hindi");
  assert.equal(detectReplyLanguage("मला 2 किलो आटा पाहिजे"), "marathi");
  assert.equal(detectReplyLanguage("Please send 2 kg rice"), "english");
  assert.equal(detectReplyLanguage("haan ji"), null);
});

test("conversation: model clarifying questions are localised, capped and validated", () => {
  const hinglish = sanitizeClarifyingQuestions(
    ["Kaunsa atta chahiye?", "आटा कितना चाहिए?", "Kaunsa atta chahiye?"],
    "hinglish",
  );
  assert.equal(hinglish.length, 2);
  assert.equal(hinglish[0], "Kaunsa atta chahiye?");
  assert.doesNotMatch(hinglish[1], /[\u0900-\u097F]/);
  assert.match(hinglish[1], /unclear/i);

  const hindi = sanitizeClarifyingQuestions(
    ["How much atta?", "आटा कितना चाहिए?"],
    "hindi",
  );
  assert.equal(hindi.length, 2);
  assert.match(hindi[0], /[\u0900-\u097F]/);
  assert.equal(hindi[1], "आटा कितना चाहिए?");

  const english = sanitizeClarifyingQuestions(["आटा कितना?"], "english");
  assert.doesNotMatch(english[0], /[\u0900-\u097F]/);
  assert.match(english[0], /unclear/i);

  const capped = sanitizeClarifyingQuestions(
    Array.from({ length: MAX_ORDER_QUESTIONS + 4 }, (_, index) => `Question ${index}?`),
    "english",
  );
  assert.equal(capped.length, MAX_ORDER_QUESTIONS);

  const longQuestion = sanitizeClarifyingQuestions(["a".repeat(500)], "english");
  assert.ok(longQuestion[0].length <= MAX_ORDER_QUESTION_LENGTH);

  const guardQuestions = buildItemGuardQuestions(
    [
      { kind: "ambiguous_item", name: "saman" },
      { kind: "absurd_quantity", name: "atta", quantity: 200, unit: "kg" },
    ],
    "hinglish",
  );
  assert.equal(guardQuestions.length, 2);
  assert.match(guardQuestions[0], /saman/);
  assert.match(guardQuestions[1], /atta/);
  assert.match(guardQuestions[1], /200 kg/);
  assert.match(buildItemGuardQuestions(findItemIssues([{ name: "kuch", quantity: 1, unit: "kg" }]), "hindi")[0], /[\u0900-\u097F]/);
});

test("conversation: new completion, udhaar and add-item replies exist in all languages", () => {
  for (const language of LANGUAGES) {
    const replies = [
      buildTotalAcceptedUdhaarPendingReply(language, "ABC123"),
      buildUdhaarApprovedCustomerReply({ total: 170, balance: 170, orderRef: "ABC123", language }),
      buildUdhaarRejectedCustomerReply(language, "ABC123"),
      buildOrderDeliveredReply("ABC123", language),
      buildPaymentRecordedReply(170, language, "ABC123"),
      buildKhataBalanceReply(170.5, language),
      buildShopUdhaarPendingAsk("ABC123", language),
      buildShopUdhaarApprovedAck({ ref: "ABC123", total: 170, balance: 170, language }),
      buildShopUdhaarRejectedAck("ABC123", language),
      buildShopUdhaarRejectedWaiting("ABC123", language),
      buildOrderItemsAddedReply({
        items: [{ name: "atta", quantity: 2, unit: "kg" }],
        orderRef: "ABC123",
        language,
      }),
      buildOrderTooManyItemsReply(25, language),
      buildShopkeeperTotalAcceptedMessage({
        customerName: "Ravi",
        customerPhone: "+919876543210",
        total: 170,
        deliveryAddress: "12 MG Road, Pune",
        paymentMode: "udhaar",
        orderRef: "ABC123",
        language,
        udhaarPending: true,
      }),
    ];
    for (const reply of replies) {
      assert.ok(typeof reply === "string" && reply.length > 0, `${language}: empty reply`);
      assert.doesNotMatch(reply, /\{[a-zA-Z]+\}/, `${language}: unreplaced placeholder in ${reply}`);
    }
    assert.match(replies[6], /ABC123/);
    assert.match(replies[7], /170/);
  }

  const acceptedWithUdhaar = buildShopkeeperTotalAcceptedMessage({
    customerName: "Ravi",
    customerPhone: "+919876543210",
    total: 170,
    orderRef: "ABC123",
    language: "hinglish",
    udhaarPending: true,
  });
  assert.match(acceptedWithUdhaar, /approve #ABC123/);
  assert.match(acceptedWithUdhaar, /reject #ABC123/);

  const acceptedWithoutUdhaar = buildShopkeeperTotalAcceptedMessage({
    customerName: "Ravi",
    customerPhone: "+919876543210",
    total: 170,
    orderRef: "ABC123",
    language: "hinglish",
  });
  assert.doesNotMatch(acceptedWithoutUdhaar, /approve #ABC123/);
});

test("schemas: draft normalisation truncates oversized model fields", () => {
  const draft = normalizeOrderDraft({
    items: [
      {
        name: "a".repeat(MAX_ORDER_ITEM_NAME_LENGTH + 50),
        quantity: 1,
        unit: "kg",
        note: "n".repeat(500),
      },
    ],
    unclear: Array.from({ length: 12 }, (_, index) => `Question ${index} ${"x".repeat(400)}`),
    deliveryAddress: "A".repeat(MAX_ORDER_ADDRESS_LENGTH + 50),
    paymentMode: "COD",
    deliveryTime: "b".repeat(500),
  });

  assert.equal(draft.items.length, 1);
  assert.ok(draft.items[0].name.length <= MAX_ORDER_ITEM_NAME_LENGTH);
  assert.ok(draft.items[0].note.length <= 200);
  assert.ok(draft.deliveryAddress.length <= MAX_ORDER_ADDRESS_LENGTH);
  assert.ok(draft.deliveryTime.length <= 160);
  assert.equal(draft.unclear.length, MAX_ORDER_QUESTIONS);
  assert.ok(draft.unclear.every((question) => question.length <= MAX_ORDER_QUESTION_LENGTH));
  assert.equal(draft.paymentMode, "cash");
});

test("khata balance: udhaar minus payments, rounded to paise", () => {
  assert.equal(calculateKhataBalance([]), 0);
  assert.equal(
    calculateKhataBalance([
      { type: "udhaar", amount: 170.5 },
      { type: "udhaar", amount: 99.25 },
      { type: "payment", amount: 100 },
    ]),
    169.75,
  );
});

test("khata guards: history, shopkeeper summary and reminder commands", () => {
  for (const text of [
    "mera khata history",
    "khata statement dikhao",
    "khata ki entries batao",
    "mera udhaar hisaab",
    "khata details",
    "मेरा खाता विवरण",
    "माझे खाते तपशील",
  ]) {
    assert.equal(isKhataHistoryIntent(text), true, text);
  }
  for (const text of [
    "mera khata kitna hai",
    "khata",
    "2 kg atta khata pe",
    "",
    "x".repeat(121),
  ]) {
    assert.equal(isKhataHistoryIntent(text), false, text);
  }

  for (const text of [
    "khata",
    "khata summary",
    "khata report please",
    "khata list dikhao",
    "kitna udhaar baaki hai",
    "sabka khata batao",
    "udhaar hisaab",
    "खाता सारांश",
    "कितना उधार बाकी है",
  ]) {
    assert.equal(isShopkeeperKhataSummaryIntent(text), true, text);
  }
  for (const text of [
    "Sab hai, total 170",
    "Sab hai, udhaar nahi, total 170",
    "udhaar wala hai, total 170",
    "khata book 50, total 170",
    "delivery 20, total 170",
    "2 kg atta aur 1 Parle-G",
    "",
    "x".repeat(161),
  ]) {
    assert.equal(isShopkeeperKhataSummaryIntent(text), false, text);
  }

  assert.deepEqual(parseKhataReminderCommand("remind khata all"), {
    all: true,
    phoneSuffix: null,
  });
  assert.deepEqual(parseKhataReminderCommand("khata reminder 9876543210"), {
    all: false,
    phoneSuffix: "9876543210",
  });
  assert.deepEqual(parseKhataReminderCommand("remind khata 3210"), {
    all: false,
    phoneSuffix: "3210",
  });
  assert.deepEqual(parseKhataReminderCommand("remind khata +91 98765 43210"), {
    all: false,
    phoneSuffix: "9876543210",
  });
  assert.deepEqual(parseKhataReminderCommand("remind khata 919876543210"), {
    all: false,
    phoneSuffix: "9876543210",
  });
  // A 10-digit number starting with 91 must not lose its leading "91".
  assert.deepEqual(parseKhataReminderCommand("remind khata 9123456789"), {
    all: false,
    phoneSuffix: "9123456789",
  });
  assert.deepEqual(parseKhataReminderCommand("udhaar yaad dilao sabko"), {
    all: true,
    phoneSuffix: null,
  });
  assert.deepEqual(parseKhataReminderCommand("remind khata"), {
    all: false,
    phoneSuffix: null,
  });
  assert.deepEqual(parseKhataReminderCommand("उधार रिमाइंडर 3210"), {
    all: false,
    phoneSuffix: "3210",
  });
  assert.deepEqual(parseKhataReminderCommand("remind khata 98765 43210"), {
    all: false,
    phoneSuffix: "9876543210",
  });
  // Mixed "all" + number and multiple numbers are ambiguous.
  assert.equal(parseKhataReminderCommand("remind khata all 2026"), null);
  assert.equal(parseKhataReminderCommand("remind khata all 9876543210"), null);
  assert.equal(
    parseKhataReminderCommand("remind khata 9876543210 9123456789"),
    null,
  );
  assert.equal(
    parseKhataReminderCommand("remind khata 9876543210, 9123456789"),
    null,
  );
  assert.equal(
    parseKhataReminderCommand("remind khata 9876543210 and 9123456789"),
    null,
  );

  for (const text of [
    "khata summary",
    "khata yaad hai",
    "Sab hai, total 170",
    "remind me later",
    "",
    "x".repeat(161),
  ]) {
    assert.equal(parseKhataReminderCommand(text), null, text);
  }
});

test("khata builders: history, shop summary and reminders cover all languages", () => {
  assert.equal(formatKhataDate("2026-12-29T20:00:00.000Z"), "30 Dec");
  assert.equal(formatKhataDate("2026-12-30T05:00:00.000Z"), "30 Dec");
  assert.equal(formatKhataDate(null), "");
  assert.equal(formatKhataDate("not-a-date"), "");

  const entries = [
    {
      type: "payment",
      amount: 50,
      orderId: null,
      createdAt: "2026-12-29T10:00:00.000Z",
    },
    {
      type: "udhaar",
      amount: 170,
      orderId: "order-ABCDEF",
      createdAt: "2026-12-28T10:00:00.000Z",
    },
  ];

  for (const language of LANGUAGES) {
    const replies = [
      buildKhataHistoryReply({ balance: 120, entries, language }),
      buildKhataHistoryReply({ balance: 0, entries: [], language }),
      buildKhataHistoryReply({
        balance: 120,
        entries,
        hasMore: true,
        language,
      }),
      buildShopKhataSummaryReply({
        totalOutstanding: 320,
        accounts: [
          {
            name: "Ravi",
            phone: "+919876543210",
            balance: 170,
            lastRemindedAt: "2026-12-28T10:00:00.000Z",
          },
          { name: null, phone: "+919812345678", balance: 150 },
        ],
        totalAccounts: 4,
        language,
      }),
      buildShopKhataSummaryReply({
        totalOutstanding: 0,
        accounts: [],
        language,
      }),
      buildKhataReminderMessage({
        name: "Ravi",
        balance: 170,
        shopName: "Test Kirana",
        language,
      }),
      buildKhataReminderMessage({
        name: null,
        balance: 170,
        shopName: "Test Kirana",
        language,
      }),
      buildKhataReminderResultReply({
        sent: [{ name: "Ravi", phone: "+919876543210", balance: 170 }],
        failed: 1,
        remaining: 2,
        language,
      }),
      buildKhataReminderResultReply({
        sent: [],
        failed: 0,
        remaining: 0,
        language,
      }),
      buildKhataReminderUsageReply(language),
      buildKhataReminderNoPendingForPhoneReply(language),
      buildKhataReminderAmbiguousReply(language),
      buildKhataReminderAllClearReply(language),
    ];
    for (const reply of replies) {
      assert.ok(typeof reply === "string" && reply.length > 0, `${language}: empty reply`);
      assert.doesNotMatch(
        reply,
        /\{[a-zA-Z]+\}/,
        `${language}: unreplaced placeholder in ${reply}`,
      );
    }

    const history = replies[0];
    assert.match(history, /120/);
    assert.match(history, /170/);
    assert.match(history, /50/);
    assert.match(history, /ABCDEF/);
    assert.match(history, /29 Dec/);
    assert.match(replies[2], /\.\.\.|…/);

    const summary = replies[3];
    assert.match(summary, /320/);
    assert.match(summary, /Ravi/);
    assert.match(summary, /\+919876543210/);
    assert.match(summary, /170/);
    assert.match(summary, /28 Dec/);
    assert.match(summary, /\+919812345678/);
    assert.match(summary, /2/);

    assert.match(replies[5], /Ravi/);
    assert.match(replies[5], /Test Kirana/);
    assert.match(replies[5], /170/);
    assert.match(replies[7], /Ravi/);
    assert.match(replies[7], /\+919876543210/);
    assert.match(replies[7], /170/);
  }
});

test("schemas: more than 25 items throws a user-facing order limit error", () => {
  const items = Array.from({ length: 26 }, (_, index) => ({
    name: `item${index + 1}`,
    quantity: 1,
    unit: "kg",
    note: null,
  }));
  assert.throws(
    () => normalizeOrderDraft({ items, unclear: [] }),
    (error) =>
      error instanceof OrderTooManyItemsError &&
      error.name === "OrderTooManyItemsError" &&
      error.itemCount === 26 &&
      error.maxItems === 25,
  );
  const draft = normalizeOrderDraft({ items: items.slice(0, 25), unclear: [] });
  assert.equal(draft.items.length, 25);
});

test("schemas and pricing: substitutions normalise, merge and resolve old → new", () => {
  const normalized = normalizeOrderPricing({
    items: [
      {
        position: 0,
        available: false,
        unitPrice: null,
        note: "  out of stock ",
        substitute: "  Britannia atta  ",
      },
      {
        position: 1,
        available: true,
        unitPrice: 30,
        note: null,
        substitute: "should be cleared",
      },
    ],
    deliveryCharge: null,
    total: null,
    unclear: [],
  });
  assert.equal(normalized.items[0].substitute, "Britannia atta");
  assert.equal(normalized.items[0].note, "out of stock");
  assert.equal(normalized.items[1].substitute, null);

  const previous = normalizeOrderPricing({
    items: [
      {
        position: 0,
        available: false,
        unitPrice: null,
        note: "out of stock",
        substitute: "Britannia atta",
      },
    ],
    deliveryCharge: null,
    total: null,
    unclear: [],
  });
  const kept = mergeOrderPricing(previous, {
    items: [
      { position: 0, available: false, unitPrice: null, note: null, substitute: null },
    ],
    deliveryCharge: 20,
    total: 50,
    unclear: [],
  });
  assert.equal(kept.items[0].substitute, "Britannia atta");
  assert.equal(kept.items[0].note, "out of stock");

  const replaced = mergeOrderPricing(kept, {
    items: [
      { position: 0, available: false, unitPrice: null, note: null, substitute: "Amul atta" },
    ],
    deliveryCharge: null,
    total: null,
    unclear: [],
  });
  assert.equal(replaced.items[0].substitute, "Amul atta");

  const availableAgain = mergeOrderPricing(replaced, {
    items: [
      { position: 0, available: true, unitPrice: 55, note: null, substitute: null },
    ],
    deliveryCharge: null,
    total: null,
    unclear: [],
  });
  assert.equal(availableAgain.items[0].available, true);
  assert.equal(availableAgain.items[0].substitute, null);
  assert.equal(availableAgain.items[0].note, null);

  const orderItems = [
    {
      id: "i1",
      orderId: "o1",
      name: "atta",
      quantity: 2,
      unit: "kg",
      unitPrice: null,
      available: null,
      note: null,
      substitute: null,
    },
    {
      id: "i2",
      orderId: "o1",
      name: "Parle-G",
      quantity: 1,
      unit: "packet",
      unitPrice: null,
      available: null,
      note: null,
      substitute: null,
    },
  ];
  const resolution = resolveOrderPricing(
    {
      items: [
        {
          position: 0,
          available: false,
          unitPrice: null,
          note: null,
          substitute: "Britannia atta",
        },
        { position: 1, available: true, unitPrice: 30, note: null, substitute: null },
      ],
      deliveryCharge: 20,
      total: 50,
      unclear: [],
    },
    orderItems,
  );
  assert.equal(resolution.ok, true);
  if (resolution.ok) {
    assert.equal(resolution.pricing.items[0].available, false);
    assert.equal(resolution.pricing.items[0].substitute, "Britannia atta");
    assert.equal(resolution.pricing.items[0].lineTotal, null);
    assert.equal(resolution.pricing.items[1].substitute, null);
    assert.equal(resolution.pricing.subtotal, 30);
    assert.equal(resolution.pricing.deliveryCharge, 20);
    assert.equal(resolution.pricing.total, 50);
  }
});

test("conversation: substitutions, speech, photo and translation helpers cover all languages", () => {
  const billItems = [
    {
      name: "atta",
      quantity: 2,
      unit: "kg",
      available: false,
      unitPrice: null,
      note: null,
      substitute: "Britannia atta",
    },
    {
      name: "Parle-G",
      quantity: 1,
      unit: "packet",
      available: true,
      unitPrice: 30,
      note: null,
      substitute: null,
    },
  ];

  for (const language of LANGUAGES) {
    const bill = buildPricedBillReply({
      items: billItems,
      deliveryCharge: 20,
      total: 50,
      paymentMode: "cash",
      orderRef: "ABC123",
      language,
    });
    assert.match(bill, /atta → Britannia atta/);
    assert.doesNotMatch(bill, /\{[a-zA-Z]+\}/);
    assert.match(bill, /50/);

    const speech = buildPricedBillSpeech({
      total: 50,
      deliveryCharge: 20,
      itemCount: 2,
      paymentMode: "cash",
      substitutions: [{ oldName: "atta", newName: "Britannia atta" }],
      language,
    });
    assert.match(speech, /Britannia atta/);
    assert.match(speech, /50/);
    assert.doesNotMatch(speech, /\{[a-zA-Z]+\}/);

    const photoFailed = buildPhotoExtractionFailedReply(language);
    const shopPhotoFailed = buildShopkeeperPhotoExtractionFailedReply(language);
    assert.ok(photoFailed.length > 0 && !/\{[a-zA-Z]+\}/.test(photoFailed));
    assert.ok(shopPhotoFailed.length > 0 && !/\{[a-zA-Z]+\}/.test(shopPhotoFailed));
  }

  assert.equal(questionMatchesReplyLanguage("How much atta?", "english"), true);
  assert.equal(questionMatchesReplyLanguage("How much atta?", "hindi"), false);
  assert.equal(questionMatchesReplyLanguage("आटा कितना?", "hindi"), true);
  assert.equal(questionMatchesReplyLanguage("आटा कितना?", "marathi"), false);
  assert.equal(questionMatchesReplyLanguage("आटा किती पाहिजे?", "marathi"), true);
  assert.equal(questionMatchesReplyLanguage("2 kg atta bhej do?", "hinglish"), true);

  assert.equal(isImageContentType("image/jpeg"), true);
  assert.equal(isImageContentType("IMAGE/PNG; charset=binary"), true);
  assert.equal(isImageContentType("image/svg+xml"), false);
  assert.equal(isImageContentType("application/pdf"), false);
  assert.equal(imageMediaFilename("image/png"), "whatsapp-order-photo.png");
  assert.equal(imageMediaFilename("image/webp"), "whatsapp-order-photo.webp");
  assert.equal(imageMediaFilename("application/pdf"), "whatsapp-order-photo.jpg");
  assert.equal(
    findImageMedia([
      { url: "https://cdn/audio", contentType: "audio/ogg" },
      { url: "https://cdn/photo", contentType: "image/jpeg" },
    ])?.url,
    "https://cdn/photo",
  );
  assert.equal(
    findImageMedia([{ url: "https://cdn/audio", contentType: "audio/ogg" }]),
    null,
  );

  const spoken = sanitizeSpeechText("• Total ₹170\n— Paid", "hinglish");
  assert.match(spoken, /rupaye 170/);
  assert.doesNotMatch(spoken, /[•₹\n]/);
  assert.equal(sanitizeSpeechText("Total ₹50", "english"), "Total rupees 50");
  assert.equal(voiceProfileFor("hinglish").languageCode, "hi-IN");
  assert.equal(voiceProfileFor("hindi").speaker, "ritu_hi_customer");
  assert.equal(voiceProfileFor("marathi").languageCode, "mr-IN");
  assert.equal(voiceProfileFor("english").languageCode, "en-IN");
  const emojiSpeech = sanitizeSpeechText(
    "a".repeat(MAX_TTS_TEXT_LENGTH - 1) + "😀b",
    "hinglish",
  );
  assert.ok(emojiSpeech.length <= MAX_TTS_TEXT_LENGTH);
  assert.doesNotMatch(emojiSpeech, /[\uD800-\uDBFF]$/);
});

test("schemas: payment normalisation is negation-aware", () => {
  const cases = [
    ["COD", "cash"],
    ["cash on delivery", "cash"],
    ["pay on delivery", "cash"],
    ["UPI", "upi"],
    ["Google Pay", "upi"],
    ["phone pe", "upi"],
    ["pay now", "upi"],
    ["pay later", "udhaar"],
    ["baad mein", "udhaar"],
    ["khata", "udhaar"],
    ["उधार", "udhaar"],
    ["khata nahi, upi", "upi"],
    ["cash nahi, upi", "upi"],
    ["udhaar nahi, COD", "cash"],
    ["UPI nahi, cash", "cash"],
    ["no cash, upi", "upi"],
    ["not cash, upi", "upi"],
    ["nahi, upi", "upi"],
    ["khata nahi upi", "upi"],
    ["khata nahi", null],
    ["cash nahi", null],
    ["credit card", null],
    ["card", null],
    ["later", null],
    ["after", null],
    ["", null],
    ["something unclear", null],
  ];
  for (const [input, expected] of cases) {
    assert.equal(normalizePaymentMode(input), expected, input);
  }
  const draft = normalizeOrderDraft({
    items: [],
    unclear: [],
    paymentMode: "khata nahi, UPI",
  });
  assert.equal(draft.paymentMode, "upi");
});

test("guards: delivery-time limit matches schema and address slicing is surrogate-safe", () => {
  const prefix = "tomorrow ";
  const atLimit =
    prefix + "x".repeat(MAX_ORDER_DELIVERY_TIME_LENGTH - prefix.length);
  assert.equal(atLimit.length, MAX_ORDER_DELIVERY_TIME_LENGTH);
  assert.deepEqual(validateDeliveryTime(atLimit), {
    value: atLimit,
    invalid: false,
  });
  const overOldLimit = prefix + "x".repeat(81 - prefix.length);
  assert.equal(validateDeliveryTime(overOldLimit).invalid, false);
  const tooLong =
    prefix + "x".repeat(MAX_ORDER_DELIVERY_TIME_LENGTH - prefix.length + 1);
  assert.equal(validateDeliveryTime(tooLong).invalid, true);
  assert.deepEqual(validateDeliveryTime("ASAP"), { value: null, invalid: false });
  assert.equal(validateDeliveryTime("kal shaam 7 baje").invalid, false);

  const emojiAddress = sanitizeDeliveryAddress(
    "a".repeat(MAX_ORDER_ADDRESS_LENGTH - 1) + "😀b",
    null,
  );
  assert.ok(emojiAddress.length <= MAX_ORDER_ADDRESS_LENGTH);
  assert.doesNotMatch(emojiAddress, /[\uD800-\uDBFF]$/);
});

test("pricing: reprice preserves when previousDeliveryCharge is supplied", () => {
  const orderItems = [
    {
      id: "i1",
      orderId: "o1",
      name: "atta",
      quantity: 2,
      unit: "kg",
      unitPrice: 60,
      available: true,
      note: null,
      substitute: null,
    },
    {
      id: "i2",
      orderId: "o1",
      name: "Parle-G",
      quantity: 1,
      unit: "packet",
      unitPrice: 30,
      available: true,
      note: null,
      substitute: null,
    },
  ];
  const pricing = {
    items: [
      { position: 0, available: true, unitPrice: null, note: null, substitute: null },
      { position: 1, available: true, unitPrice: null, note: null, substitute: null },
    ],
    deliveryCharge: null,
    total: 170,
    unclear: [],
  };

  const preserved = resolveOrderPricing(pricing, orderItems, 20);
  assert.equal(preserved.ok, true);
  if (preserved.ok) {
    assert.equal(preserved.pricing.subtotal, 150);
    assert.equal(preserved.pricing.deliveryCharge, 20);
    assert.equal(preserved.pricing.total, 170);
  }

  const derived = resolveOrderPricing(pricing, orderItems);
  assert.equal(derived.ok, true);
  if (derived.ok) assert.equal(derived.pricing.deliveryCharge, 20);

  const mismatch = resolveOrderPricing({ ...pricing, total: 160 }, orderItems, 20);
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) {
    assert.deepEqual(mismatch.issues, [
      { kind: "total_mismatch", computedTotal: 170, statedTotal: 160 },
    ]);
  }
  const derivedChanged = resolveOrderPricing({ ...pricing, total: 160 }, orderItems);
  assert.equal(derivedChanged.ok, true);
  if (derivedChanged.ok) {
    assert.equal(derivedChanged.pricing.deliveryCharge, 10);
  }
  const explicit = resolveOrderPricing(
    { ...pricing, deliveryCharge: 15, total: 165 },
    orderItems,
    20,
  );
  assert.equal(explicit.ok, true);
  if (explicit.ok) assert.equal(explicit.pricing.deliveryCharge, 15);
});

test("twilio media download: streamed byte cap and direct download are not stubbed", async () => {
  const client = await import("../src/lib/twilio/client.ts");
  let cancelled = false;
  const overLimit = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]));
        controller.enqueue(new Uint8Array([4, 5, 6]));
      },
      cancel() {
        cancelled = true;
      },
    }),
  );
  await assert.rejects(
    () => client.readResponseBytesWithLimit(overLimit, 5),
    /exceeds the 5 byte limit/,
  );
  assert.equal(cancelled, true);

  const ok = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]));
        controller.enqueue(new Uint8Array([3]));
        controller.close();
      },
    }),
  );
  assert.deepEqual([...(await client.readResponseBytesWithLimit(ok, 3))], [1, 2, 3]);

  const previousSid = process.env.TWILIO_ACCOUNT_SID;
  const previousToken = process.env.TWILIO_AUTH_TOKEN;
  const originalFetch = globalThis.fetch;
  process.env.TWILIO_ACCOUNT_SID = "ACtest";
  process.env.TWILIO_AUTH_TOKEN = "test-token";
  let request = null;
  globalThis.fetch = async (url, init) => {
    request = { url, init };
    return new Response(new Uint8Array([9, 8, 7]), {
      status: 200,
      headers: { "content-length": "3" },
    });
  };
  try {
    const file = await client.downloadTwilioMedia(
      "https://api.twilio.com/media/ABC",
      "image/jpeg",
      "photo.jpg",
    );
    assert.equal(file.name, "photo.jpg");
    assert.equal(file.type, "image/jpeg");
    assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [9, 8, 7]);
    assert.equal(request.url, "https://api.twilio.com/media/ABC");
    assert.equal(
      request.init.headers.Authorization,
      `Basic ${Buffer.from("ACtest:test-token").toString("base64")}`,
    );
    assert.ok(request.init.signal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousSid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
    else process.env.TWILIO_ACCOUNT_SID = previousSid;
    if (previousToken === undefined) delete process.env.TWILIO_AUTH_TOKEN;
    else process.env.TWILIO_AUTH_TOKEN = previousToken;
  }
});

function createQueueDb(responses) {
  const queue = [...responses];
  const ops = [];
  function nextResponse() {
    return queue.shift() ?? { data: null, error: null };
  }
  function makeQuery(table) {
    const op = { table, action: null, payload: null, filters: [], terminals: [] };
    const builder = {
      select() {
        op.action ??= "select";
        return builder;
      },
      insert(payload) {
        op.action = "insert";
        op.payload = structuredClone(payload);
        return builder;
      },
      update(payload) {
        op.action = "update";
        op.payload = structuredClone(payload);
        return builder;
      },
      delete() {
        op.action = "delete";
        return builder;
      },
      eq(column, value) {
        op.filters.push([column, value]);
        return builder;
      },
      in(column, values) {
        op.filters.push([column, [...values]]);
        return builder;
      },
      neq(column, value) {
        op.filters.push([column, value]);
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      range() {
        return builder;
      },
      overrideTypes() {
        return builder;
      },
      maybeSingle() {
        op.terminals.push("maybeSingle");
        ops.push(structuredClone(op));
        return Promise.resolve(nextResponse());
      },
      single() {
        op.terminals.push("single");
        ops.push(structuredClone(op));
        return Promise.resolve(nextResponse());
      },
      then(onFulfilled, onRejected) {
        op.terminals.push("await");
        ops.push(structuredClone(op));
        return Promise.resolve(nextResponse()).then(onFulfilled, onRejected);
      },
    };
    return builder;
  }
  return { db: { from: (table) => makeQuery(table) }, ops };
}

test("db: unique-race fallbacks apply pending customer/shop updates", async () => {
  const { ensureCustomer } = await import("../src/lib/db/customers.ts");
  const { ensureShop } = await import("../src/lib/db/shops.ts");

  const racedCustomer = {
    id: "cust-1",
    shop_id: "shop-1",
    phone: "+919876543210",
    name: null,
    language: "hi-Latn-IN",
    created_at: "t",
    updated_at: "t",
  };
  const customerDb = createQueueDb([
    { data: null, error: null },
    {
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    },
    { data: racedCustomer, error: null },
    {
      data: { ...racedCustomer, name: "Ravi", language: "hi-IN" },
      error: null,
    },
  ]);
  const customer = await ensureCustomer(customerDb.db, {
    shopId: "shop-1",
    phone: "+919876543210",
    name: "Ravi",
    language: "hi-IN",
  });
  assert.equal(customer.name, "Ravi");
  assert.equal(customer.language, "hi-IN");
  const customerUpdate = customerDb.ops.find(
    (op) => op.table === "customers" && op.action === "update",
  );
  assert.deepEqual(customerUpdate.payload, { name: "Ravi", language: "hi-IN" });
  assert.deepEqual(customerUpdate.filters, [["id", "cust-1"]]);

  const racedShop = {
    id: "shop-1",
    name: "SarvDukaan Kirana",
    phone: "+919900000001",
    language: "hi-Latn-IN",
    delivery_charge: 0,
    created_at: "t",
    updated_at: "t",
  };
  const shopDb = createQueueDb([
    { data: null, error: null },
    {
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    },
    { data: racedShop, error: null },
    { data: { ...racedShop, language: "mr-IN" }, error: null },
  ]);
  const shop = await ensureShop(shopDb.db, {
    phone: "+919900000001",
    name: "SarvDukaan Kirana",
    language: "mr-IN",
  });
  assert.equal(shop.language, "mr-IN");
  const shopUpdate = shopDb.ops.find(
    (op) => op.table === "shops" && op.action === "update",
  );
  assert.deepEqual(shopUpdate.payload, { language: "mr-IN" });
  assert.deepEqual(shopUpdate.filters, [["id", "shop-1"]]);
});

test("db: recordOrderPayment orders writes, compensates khata failure and repairs paid rows", async () => {
  const { recordOrderPayment } = await import("../src/lib/db/orders.ts");

  const orderRow = {
    id: "order-1",
    shop_id: "shop-1",
    customer_id: "cust-1",
    status: "accepted",
    delivery_charge: 20,
    total: 170,
    payment_mode: "udhaar",
    delivery_address: "12 MG Road, Pune",
    delivery_time: null,
    pending_questions: [],
    pricing_draft: null,
    delivered_at: null,
    payment_status: "udhaar",
    payment_recorded_at: "2026-12-28T06:00:00.000Z",
    udhaar_status: "approved",
    created_at: "t",
    updated_at: "t",
  };
  const paidRow = {
    ...orderRow,
    payment_status: "paid",
    payment_recorded_at: "2026-12-29T06:00:00.000Z",
  };

  const successDb = createQueueDb([
    { data: orderRow, error: null },
    { data: paidRow, error: null },
    { error: null },
    { data: [], error: null },
  ]);
  const paid = await recordOrderPayment(successDb.db, "order-1");
  assert.equal(paid.paymentStatus, "paid");
  const actions = successDb.ops.map((op) => `${op.table}:${op.action}`);
  assert.ok(actions.indexOf("orders:update") < actions.indexOf("khata_entries:insert"));
  assert.equal(
    successDb.ops.find((op) => op.table === "khata_entries").payload.type,
    "payment",
  );

  const failureDb = createQueueDb([
    { data: orderRow, error: null },
    { data: paidRow, error: null },
    { error: { code: "500", message: "khata write failed" } },
    { error: null },
  ]);
  await assert.rejects(
    () => recordOrderPayment(failureDb.db, "order-1"),
    /khata write failed/,
  );
  const revert = failureDb.ops.find(
    (op) =>
      op.table === "orders" &&
      op.action === "update" &&
      op.payload.payment_status === "udhaar",
  );
  assert.ok(revert);
  assert.equal(revert.payload.payment_recorded_at, orderRow.payment_recorded_at);

  const repairDb = createQueueDb([
    { data: paidRow, error: null },
    { error: null },
    { data: [], error: null },
  ]);
  const repaired = await recordOrderPayment(repairDb.db, "order-1");
  assert.equal(repaired.paymentStatus, "paid");
  assert.equal(
    repairDb.ops.filter((op) => op.table === "orders" && op.action === "update")
      .length,
    0,
  );
  assert.equal(repairDb.ops.filter((op) => op.table === "khata_entries").length, 1);
});

test("db: addItemsToConfirmedOrder returns the touched fresh order row", async () => {
  const { addItemsToConfirmedOrder } = await import("../src/lib/db/orders.ts");
  const currentOrder = {
    id: "order-1",
    shop_id: "shop-1",
    customer_id: "cust-1",
    status: "confirmed",
    delivery_charge: 0,
    total: null,
    payment_mode: "cash",
    delivery_address: "12 MG Road, Pune",
    delivery_time: null,
    pending_questions: [],
    pricing_draft: null,
    delivered_at: null,
    payment_status: "pending",
    payment_recorded_at: null,
    udhaar_status: null,
    created_at: "t",
    updated_at: "old",
  };
  const existingItem = {
    id: "item-1",
    order_id: "order-1",
    name: "atta",
    quantity: 2,
    unit: "kg",
    unit_price: null,
    available: null,
    note: null,
    substitute: null,
    position: 0,
    created_at: "t",
  };
  const insertedItem = {
    ...existingItem,
    id: "item-2",
    name: "doodh",
    quantity: 1,
    unit: "litre",
    position: 1,
  };
  const db = createQueueDb([
    { data: currentOrder, error: null },
    { data: [existingItem], error: null },
    { data: [insertedItem], error: null },
    { data: { ...currentOrder, updated_at: "new" }, error: null },
    { data: [existingItem, insertedItem], error: null },
  ]);
  const updated = await addItemsToConfirmedOrder(db.db, {
    orderId: "order-1",
    items: [{ name: "doodh", quantity: 1, unit: "litre", note: null }],
  });
  assert.equal(updated.updatedAt, "new");
  assert.deepEqual(
    updated.items.map((item) => [item.name, item.quantity]),
    [
      ["atta", 2],
      ["doodh", 1],
    ],
  );
});
