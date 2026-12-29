import "server-only";

import {
  acceptPricedOrder,
  addItemsToConfirmedOrder,
  approveOrderUdhaar,
  cancelActiveOrder,
  cancelDraftOrder,
  cancelPricedOrder,
  confirmDraftOrder,
  countRecentWebhookEvents,
  createDraftOrder,
  deleteKhataEntriesForOrder,
  ensureCustomer,
  ensureShop,
  expireStaleOrdersForCustomer,
  expireStaleOrdersForShop,
  findActiveOrder,
  findConfirmedOrdersForShop,
  findCustomerById,
  findLastReorderableOrder,
  findLatestOrderForCustomer,
  findOrdersForShopCommands,
  getKhataBalance,
  getShopKhataSummary,
  listRecentKhataEntries,
  markCustomerKhataReminded,
  markOrderDelivered,
  priceOrder,
  recordOrderPayment,
  rejectOrderUdhaar,
  reopenPricedOrder,
  replaceDraftOrderItems,
  savePricingDraft,
  updateCustomerCheckoutDefaults,
  updateOrderCheckoutDetails,
  withConversationLock,
  type DbClient,
  type ShopKhataAccount,
} from "@/lib/db";
import type { CustomerRow, ShopRow } from "@/lib/db/types";
import { serverEnv } from "@/lib/env";
import {
  buildAddressSavedReply,
  buildCancelledReply,
  buildCardUnsupportedQuestion,
  buildConfirmedOrderReply,
  buildDeliveryTimeUnclearQuestion,
  buildErrorMessage,
  buildItemGuardQuestions,
  buildItemsReply,
  buildKhataBalanceReply,
  buildKhataHistoryReply,
  buildKhataReminderAllClearReply,
  buildKhataReminderAmbiguousReply,
  buildKhataReminderMessage,
  buildKhataReminderNoPendingForPhoneReply,
  buildKhataReminderResultReply,
  buildKhataReminderUsageReply,
  buildMediaUnsupportedReply,
  buildNoPendingPricingReply,
  buildNoPreviousOrderReply,
  buildOrderAcceptedReply,
  buildOrderDeliveredReply,
  buildOrderDetailsUpdatedReply,
  buildOrderInProgressReply,
  buildOrderItemsAddedReply,
  buildOrderReviewReply,
  buildOrderStatusReply,
  buildOrderTooManyItemsReply,
  buildPaymentRecordedReply,
  buildPaymentSavedReply,
  buildPhotoExtractionFailedReply,
  buildPricedBillReply,
  buildPricedBillSpeech,
  buildPricingIssuesQuestions,
  buildPricingQuestionsReply,
  buildShopCommandNeedsAccepted,
  buildShopCommandNoMatching,
  buildShopDeliveredAck,
  buildShopKhataSummaryReply,
  buildShopkeeperMediaUnsupportedReply,
  buildShopkeeperPhotoExtractionFailedReply,
  buildShopkeeperNewOrderMessage,
  buildShopkeeperOrderCancelledMessage,
  buildShopkeeperOrderRefNotFoundReply,
  buildShopkeeperOrderUpdatedMessage,
  buildShopkeeperPricingAck,
  buildShopkeeperPricingPrompt,
  buildShopkeeperTotalAcceptedMessage,
  buildShopkeeperTotalRejectedMessage,
  buildShopPaymentAck,
  buildShopUdhaarApprovedAck,
  buildShopUdhaarApproveBeforeDeliver,
  buildShopUdhaarNotPending,
  buildShopUdhaarPendingAsk,
  buildShopUdhaarRejectedAck,
  buildShopUdhaarRejectedWaiting,
  buildTotalAcceptedReply,
  buildTotalAcceptedUdhaarPendingReply,
  buildTotalRejectedReply,
  buildUdhaarApprovedCustomerReply,
  buildUdhaarRejectedCustomerReply,
  buildVoiceEmptyReply,
  buildVoiceTranscriptionFailedReply,
  classifyCustomerIntent,
  classifyPricingReply,
  deriveMissingDetailQuestions,
  detectReplyLanguage,
  detectSpokenReplyLanguage,
  isAcknowledgementOrThanks,
  isCheckoutClarificationQuestion,
  isOrderStatusIntent,
  isPureGreeting,
  replyLanguageFromStored,
  toStoredLanguage,
  type MissingCheckoutField,
  type ReplyLanguage,
} from "@/lib/orders/conversation";
import {
  extractOrderRef,
  findItemIssues,
  isCheckoutChangeIntent,
  isExplicitNewOrderIntent,
  isKhataBalanceQuery,
  isKhataHistoryIntent,
  isKhataIntent,
  isReorderIntent,
  isShopkeeperKhataSummaryIntent,
  mentionsCardPayment,
  mergeAddedOrderItems,
  orderRef as makeOrderRef,
  parseKhataReminderCommand,
  parseShopkeeperCommand,
  paymentModeFromText,
  sanitizeDeliveryAddress,
  validateDeliveryTime,
  type KhataReminderCommand,
  type ShopkeeperAction,
  type ShopkeeperCommand,
} from "@/lib/orders/guards";
import {
  MAX_INBOUND_TEXT_LENGTH,
  MAX_KHATA_HISTORY_ENTRIES,
  MAX_KHATA_REMINDERS_PER_BATCH,
  MAX_ORDER_ITEMS,
  MAX_ORDER_QUESTIONS,
  MAX_SHOP_KHATA_ACCOUNTS,
} from "@/lib/orders/limits";
import {
  hasPricingData,
  mergeOrderPricing,
  resolveOrderPricing,
} from "@/lib/orders/pricing";
import { localizeClarifyingQuestions } from "@/lib/orders/localize";
import {
  findImageMedia,
  imageMediaFilename,
  visionLanguageForReplyLanguage,
} from "@/lib/orders/photo";
import {
  OrderTooManyItemsError,
  type OrderDraft,
  type OrderItemDraft,
} from "@/lib/orders/schemas";
import type { Order, PaymentMode } from "@/lib/orders/types";
import {
  findVoiceMedia,
  normalizeVoiceTranscript,
  voiceMediaFilename,
} from "@/lib/orders/voice";
import { createVoiceReplyUrl } from "@/lib/orders/voice-reply";
import { normalizeWhatsAppPhone } from "@/lib/phone";
import {
  redactSensitiveText,
  safeSlice,
  sanitizeProfileName,
} from "@/lib/privacy";
import {
  extractOrderItems,
  extractOrderPricing,
  type ExtractOrderOptions,
} from "@/lib/sarvam/llm";
import { transcribeAudio } from "@/lib/sarvam/stt";
import { extractDocumentText } from "@/lib/sarvam/vision";
import {
  downloadTwilioMedia,
  sendWhatsAppMessage,
} from "@/lib/twilio/client";
import type {
  InboundMedia,
  InboundWhatsAppMessage,
} from "@/lib/twilio/inbound";

interface CustomerContext {
  shop: ShopRow;
  customer: CustomerRow;
  message: InboundWhatsAppMessage;
  language: ReplyLanguage;
  text: string;
}

interface ShopkeeperContext {
  shop: ShopRow;
  message: InboundWhatsAppMessage;
  language: ReplyLanguage;
  text: string;
}

type VoiceFallbackKind = "empty" | "failed";

interface VoiceTranscriptionResult {
  transcript: string;
  languageCode: string | null;
}

interface ReplyOptions {
  /** Reply language used for the optional Bulbul voice note. */
  language?: ReplyLanguage;
  /** Attach a Bulbul OGG/Opus voice note; falls back to text on failure. */
  voice?: boolean;
  /** Concise text to speak instead of the full body. */
  spokenText?: string;
}

async function attachVoiceMedia(
  body: string,
  options: ReplyOptions,
): Promise<string | undefined> {
  if (!options.voice || !options.language) return undefined;
  const url = await createVoiceReplyUrl({
    text: options.spokenText ?? body,
    language: options.language,
  });
  return url ?? undefined;
}

async function replyToCustomer(
  customer: CustomerRow,
  body: string,
  options: ReplyOptions = {},
): Promise<void> {
  const mediaUrl = await attachVoiceMedia(body, options);
  await sendWhatsAppMessage({
    to: customer.phone,
    body,
    ...(mediaUrl ? { mediaUrl } : {}),
  });
}

async function replyToShopkeeper(
  shop: ShopRow,
  body: string,
  options: ReplyOptions = {},
): Promise<void> {
  const mediaUrl = await attachVoiceMedia(body, options);
  await sendWhatsAppMessage({
    to: shop.phone,
    body,
    ...(mediaUrl ? { mediaUrl } : {}),
  });
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return safeSlice(redactSensitiveText(raw), 1000);
}

function shopReplyLanguage(shop: ShopRow): ReplyLanguage {
  return replyLanguageFromStored(shop.language);
}

/**
 * Runs customer order extraction but turns the >25-item user limit into a
 * friendly localised reply instead of letting it reach the generic error path.
 * Returns null when the reply was already sent.
 */
async function extractCustomerOrder(
  customer: CustomerRow,
  language: ReplyLanguage,
  text: string,
  options?: ExtractOrderOptions,
): Promise<OrderDraft | null> {
  try {
    return await extractOrderItems(text, options);
  } catch (error) {
    if (error instanceof OrderTooManyItemsError) {
      console.info("[orders] extraction exceeded the order item limit", {
        itemCount: error.itemCount,
        maxItems: error.maxItems,
      });
      await replyToCustomer(
        customer,
        buildOrderTooManyItemsReply(MAX_ORDER_ITEMS, language),
      );
      return null;
    }
    throw error;
  }
}

function customerDisplayName(
  customer: CustomerRow,
  message: InboundWhatsAppMessage,
): string | null {
  return (
    sanitizeProfileName(customer.name) ??
    sanitizeProfileName(message.profileName) ??
    null
  );
}

function effectiveUdhaarStatus(
  order: Order,
): "pending" | "approved" | "rejected" | null {
  if (order.paymentMode !== "udhaar") return null;
  return order.udhaarStatus ?? "pending";
}

function effectivePaymentStatus(order: Order): "pending" | "paid" | "udhaar" {
  return order.paymentStatus ?? "pending";
}

interface CheckoutDetails {
  deliveryAddress: string | null;
  paymentMode: PaymentMode | null;
  deliveryTime: string | null;
}

function cleanOptional(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function checkoutFromOrder(order: Order): CheckoutDetails {
  return {
    deliveryAddress: cleanOptional(order.deliveryAddress),
    paymentMode: order.paymentMode ?? null,
    deliveryTime: cleanOptional(order.deliveryTime),
  };
}

function savedCustomerCheckout(customer: CustomerRow): CheckoutDetails {
  return {
    deliveryAddress: cleanOptional(customer.address),
    paymentMode: customer.preferred_payment_mode ?? null,
    deliveryTime: null,
  };
}

interface ResolvedCheckout {
  checkout: CheckoutDetails;
  questions: string[];
}

function mergeQuestions(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const list of lists) {
    for (const question of list) {
      const trimmed = question.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      merged.push(trimmed);
    }
  }
  return merged;
}

function checkoutChanged(previous: CheckoutDetails, next: CheckoutDetails): boolean {
  return (
    (previous.deliveryAddress ?? null) !== (next.deliveryAddress ?? null) ||
    (previous.paymentMode ?? null) !== (next.paymentMode ?? null) ||
    (previous.deliveryTime ?? null) !== (next.deliveryTime ?? null)
  );
}

function hasExplicitCheckout(extracted: OrderDraft, messageText: string): boolean {
  return (
    sanitizeDeliveryAddress(extracted.deliveryAddress, null) !== null ||
    mentionsCardPayment(messageText) ||
    extracted.paymentMode !== null ||
    paymentModeFromText(messageText) !== null ||
    cleanOptional(extracted.deliveryTime) !== null
  );
}

/**
 * Combines what the customer just said with the draft/order's existing values
 * and saved defaults. New info wins; saved address/payment lets a repeat
 * customer order again with just an item message. Vague addresses fall back
 * to the saved address, partial flat corrections merge with it, and invalid
 * delivery times produce a localized clarification question.
 */
function resolveCheckout(
  extracted: Pick<OrderDraft, "deliveryAddress" | "paymentMode" | "deliveryTime">,
  previous: CheckoutDetails | null,
  customer: CustomerRow,
  messageText: string,
  language: ReplyLanguage,
): ResolvedCheckout {
  const saved = savedCustomerCheckout(customer);
  const fallbackAddress = previous?.deliveryAddress ?? saved.deliveryAddress;
  const cardPayment = mentionsCardPayment(messageText);

  const deliveryAddress = sanitizeDeliveryAddress(
    extracted.deliveryAddress,
    fallbackAddress,
  );
  const extractedPayment = cardPayment
    ? null
    : (extracted.paymentMode ?? paymentModeFromText(messageText));
  const timeValidation = validateDeliveryTime(extracted.deliveryTime);
  const timeWasProvided = cleanOptional(extracted.deliveryTime) !== null;

  let deliveryTime = previous?.deliveryTime ?? null;
  if (timeWasProvided) {
    deliveryTime = timeValidation.invalid
      ? (previous?.deliveryTime ?? null)
      : timeValidation.value;
  }

  const questions: string[] = [];
  if (cardPayment) questions.push(buildCardUnsupportedQuestion(language));
  if (timeValidation.invalid) {
    questions.push(buildDeliveryTimeUnclearQuestion(language));
  }

  return {
    checkout: {
      deliveryAddress: deliveryAddress ?? fallbackAddress,
      paymentMode: cardPayment
        ? (previous?.paymentMode ?? saved.paymentMode)
        : (extractedPayment ?? previous?.paymentMode ?? saved.paymentMode),
      deliveryTime,
    },
    questions,
  };
}

function missingCheckoutFields(checkout: CheckoutDetails): MissingCheckoutField[] {
  const missing: MissingCheckoutField[] = [];
  if (!checkout.deliveryAddress) missing.push("address");
  if (!checkout.paymentMode) missing.push("payment");
  return missing;
}

async function saveCustomerCheckoutDefaults(
  db: DbClient,
  customer: CustomerRow,
  checkout: Pick<CheckoutDetails, "deliveryAddress" | "paymentMode">,
): Promise<void> {
  const address = cleanOptional(checkout.deliveryAddress);
  const paymentMode = checkout.paymentMode ?? null;
  if (!address && !paymentMode) return;

  try {
    await updateCustomerCheckoutDefaults(db, customer.id, {
      address,
      preferredPaymentMode: paymentMode,
    });
  } catch (error) {
    // Saving defaults is a convenience for repeat orders; never fail the order.
    console.error("[orders] failed to save customer checkout defaults", {
      customerId: customer.id,
      error: errorMessage(error),
    });
  }
}

async function transcribeInboundVoice(
  message: InboundWhatsAppMessage,
  audio: InboundMedia,
): Promise<VoiceTranscriptionResult | null> {
  try {
    const file = await downloadTwilioMedia(
      audio.url,
      audio.contentType,
      voiceMediaFilename(audio.contentType),
    );
    const result = await transcribeAudio({ audio: file, mode: "codemix" });
    const transcript = normalizeVoiceTranscript(result.transcript);

    console.info("[orders] voice note transcribed", {
      messageSid: message.messageSid,
      contentType: audio.contentType,
      languageCode: result.languageCode,
      transcriptLength: transcript.length,
    });

    return { transcript, languageCode: result.languageCode };
  } catch (error) {
    console.error("[orders] voice note transcription failed", {
      messageSid: message.messageSid,
      contentType: audio.contentType,
      error: errorMessage(error),
    });
    return null;
  }
}

async function replyToSenderFallback(
  db: DbClient,
  message: InboundWhatsAppMessage,
  isShopkeeper: boolean,
  bodyFor: (language: ReplyLanguage, isShopkeeper: boolean) => string,
): Promise<void> {
  const senderPhone = normalizeWhatsAppPhone(message.from);

  if (isShopkeeper) {
    const shop = await ensureShop(db, {
      phone: senderPhone,
      name: serverEnv.shopName(),
    });
    const language = shopReplyLanguage(shop);
    await replyToShopkeeper(shop, bodyFor(language, true));
    return;
  }

  const shop = await ensureShop(db, {
    phone: normalizeWhatsAppPhone(serverEnv.shopkeeperPhone()),
    name: serverEnv.shopName(),
  });
  const customer = await ensureCustomer(db, {
    shopId: shop.id,
    phone: senderPhone,
    name: message.profileName,
    language: null,
  });
  const language = replyLanguageFromStored(customer.language);

  await replyToCustomer(customer, bodyFor(language, false));
}

async function replyToVoiceFallback(
  db: DbClient,
  message: InboundWhatsAppMessage,
  isShopkeeper: boolean,
  kind: VoiceFallbackKind,
): Promise<void> {
  await replyToSenderFallback(db, message, isShopkeeper, (language) =>
    kind === "empty"
      ? buildVoiceEmptyReply(language)
      : buildVoiceTranscriptionFailedReply(language),
  );
}

async function replyToPhotoFallback(
  db: DbClient,
  message: InboundWhatsAppMessage,
  isShopkeeper: boolean,
): Promise<void> {
  await replyToSenderFallback(db, message, isShopkeeper, (language, shop) =>
    shop
      ? buildShopkeeperPhotoExtractionFailedReply(language)
      : buildPhotoExtractionFailedReply(language),
  );
}

async function extractInboundPhotoText(
  message: InboundWhatsAppMessage,
  image: InboundMedia,
  languageHint: ReplyLanguage | null,
): Promise<string | null> {
  try {
    const file = await downloadTwilioMedia(
      image.url,
      image.contentType,
      imageMediaFilename(image.contentType),
    );
    const result = await extractDocumentText({
      file,
      language: languageHint
        ? visionLanguageForReplyLanguage(languageHint)
        : undefined,
      outputFormat: "md",
      contentType: "mixed",
    });
    const photoText = result.text
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter((line) => line.length > 0)
      .join("\n")
      .trim();

    console.info("[orders] photo parsed", {
      messageSid: message.messageSid,
      contentType: image.contentType,
      status: result.status,
      textLength: photoText.length,
    });

    return photoText.length > 0
      ? safeSlice(photoText, MAX_INBOUND_TEXT_LENGTH)
      : null;
  } catch (error) {
    console.error("[orders] photo parsing failed", {
      messageSid: message.messageSid,
      contentType: image.contentType,
      error: errorMessage(error),
    });
    return null;
  }
}

/**
 * Entry point for one inbound WhatsApp message.
 *
 * Incoming audio/voice notes are transcribed with Saaras v4 (codemix, auto
 * language) and photo attachments are read with Sarvam Vision; both then
 * follow the same text order or pricing pipelines below. Empty or failed
 * transcriptions/photos get a short retry prompt without touching any order
 * state.
 *
 * Customer flow:
 * - no open draft/priced order -> extract items + checkout details with
 *   Sarvam 105B. When items are clear and address + payment are known (stated
 *   or saved on the customer), the order is confirmed and sent to the
 *   shopkeeper in the same message; otherwise one combined reply asks for
 *   every missing detail or clarification. New orders are allowed while an
 *   older confirmed/accepted order is still in progress.
 * - open draft -> cancel / merge clarifications, edits or checkout details;
 *   confirm automatically once complete
 * - priced order -> customer confirms (accepted), rejects (back to confirmed)
 *   or cancels the order
 *
 * Shopkeeper flow:
 * - text or voice-note reply with availability/prices/total for the latest
 *   confirmed order -> order becomes priced -> itemised bill goes to customer
 * - incomplete pricing -> ask follow-up questions and save the partial reply
 *
 * The Twilio webhook has already persisted the event and acknowledged Twilio
 * before this runs asynchronously.
 */
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_INBOUND_MESSAGES_PER_MINUTE = 15;

export async function processInboundWhatsAppMessage(
  message: InboundWhatsAppMessage,
  db: DbClient,
): Promise<void> {
  const senderPhone = normalizeWhatsAppPhone(message.from);
  let language: ReplyLanguage = detectReplyLanguage(message.body) ?? "hinglish";

  try {
    const sinceIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const recentCount = await countRecentWebhookEvents(db, senderPhone, sinceIso);
    if (recentCount > MAX_INBOUND_MESSAGES_PER_MINUTE) {
      console.warn("[orders] rate limit exceeded; skipping message", {
        messageSid: message.messageSid,
        recentCount,
      });
      return;
    }
  } catch (error) {
    // Cost guard must never block legitimate messages when counting fails.
    console.error("[orders] rate limit check failed; continuing without limit", {
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  try {
    await withConversationLock(db, senderPhone, async () => {
      const shopkeeperPhone = normalizeWhatsAppPhone(serverEnv.shopkeeperPhone());
      const isShopkeeper = senderPhone === shopkeeperPhone;
      const audio = findVoiceMedia(message.media);
      const image = audio ? null : findImageMedia(message.media);
      let text = safeSlice(message.body.trim(), MAX_INBOUND_TEXT_LENGTH);
      let detected = detectReplyLanguage(text);

      if (audio) {
        const transcription = await transcribeInboundVoice(message, audio);
        if (!transcription) {
          await replyToVoiceFallback(db, message, isShopkeeper, "failed");
          return;
        }
        text = safeSlice(transcription.transcript, MAX_INBOUND_TEXT_LENGTH);
        if (!text) {
          console.info("[orders] voice note transcript empty", {
            messageSid: message.messageSid,
          });
          await replyToVoiceFallback(db, message, isShopkeeper, "empty");
          return;
        }
        detected = detectSpokenReplyLanguage(text, transcription.languageCode);
        language = detected ?? language;
      } else if (image) {
        const caption = text;
        const photoText = await extractInboundPhotoText(message, image, detected);
        if (!photoText) {
          await replyToPhotoFallback(db, message, isShopkeeper);
          return;
        }
        const combined = [caption, photoText].filter(Boolean).join("\n").trim();
        if (!combined) {
          await replyToPhotoFallback(db, message, isShopkeeper);
          return;
        }
        text = safeSlice(combined, MAX_INBOUND_TEXT_LENGTH);
        detected = detected ?? detectReplyLanguage(photoText);
        language = detected ?? language;
      }

      const hasUnsupportedMedia = message.media.length > 0 && !audio && !image;

      if (isShopkeeper) {
        const shop = await ensureShop(db, {
          phone: shopkeeperPhone,
          name: serverEnv.shopName(),
          language: detected ? toStoredLanguage(detected) : null,
        });

        language = detected ?? shopReplyLanguage(shop);

        if (hasUnsupportedMedia) {
          await replyToShopkeeper(shop, buildShopkeeperMediaUnsupportedReply(language));
          return;
        }

        await handleShopkeeperMessage(db, { shop, message, language, text });
        return;
      }

      const shop = await ensureShop(db, {
        phone: shopkeeperPhone,
        name: serverEnv.shopName(),
      });

      const customer = await ensureCustomer(db, {
        shopId: shop.id,
        phone: senderPhone,
        name: message.profileName,
        language: detected ? toStoredLanguage(detected) : null,
      });

      language = detected ?? replyLanguageFromStored(customer.language);

      if (hasUnsupportedMedia) {
        await replyToCustomer(customer, buildMediaUnsupportedReply(language));
        return;
      }

      await handleCustomerMessage(db, { shop, customer, message, language, text });
    });
  } catch (error) {
    console.error("[orders] failed to process WhatsApp message", {
      messageSid: message.messageSid,
      error: errorMessage(error),
    });

    try {
      await sendWhatsAppMessage({ to: senderPhone, body: buildErrorMessage(language) });
    } catch (replyError) {
      console.error("[orders] failed to send error reply", {
        messageSid: message.messageSid,
        error: errorMessage(replyError),
      });
    }

    throw error;
  }
}

async function handleShopkeeperMessage(
  db: DbClient,
  ctx: ShopkeeperContext,
): Promise<void> {
  const { shop, language, text } = ctx;
  await expireStaleOrdersForShop(db, shop.id);

  const command = parseShopkeeperCommand(text);
  if (command) {
    await handleShopkeeperCommand(db, ctx, command);
    return;
  }

  const reminderCommand = parseKhataReminderCommand(text);
  if (reminderCommand) {
    await handleKhataReminderCommand(db, ctx, reminderCommand);
    return;
  }

  if (isShopkeeperKhataSummaryIntent(text)) {
    await handleShopKhataSummary(db, ctx);
    return;
  }

  const pendingOrders = await findConfirmedOrdersForShop(db, shop.id);
  if (pendingOrders.length === 0) {
    await replyToShopkeeper(shop, buildNoPendingPricingReply(language));
    return;
  }

  const pendingRefs = pendingOrders.map((order) => makeOrderRef(order.id));
  const firstOrder = pendingOrders[0];

  if (!text || isAcknowledgementOrThanks(text) || isPureGreeting(text)) {
    await replyToShopkeeper(
      shop,
      buildShopkeeperPricingPrompt(firstOrder.items, language, {
        orderRef: pendingRefs[0],
        pendingRefs,
      }),
    );
    return;
  }

  const requestedRef = extractOrderRef(text);
  let order = firstOrder;
  if (requestedRef) {
    const matched = pendingOrders.find(
      (candidate) => makeOrderRef(candidate.id) === requestedRef,
    );
    if (!matched) {
      await replyToShopkeeper(
        shop,
        buildShopkeeperOrderRefNotFoundReply(pendingRefs, language),
      );
      return;
    }
    order = matched;
  }

  await priceConfirmedOrder(db, { ...ctx, order, pendingRefs });
}

function selectShopCommandTarget(
  orders: readonly Order[],
  actions: readonly ShopkeeperAction[],
): Order | null {
  const wantsUdhaar =
    actions.includes("approve_udhaar") || actions.includes("reject_udhaar");
  if (wantsUdhaar) {
    return (
      orders.find((order) => {
        if (order.status !== "accepted" || order.paymentMode !== "udhaar") {
          return false;
        }
        return effectiveUdhaarStatus(order) === "pending";
      }) ?? null
    );
  }

  if (actions.includes("deliver")) {
    const accepted = orders.filter((order) => order.status === "accepted");
    const ready = accepted.find(
      (order) =>
        order.paymentMode !== "udhaar" ||
        effectiveUdhaarStatus(order) === "approved",
    );
    return ready ?? accepted[0] ?? null;
  }

  if (actions.includes("record_payment")) {
    const candidates = orders.filter(
      (order) =>
        (order.status === "accepted" || order.status === "delivered") &&
        effectivePaymentStatus(order) !== "paid",
    );
    const ready = candidates.find(
      (order) =>
        order.paymentMode !== "udhaar" ||
        effectiveUdhaarStatus(order) === "approved",
    );
    return ready ?? candidates[0] ?? null;
  }

  return null;
}

async function handleShopkeeperCommand(
  db: DbClient,
  ctx: ShopkeeperContext,
  command: ShopkeeperCommand,
): Promise<void> {
  const { shop, language } = ctx;
  const orders = await findOrdersForShopCommands(db, shop.id);
  const target = command.ref
    ? (orders.find((order) => makeOrderRef(order.id) === command.ref) ?? null)
    : selectShopCommandTarget(orders, command.actions);

  if (!target) {
    await replyToShopkeeper(shop, buildShopCommandNoMatching(language));
    return;
  }
  if (target.status === "confirmed" || target.status === "priced") {
    await replyToShopkeeper(shop, buildShopCommandNeedsAccepted(language));
    return;
  }
  if (target.status !== "accepted" && target.status !== "delivered") {
    await replyToShopkeeper(shop, buildShopCommandNoMatching(language));
    return;
  }

  const customer = await findCustomerById(db, target.customerId);
  if (!customer) throw new Error("Customer not found for order");
  const customerLanguage = replyLanguageFromStored(customer.language);
  const customerBlocks: string[] = [];
  const shopBlocks: string[] = [];
  const addShopBlock = (block: string) => {
    if (block && !shopBlocks.includes(block)) shopBlocks.push(block);
  };
  let order = target;
  const { actions } = command;

  if (actions.includes("approve_udhaar") || actions.includes("reject_udhaar")) {
    const ref = makeOrderRef(order.id);
    if (order.status !== "accepted" || order.paymentMode !== "udhaar") {
      await replyToShopkeeper(shop, buildShopUdhaarNotPending(ref, language));
      return;
    }
    const udhaarStatus = effectiveUdhaarStatus(order);
    if (actions.includes("reject_udhaar")) {
      if (udhaarStatus !== "pending") {
        await replyToShopkeeper(shop, buildShopUdhaarNotPending(ref, language));
        return;
      }
      order = await rejectOrderUdhaar(db, order.id);
      const rejectedRef = makeOrderRef(order.id);
      customerBlocks.push(
        buildUdhaarRejectedCustomerReply(customerLanguage, rejectedRef),
      );
      addShopBlock(buildShopUdhaarRejectedAck(rejectedRef, language));
      console.info("[orders] udhaar rejected", {
        orderId: order.id,
        ref: rejectedRef,
      });
    } else {
      if (udhaarStatus === "approved") {
        await replyToShopkeeper(shop, buildShopUdhaarNotPending(ref, language));
        return;
      }
      if (udhaarStatus === "rejected") {
        await replyToShopkeeper(
          shop,
          buildShopUdhaarRejectedWaiting(ref, language),
        );
        return;
      }
      order = await approveOrderUdhaar(db, order.id);
      const approvedRef = makeOrderRef(order.id);
      const balance = await getKhataBalance(db, order.customerId);
      const total = order.total ?? 0;
      customerBlocks.push(
        buildUdhaarApprovedCustomerReply({
          total,
          balance,
          orderRef: approvedRef,
          language: customerLanguage,
        }),
      );
      addShopBlock(
        buildShopUdhaarApprovedAck({
          ref: approvedRef,
          total,
          balance,
          language,
        }),
      );
      console.info("[orders] udhaar approved", {
        orderId: order.id,
        ref: approvedRef,
      });
    }
  }

  if (actions.includes("record_payment")) {
    const ref = makeOrderRef(order.id);
    const total = order.total ?? 0;
    if (effectivePaymentStatus(order) === "paid") {
      addShopBlock(buildShopPaymentAck({ ref, total, language }));
    } else if (
      order.paymentMode === "udhaar" &&
      effectiveUdhaarStatus(order) !== "approved"
    ) {
      addShopBlock(
        effectiveUdhaarStatus(order) === "rejected"
          ? buildShopUdhaarRejectedWaiting(ref, language)
          : buildShopUdhaarApproveBeforeDeliver(ref, language),
      );
    } else {
      order = await recordOrderPayment(db, order.id);
      const paidRef = makeOrderRef(order.id);
      customerBlocks.push(
        buildPaymentRecordedReply(total, customerLanguage, paidRef),
      );
      addShopBlock(buildShopPaymentAck({ ref: paidRef, total, language }));
      console.info("[orders] payment recorded", {
        orderId: order.id,
        ref: paidRef,
      });
    }
  }

  if (actions.includes("deliver")) {
    const ref = makeOrderRef(order.id);
    if (order.status === "delivered") {
      addShopBlock(buildShopDeliveredAck(ref, language));
    } else if (order.status !== "accepted") {
      addShopBlock(buildShopCommandNeedsAccepted(language));
    } else if (
      order.paymentMode === "udhaar" &&
      effectiveUdhaarStatus(order) !== "approved"
    ) {
      addShopBlock(
        effectiveUdhaarStatus(order) === "rejected"
          ? buildShopUdhaarRejectedWaiting(ref, language)
          : buildShopUdhaarApproveBeforeDeliver(ref, language),
      );
    } else {
      order = await markOrderDelivered(db, order.id);
      const deliveredRef = makeOrderRef(order.id);
      customerBlocks.push(
        buildOrderDeliveredReply(deliveredRef, customerLanguage),
      );
      addShopBlock(buildShopDeliveredAck(deliveredRef, language));
      console.info("[orders] order marked delivered", {
        orderId: order.id,
        ref: deliveredRef,
      });
    }
  }

  if (customerBlocks.length > 0) {
    try {
      await replyToCustomer(customer, customerBlocks.join("\n\n"));
    } catch (error) {
      console.error("[orders] failed to notify customer about shopkeeper command", {
        orderId: order.id,
        error: errorMessage(error),
      });
    }
  }

  if (shopBlocks.length > 0) {
    await replyToShopkeeper(shop, shopBlocks.join("\n\n"));
  }
}

async function handleShopKhataSummary(
  db: DbClient,
  ctx: ShopkeeperContext,
): Promise<void> {
  const summary = await getShopKhataSummary(db, ctx.shop.id);
  await replyToShopkeeper(
    ctx.shop,
    buildShopKhataSummaryReply({
      totalOutstanding: summary.totalOutstanding,
      accounts: summary.accounts.slice(0, MAX_SHOP_KHATA_ACCOUNTS),
      totalAccounts: summary.accounts.length,
      language: ctx.language,
    }),
  );
}

function phoneMatchesSuffix(phone: string, suffix: string): boolean {
  if (suffix.length < 4) return false;
  return phone.replace(/\D/g, "").endsWith(suffix);
}

/**
 * Picks up to one batch of reminder recipients. Customers never reminded come
 * first so repeating "remind khata all" reaches the rest of the list; once
 * everyone has been reminded at least once, the oldest reminders go first.
 */
function selectKhataReminderTargets(accounts: readonly ShopKhataAccount[]): {
  targets: ShopKhataAccount[];
  remaining: number;
} {
  const unreminded = accounts.filter((account) => !account.lastRemindedAt);
  if (unreminded.length > 0) {
    const targets = unreminded.slice(0, MAX_KHATA_REMINDERS_PER_BATCH);
    return { targets, remaining: unreminded.length - targets.length };
  }

  const sorted = [...accounts].sort((a, b) => {
    const aTime = Date.parse(a.lastRemindedAt ?? "");
    const bTime = Date.parse(b.lastRemindedAt ?? "");
    const aValue = Number.isFinite(aTime) ? aTime : 0;
    const bValue = Number.isFinite(bTime) ? bTime : 0;
    return aValue - bValue;
  });
  const targets = sorted.slice(0, MAX_KHATA_REMINDERS_PER_BATCH);
  return { targets, remaining: accounts.length - targets.length };
}

/**
 * Sends khata reminder messages (with Bulbul voice notes when enabled) to one
 * customer identified by phone suffix or to a bounded batch of customers with
 * outstanding balances. One failed send never stops the rest of the batch.
 */
async function handleKhataReminderCommand(
  db: DbClient,
  ctx: ShopkeeperContext,
  command: KhataReminderCommand,
): Promise<void> {
  const { shop, language } = ctx;
  const summary = await getShopKhataSummary(db, shop.id);
  const accounts = summary.accounts;

  let targets: ShopKhataAccount[] = [];
  let remaining = 0;
  const phoneSuffix = command.phoneSuffix;
  if (phoneSuffix) {
    const matches = accounts.filter((account) =>
      phoneMatchesSuffix(account.phone, phoneSuffix),
    );
    if (matches.length === 0) {
      await replyToShopkeeper(shop, buildKhataReminderNoPendingForPhoneReply(language));
      return;
    }
    if (matches.length > 1) {
      await replyToShopkeeper(shop, buildKhataReminderAmbiguousReply(language));
      return;
    }
    targets = matches;
  } else if (command.all) {
    if (accounts.length === 0) {
      await replyToShopkeeper(shop, buildKhataReminderAllClearReply(language));
      return;
    }
    const batch = selectKhataReminderTargets(accounts);
    targets = batch.targets;
    remaining = batch.remaining;
  } else {
    await replyToShopkeeper(shop, buildKhataReminderUsageReply(language));
    return;
  }

  const sent: Array<{ name: string | null; phone: string; balance: number }> = [];
  let failed = 0;

  for (const account of targets) {
    try {
      const customer = await findCustomerById(db, account.customerId);
      if (!customer) {
        failed += 1;
        continue;
      }
      const customerLanguage = replyLanguageFromStored(customer.language);
      const name = sanitizeProfileName(customer.name);
      const body = buildKhataReminderMessage({
        name,
        balance: account.balance,
        shopName: shop.name,
        language: customerLanguage,
      });
      await replyToCustomer(customer, body, {
        language: customerLanguage,
        voice: true,
      });
      sent.push({ name, phone: customer.phone, balance: account.balance });
      try {
        await markCustomerKhataReminded(db, customer.id);
      } catch (error) {
        console.error("[khata] failed to record reminder timestamp", {
          customerId: customer.id,
          error: errorMessage(error),
        });
      }
    } catch (error) {
      failed += 1;
      console.error("[khata] failed to send khata reminder", {
        customerId: account.customerId,
        error: errorMessage(error),
      });
    }
  }

  // Failed sends still have an outstanding balance and were not marked as
  // reminded, so they remain part of what the next "remind khata all" covers.
  const remainingAfterBatch = command.all ? remaining + failed : 0;
  await replyToShopkeeper(
    shop,
    buildKhataReminderResultReply({
      sent,
      failed,
      remaining: remainingAfterBatch,
      language,
    }),
  );
  console.info("[khata] reminders processed", {
    requested: targets.length,
    sent: sent.length,
    failed,
    remaining: remainingAfterBatch,
  });
}

async function priceConfirmedOrder(
  db: DbClient,
  ctx: ShopkeeperContext & {
    order: Order;
    pendingRefs: readonly string[];
  },
): Promise<void> {
  const { shop, order, text, language, message } = ctx;
  const ref = makeOrderRef(order.id);

  const previousDeliveryCharge =
    order.total !== null ? order.deliveryCharge : null;
  const extracted = await extractOrderPricing(text, {
    items: order.items.map((item, position) => ({
      position,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      available: item.available,
      unitPrice: item.unitPrice,
      substitute: item.substitute,
    })),
    previousTotal: order.total,
    previousDeliveryCharge,
    previousPricingDraft: order.pricingDraft,
  });

  const merged = mergeOrderPricing(order.pricingDraft, extracted);
  const resolution = resolveOrderPricing(
    merged,
    order.items,
    previousDeliveryCharge,
  );

  if (!resolution.ok) {
    const localizedUnclear = await localizeClarifyingQuestions(
      resolution.unclear,
      language,
    );
    const questions = buildPricingIssuesQuestions(
      resolution.issues,
      localizedUnclear,
      language,
    );

    if (hasPricingData(merged)) {
      await savePricingDraft(db, order.id, merged);
    }

    console.info("[orders] pricing reply needs more details", {
      orderId: order.id,
      questionCount: questions.length,
    });
    await replyToShopkeeper(
      shop,
      buildPricingQuestionsReply(questions, language, ref),
    );
    return;
  }

  const customer = await findCustomerById(db, order.customerId);
  if (!customer) throw new Error("Customer not found for order");

  const priced = await priceOrder(db, {
    orderId: order.id,
    items: resolution.pricing.items.map((item) => ({
      id: item.id,
      available: item.available,
      unitPrice: item.unitPrice,
      note: item.note,
      substitute: item.substitute,
    })),
    deliveryCharge: resolution.pricing.deliveryCharge,
    total: resolution.pricing.total,
  });

  console.info("[orders] order priced", {
    orderId: priced.id,
    total: priced.total,
    deliveryCharge: priced.deliveryCharge,
    substitutionCount: resolution.pricing.items.filter((item) => item.substitute)
      .length,
  });

  const customerLanguage = replyLanguageFromStored(customer.language);
  const substitutions = resolution.pricing.items
    .filter((item) => !item.available && item.substitute)
    .map((item) => ({
      oldName: item.name,
      newName: item.substitute ?? "",
    }));
  const bill = buildPricedBillReply({
    items: resolution.pricing.items,
    deliveryCharge: resolution.pricing.deliveryCharge,
    total: resolution.pricing.total,
    paymentMode: order.paymentMode,
    deliveryAddress: order.deliveryAddress,
    deliveryTime: order.deliveryTime,
    orderRef: ref,
    language: customerLanguage,
  });

  try {
    await replyToCustomer(customer, bill, {
      language: customerLanguage,
      voice: true,
      spokenText: buildPricedBillSpeech({
        total: resolution.pricing.total,
        deliveryCharge: resolution.pricing.deliveryCharge,
        itemCount: resolution.pricing.items.length,
        paymentMode: order.paymentMode,
        substitutions,
        language: customerLanguage,
      }),
    });
  } catch (error) {
    // The customer did not receive the bill. Reopen the order so the
    // shopkeeper's next pricing reply can try again.
    console.error("[orders] failed to send bill to customer; reopening order", {
      orderId: priced.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
    try {
      await reopenPricedOrder(db, priced.id);
    } catch (rollbackError) {
      console.error("[orders] failed to reopen order after bill send failure", {
        orderId: priced.id,
        error: errorMessage(rollbackError),
      });
    }
    throw error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperPricingAck({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        deliveryCharge: priced.deliveryCharge,
        total: priced.total ?? resolution.pricing.total,
        orderRef: makeOrderRef(priced.id),
        language,
      }),
    );
  } catch (error) {
    // The customer already has the bill; just log a failed shopkeeper ack.
    console.error("[orders] failed to acknowledge pricing to shopkeeper", {
      orderId: priced.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }
}

function activeOrderStatusReply(order: Order, language: ReplyLanguage): string {
  const ref = makeOrderRef(order.id);
  if (order.status === "accepted" && order.paymentMode === "udhaar") {
    const udhaarStatus = effectiveUdhaarStatus(order);
    if (udhaarStatus === "pending") {
      return buildTotalAcceptedUdhaarPendingReply(language, ref);
    }
    if (udhaarStatus === "rejected") {
      return buildUdhaarRejectedCustomerReply(language, ref);
    }
  }
  return order.status === "accepted"
    ? buildOrderAcceptedReply(language, ref)
    : buildOrderInProgressReply(language, ref);
}

async function handleKhataQuery(
  db: DbClient,
  ctx: CustomerContext,
): Promise<void> {
  const balance = await getKhataBalance(db, ctx.customer.id);
  if (isKhataHistoryIntent(ctx.text)) {
    const entries = await listRecentKhataEntries(
      db,
      ctx.customer.id,
      MAX_KHATA_HISTORY_ENTRIES + 1,
    );
    await replyToCustomer(
      ctx.customer,
      buildKhataHistoryReply({
        balance,
        entries: entries.slice(0, MAX_KHATA_HISTORY_ENTRIES),
        hasMore: entries.length > MAX_KHATA_HISTORY_ENTRIES,
        language: ctx.language,
      }),
    );
    return;
  }
  await replyToCustomer(
    ctx.customer,
    buildKhataBalanceReply(balance, ctx.language),
  );
}

/**
 * Adds newly requested items to a confirmed order that the shopkeeper has not
 * priced yet, instead of starting a separate order. The item list stays capped
 * and deterministic item guards/localised clarifications still apply.
 */
async function addItemsToConfirmedOrderFlow(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
  extracted: OrderDraft,
  messageText: string,
): Promise<void> {
  const { shop, customer, language, message } = ctx;
  const previous = checkoutFromOrder(order);
  const resolved = resolveCheckout(
    extracted,
    previous,
    customer,
    messageText,
    language,
  );

  if (resolved.questions.length > 0) {
    await replyToCustomer(customer, resolved.questions.join("\n"));
    return;
  }

  const issues = findItemIssues(extracted.items);
  if (issues.length > 0) {
    await replyToCustomer(
      customer,
      buildItemsReply({
        items: [],
        questions: buildItemGuardQuestions(issues, language),
        language,
      }),
    );
    return;
  }

  const mergedPreview = mergeAddedOrderItems(
    order.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
    })),
    extracted.items,
  );
  if (order.items.length + mergedPreview.inserts.length > MAX_ORDER_ITEMS) {
    await replyToCustomer(
      customer,
      buildOrderTooManyItemsReply(MAX_ORDER_ITEMS, language),
    );
    return;
  }

  const nextCheckout = resolved.checkout;
  const checkoutDidChange = checkoutChanged(previous, nextCheckout);
  let updated = order;

  if (checkoutDidChange) {
    updated = await updateOrderCheckoutDetails(db, order.id, {
      deliveryAddress: nextCheckout.deliveryAddress,
      paymentMode: nextCheckout.paymentMode,
      deliveryTime: nextCheckout.deliveryTime,
    });
    await saveCustomerCheckoutDefaults(db, customer, nextCheckout);
  }

  updated = await addItemsToConfirmedOrder(db, {
    orderId: order.id,
    items: extracted.items,
  });

  console.info("[orders] items added to confirmed order", {
    orderId: updated.id,
    addedCount: extracted.items.length,
    itemCount: updated.items.length,
  });

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperOrderUpdatedMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        items: updated.items,
        deliveryAddress: updated.deliveryAddress,
        paymentMode: updated.paymentMode,
        deliveryTime: updated.deliveryTime,
        orderRef: makeOrderRef(updated.id),
        language: shopReplyLanguage(shop),
      }),
    );
  } catch (error) {
    console.error("[orders] failed to notify shopkeeper about added items", {
      orderId: updated.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  const blocks: string[] = [];
  if (checkoutDidChange) {
    blocks.push(
      buildOrderDetailsUpdatedReply({
        orderRef: makeOrderRef(updated.id),
        deliveryAddress: updated.deliveryAddress,
        paymentMode: updated.paymentMode,
        deliveryTime: updated.deliveryTime,
        language,
      }),
    );
  }
  blocks.push(
    buildOrderItemsAddedReply({
      items: extracted.items,
      orderRef: makeOrderRef(updated.id),
      language,
    }),
  );
  await replyToCustomer(customer, blocks.join("\n\n"));
}

async function handleCustomerMessage(
  db: DbClient,
  ctx: CustomerContext,
): Promise<void> {
  const { customer, language, text } = ctx;

  await expireStaleOrdersForCustomer(db, customer.id);
  const activeOrder = await findActiveOrder(db, customer.id);
  const rejectedUdhaarOrder =
    activeOrder &&
    activeOrder.status === "accepted" &&
    activeOrder.paymentMode === "udhaar" &&
    effectiveUdhaarStatus(activeOrder) === "rejected"
      ? activeOrder
      : null;

  if (text && isKhataIntent(text)) {
    // While a draft/priced order needs the customer's payment choice, or an
    // accepted order waits for COD/UPI after udhaar rejection, a bare
    // "khata"/"udhaar" reply answers that prompt instead of querying the khata
    // balance. Explicit questions like "mera khata kitna hai" always work.
    const choosingPayment =
      activeOrder?.status === "draft" ||
      activeOrder?.status === "priced" ||
      rejectedUdhaarOrder !== null;
    if (
      !choosingPayment ||
      isKhataBalanceQuery(text) ||
      isKhataHistoryIntent(text)
    ) {
      await handleKhataQuery(db, ctx);
      return;
    }
    if (rejectedUdhaarOrder) {
      await replyToCustomer(
        customer,
        buildUdhaarRejectedCustomerReply(
          language,
          makeOrderRef(rejectedUdhaarOrder.id),
        ),
      );
      return;
    }
  }

  if (activeOrder?.status === "draft") {
    await handleDraftReply(db, ctx, activeOrder, text);
    return;
  }
  if (activeOrder?.status === "priced") {
    await handlePricedReply(db, ctx, activeOrder, text);
    return;
  }

  const activeConfirmed =
    activeOrder?.status === "confirmed" || activeOrder?.status === "accepted"
      ? activeOrder
      : null;

  if (!text) {
    if (activeConfirmed) {
      await replyToCustomer(customer, activeOrderStatusReply(activeConfirmed, language));
      return;
    }
    await replyToCustomer(
      customer,
      buildItemsReply({ items: [], questions: [], language }),
    );
    return;
  }

  if (isReorderIntent(text)) {
    await handleReorder(db, ctx);
    return;
  }

  if (activeConfirmed) {
    // Confirmed/accepted orders can still be cancelled, queried or edited.
    if (classifyCustomerIntent(text) === "cancel") {
      await cancelActiveOrderAndNotify(db, ctx, activeConfirmed);
      return;
    }
    if (isOrderStatusIntent(text)) {
      await replyToCustomer(
        customer,
        buildOrderStatusReply({
          order: activeConfirmed,
          orderRef: makeOrderRef(activeConfirmed.id),
          language,
        }),
      );
      return;
    }
    if (isAcknowledgementOrThanks(text) || isPureGreeting(text)) {
      await replyToCustomer(customer, activeOrderStatusReply(activeConfirmed, language));
      return;
    }

    // While an order is confirmed (not priced yet), new item messages add to
    // that order. An explicit "new order" message or an accepted order still
    // starts a fresh order.
    if (
      activeConfirmed.status === "confirmed" &&
      !isExplicitNewOrderIntent(text)
    ) {
      const extracted = await extractCustomerOrder(
        customer,
        language,
        text,
        {
          previousCheckout: checkoutFromOrder(activeConfirmed),
        },
      );
      if (!extracted) return;
      const hasItems = extracted.items.length > 0;
      const hasCheckoutIntent =
        hasExplicitCheckout(extracted, text) ||
        isCheckoutChangeIntent(text) ||
        mentionsCardPayment(text);

      if (!hasItems) {
        if (hasCheckoutIntent) {
          await applyCheckoutEditToActiveOrder(
            db,
            ctx,
            activeConfirmed,
            extracted,
            text,
          );
          return;
        }
        await replyToCustomer(
          customer,
          activeOrderStatusReply(activeConfirmed, language),
        );
        return;
      }

      await addItemsToConfirmedOrderFlow(
        db,
        ctx,
        activeConfirmed,
        extracted,
        text,
      );
      return;
    }

    if (isCheckoutChangeIntent(text) || mentionsCardPayment(text)) {
      const extracted = await extractCustomerOrder(
        customer,
        language,
        text,
        {
          previousCheckout: checkoutFromOrder(activeConfirmed),
        },
      );
      if (!extracted) return;
      if (extracted.items.length > 0) {
        await startDraftFromExtraction(db, ctx, extracted, text);
        return;
      }
      await applyCheckoutEditToActiveOrder(
        db,
        ctx,
        activeConfirmed,
        extracted,
        text,
      );
      return;
    }

    // Repeat orders are allowed even while an earlier order is awaiting the
    // shopkeeper or out for delivery. A non-order message gets a status reply.
    const extracted = await extractCustomerOrder(customer, language, text);
    if (!extracted) return;
    if (extracted.items.length === 0) {
      await replyToCustomer(customer, activeOrderStatusReply(activeConfirmed, language));
      return;
    }
    await startDraftFromExtraction(db, ctx, extracted, text);
    return;
  }

  if (isAcknowledgementOrThanks(text) || isPureGreeting(text)) {
    await replyToCustomer(
      customer,
      buildItemsReply({ items: [], questions: [], language }),
    );
    return;
  }

  // No active order: answer "status" questions from the latest order in any
  // state (for example a delivered order) without calling the model.
  if (isOrderStatusIntent(text)) {
    const latestOrder = await findLatestOrderForCustomer(db, customer.id);
    if (!latestOrder) {
      await replyToCustomer(customer, buildNoPreviousOrderReply(language));
      return;
    }
    await replyToCustomer(
      customer,
      buildOrderStatusReply({
        order: latestOrder,
        orderRef: makeOrderRef(latestOrder.id),
        language,
      }),
    );
    return;
  }

  await createDraftFromText(db, ctx, text);
}

function isDraftItemsConfirmable(draft: Order): boolean {
  if (draft.items.length === 0 || draft.pendingQuestions.length > 0) return false;
  if (findItemIssues(draft.items).length > 0) return false;

  return draft.items.every(
    (item) =>
      item.quantity !== null &&
      item.quantity > 0 &&
      item.unit !== null &&
      item.unit.trim().length > 0,
  );
}

/**
 * Deterministic fallback questions: item guards (#19) plus missing
 * quantity/unit prompts, deduplicated and capped.
 */
function itemFallbackQuestions(
  items: readonly Pick<OrderItemDraft, "name" | "quantity" | "unit">[],
  language: ReplyLanguage,
): string[] {
  return mergeQuestions(
    buildItemGuardQuestions(findItemIssues(items), language),
    deriveMissingDetailQuestions([...items], language),
  ).slice(0, MAX_ORDER_QUESTIONS);
}

/**
 * Uses the model's clarifying questions (validated/localised to the reply
 * language) when it returned any; otherwise fills in localised questions for
 * item guards and items still missing a quantity or unit.
 */
async function resolveQuestions(
  draft: OrderDraft,
  language: ReplyLanguage,
): Promise<string[]> {
  const unclear = await localizeClarifyingQuestions(draft.unclear, language);
  const guardQuestions = buildItemGuardQuestions(
    findItemIssues(draft.items),
    language,
  );
  if (unclear.length > 0) {
    return mergeQuestions(guardQuestions, unclear).slice(0, MAX_ORDER_QUESTIONS);
  }
  return itemFallbackQuestions(draft.items, language);
}

function orderDraftQuestions(draft: Order, language: ReplyLanguage): string[] {
  const guardQuestions = buildItemGuardQuestions(
    findItemIssues(draft.items),
    language,
  );
  if (draft.pendingQuestions.length > 0) {
    return mergeQuestions(draft.pendingQuestions, guardQuestions).slice(
      0,
      MAX_ORDER_QUESTIONS,
    );
  }
  return itemFallbackQuestions(draft.items, language);
}

function itemsAsDrafts(items: Order["items"]): OrderItemDraft[] {
  return items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    note: item.note,
  }));
}

async function replyWithDraftStatus(
  customer: CustomerRow,
  items: Order["items"],
  itemQuestions: readonly string[],
  checkout: CheckoutDetails,
  language: ReplyLanguage,
): Promise<void> {
  await replyToCustomer(
    customer,
    buildOrderReviewReply({
      items,
      itemQuestions: [...itemQuestions],
      missingFields: missingCheckoutFields(checkout),
      language,
    }),
  );
}

async function finishDraftOrReply(
  db: DbClient,
  ctx: CustomerContext,
  draft: Order,
  itemQuestions: readonly string[],
  checkout: CheckoutDetails,
): Promise<void> {
  const missing = missingCheckoutFields(checkout);
  if (itemQuestions.length === 0 && missing.length === 0) {
    await confirmDraftAndNotify(db, ctx, draft, checkout);
    return;
  }

  await replyWithDraftStatus(ctx.customer, draft.items, itemQuestions, checkout, ctx.language);
}

/**
 * Creates a draft from a fresh extraction and confirms it immediately when
 * the items and checkout details are complete; otherwise sends one combined
 * reply asking for everything still missing.
 */
async function startDraftFromExtraction(
  db: DbClient,
  ctx: CustomerContext,
  extracted: OrderDraft,
  messageText: string,
): Promise<void> {
  const { shop, customer, language } = ctx;
  const resolved = resolveCheckout(
    extracted,
    null,
    customer,
    messageText,
    language,
  );
  const questions = mergeQuestions(
    await resolveQuestions(extracted, language),
    resolved.questions,
  );
  const checkout = resolved.checkout;

  const created = await createDraftOrder(db, {
    shopId: shop.id,
    customerId: customer.id,
    items: extracted.items,
    pendingQuestions: questions,
    deliveryAddress: checkout.deliveryAddress,
    paymentMode: checkout.paymentMode,
    deliveryTime: checkout.deliveryTime,
  });

  console.info("[orders] draft order created", {
    orderId: created.id,
    itemCount: created.items.length,
    questionCount: questions.length,
    missingCheckout: missingCheckoutFields(checkout),
  });

  await finishDraftOrReply(db, ctx, created, questions, checkout);
}

async function createDraftFromText(
  db: DbClient,
  ctx: CustomerContext,
  text: string,
): Promise<void> {
  const { customer, language } = ctx;
  const saved = savedCustomerCheckout(customer);
  const hasSaved = saved.deliveryAddress !== null || saved.paymentMode !== null;
  const extracted = await extractCustomerOrder(
    customer,
    language,
    text,
    hasSaved ? { previousCheckout: saved } : undefined,
  );
  if (!extracted) return;

  if (extracted.items.length === 0) {
    if (hasExplicitCheckout(extracted, text)) {
      const resolved = resolveCheckout(extracted, null, customer, text, language);
      await saveCustomerCheckoutDefaults(db, customer, resolved.checkout);
      const blocks: string[] = [];
      const explicitAddress = sanitizeDeliveryAddress(extracted.deliveryAddress, null);
      const explicitPayment = mentionsCardPayment(text)
        ? null
        : (extracted.paymentMode ?? paymentModeFromText(text));
      if (explicitAddress && resolved.checkout.deliveryAddress) {
        blocks.push(
          buildAddressSavedReply(resolved.checkout.deliveryAddress, language),
        );
      } else if (explicitPayment) {
        blocks.push(buildPaymentSavedReply(explicitPayment, language));
      }
      if (resolved.questions.length > 0) {
        blocks.push(resolved.questions.join("\n"));
      }
      const reply =
        blocks.length > 0
          ? blocks.join("\n\n")
          : buildItemsReply({
              items: [],
              questions: await resolveQuestions(extracted, language),
              language,
            });
      await replyToCustomer(customer, reply);
      return;
    }

    const questions = await resolveQuestions(extracted, language);
    await replyToCustomer(
      customer,
      buildItemsReply({ items: [], questions, language }),
    );
    return;
  }

  await startDraftFromExtraction(db, ctx, extracted, text);
}

async function handleDraftReply(
  db: DbClient,
  ctx: CustomerContext,
  draft: Order,
  text: string,
): Promise<void> {
  const { customer, language } = ctx;
  const currentCheckout = checkoutFromOrder(draft);
  const intent = classifyCustomerIntent(text);

  if (intent === "cancel") {
    await cancelDraftOrder(db, draft.id);
    console.info("[orders] draft order cancelled", { orderId: draft.id });
    await replyToCustomer(customer, buildCancelledReply(language));
    return;
  }

  if (intent === "confirm") {
    const questions = orderDraftQuestions(draft, language);
    if (
      questions.length === 0 &&
      isDraftItemsConfirmable(draft) &&
      missingCheckoutFields(currentCheckout).length === 0
    ) {
      await confirmDraftAndNotify(db, ctx, draft, currentCheckout);
      return;
    }

    // A bare "haan"/"ok" cannot fill missing items or checkout details.
    await replyWithDraftStatus(customer, draft.items, questions, currentCheckout, language);
    return;
  }

  if (isOrderStatusIntent(text)) {
    await replyToCustomer(
      customer,
      buildOrderStatusReply({
        order: draft,
        orderRef: makeOrderRef(draft.id),
        language,
      }),
    );
    return;
  }

  if (!text) {
    await replyWithDraftStatus(
      customer,
      draft.items,
      orderDraftQuestions(draft, language),
      currentCheckout,
      language,
    );
    return;
  }

  if (isAcknowledgementOrThanks(text) || isPureGreeting(text)) {
    await replyWithDraftStatus(
      customer,
      draft.items,
      orderDraftQuestions(draft, language),
      currentCheckout,
      language,
    );
    return;
  }

  const extracted = await extractCustomerOrder(customer, language, text, {
    previousItems: draft.items.map(({ name, quantity, unit, note }) => ({
      name,
      quantity,
      unit,
      note,
    })),
    previousQuestions: draft.pendingQuestions,
    previousCheckout: {
      deliveryAddress: currentCheckout.deliveryAddress,
      paymentMode: currentCheckout.paymentMode,
      deliveryTime: currentCheckout.deliveryTime,
    },
  });
  if (!extracted) return;

  const hasNewCheckout = hasExplicitCheckout(extracted, text);
  const resolved = resolveCheckout(
    extracted,
    currentCheckout,
    customer,
    text,
    language,
  );
  const mergedCheckout = resolved.checkout;
  const previousQuestions = orderDraftQuestions(draft, language);

  let items: OrderItemDraft[] = extracted.items;
  let baseQuestions: string[];

  if (items.length === 0) {
    if (!hasNewCheckout) {
      // Nothing usable in the reply: leave the draft untouched and show what
      // is still needed instead of starting over.
      await replyWithDraftStatus(
        customer,
        draft.items,
        previousQuestions,
        currentCheckout,
        language,
      );
      return;
    }

    // The reply only supplied checkout details; keep the existing items and
    // carry over any checkout clarification questions the customer has not
    // answered yet.
    items = itemsAsDrafts(draft.items);
    baseQuestions = previousQuestions.filter(
      (question) => !isCheckoutClarificationQuestion(question),
    );
    const cardQuestion = buildCardUnsupportedQuestion(language);
    const timeQuestion = buildDeliveryTimeUnclearQuestion(language);
    const paymentProvided =
      mentionsCardPayment(text) ||
      extracted.paymentMode !== null ||
      paymentModeFromText(text) !== null;
    if (previousQuestions.includes(cardQuestion) && !paymentProvided) {
      baseQuestions.push(cardQuestion);
    }
    if (
      previousQuestions.includes(timeQuestion) &&
      cleanOptional(extracted.deliveryTime) === null
    ) {
      baseQuestions.push(timeQuestion);
    }
  } else {
    baseQuestions = await resolveQuestions(extracted, language);
  }

  const questions = mergeQuestions(baseQuestions, resolved.questions);

  const updated = await replaceDraftOrderItems(db, {
    orderId: draft.id,
    items,
    pendingQuestions: questions,
    deliveryAddress: mergedCheckout.deliveryAddress,
    paymentMode: mergedCheckout.paymentMode,
    deliveryTime: mergedCheckout.deliveryTime,
  });

  console.info("[orders] draft order updated", {
    orderId: updated.id,
    itemCount: updated.items.length,
    questionCount: questions.length,
    missingCheckout: missingCheckoutFields(mergedCheckout),
  });

  await finishDraftOrReply(db, ctx, updated, questions, mergedCheckout);
}

async function confirmDraftAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  draft: Order,
  checkout?: CheckoutDetails,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const confirmed = await confirmDraftOrder(db, draft.id);
  const effectiveCheckout = checkout ?? checkoutFromOrder(confirmed);
  const deliveryAddress =
    confirmed.deliveryAddress ?? effectiveCheckout.deliveryAddress;
  const paymentMode = confirmed.paymentMode ?? effectiveCheckout.paymentMode;
  const deliveryTime = confirmed.deliveryTime ?? effectiveCheckout.deliveryTime;
  const ref = makeOrderRef(confirmed.id);

  // Saved checkout defaults are only updated when an order is actually
  // confirmed, so abandoned drafts and partial replies cannot overwrite them.
  await saveCustomerCheckoutDefaults(db, customer, {
    deliveryAddress,
    paymentMode,
  });

  console.info("[orders] draft order confirmed", {
    orderId: confirmed.id,
    orderRef: ref,
  });

  const shopLanguage = shopReplyLanguage(shop);
  const shopkeeperMessage = buildShopkeeperNewOrderMessage({
    customerName: customerDisplayName(customer, message),
    customerPhone: customer.phone,
    items: confirmed.items,
    deliveryAddress,
    paymentMode,
    deliveryTime,
    orderRef: ref,
    language: shopLanguage,
  });

  let shopkeeperNotified = true;
  try {
    await replyToShopkeeper(shop, shopkeeperMessage, {
      language: shopLanguage,
      voice: true,
    });
  } catch (error) {
    shopkeeperNotified = false;
    console.error("[orders] failed to notify shopkeeper about confirmed order", {
      orderId: confirmed.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  // The customer always gets a confirmation, but the copy is truthful when
  // the shopkeeper notification failed (for example Sandbox not joined).
  await replyToCustomer(
    customer,
    buildConfirmedOrderReply({
      items: confirmed.items,
      deliveryAddress,
      paymentMode,
      deliveryTime,
      orderRef: ref,
      shopkeeperNotified,
      language,
    }),
    { language, voice: true },
  );
}

async function applyCheckoutEditToActiveOrder(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
  extracted: OrderDraft,
  messageText: string,
): Promise<void> {
  const { shop, customer, language } = ctx;
  const previous = checkoutFromOrder(order);
  const resolved = resolveCheckout(
    extracted,
    previous,
    customer,
    messageText,
    language,
  );
  const next = resolved.checkout;
  const changed = checkoutChanged(previous, next);
  let updated = order;
  const blocks: string[] = [];

  if (changed) {
    updated = await updateOrderCheckoutDetails(db, order.id, {
      deliveryAddress: next.deliveryAddress,
      paymentMode: next.paymentMode,
      deliveryTime: next.deliveryTime,
    });
    await saveCustomerCheckoutDefaults(db, customer, next);

    // Switching an accepted udhaar order to COD/UPI cancels the khata charge
    // so the customer's balance reflects only approved udhaar orders.
    if (order.paymentMode === "udhaar" && updated.paymentMode !== "udhaar") {
      try {
        await deleteKhataEntriesForOrder(db, updated.id);
      } catch (error) {
        console.error("[orders] failed to remove khata entries after payment change", {
          orderId: updated.id,
          error: errorMessage(error),
        });
      }
    }

    console.info("[orders] active order checkout details updated", {
      orderId: order.id,
      status: order.status,
      previousPaymentMode: order.paymentMode,
      paymentMode: updated.paymentMode,
    });

    const shopLanguage = shopReplyLanguage(shop);
    const updatedRef = makeOrderRef(updated.id);
    const updatedBlocks = [
      buildShopkeeperOrderUpdatedMessage({
        customerName: customerDisplayName(customer, ctx.message),
        customerPhone: customer.phone,
        items: updated.items,
        deliveryAddress: updated.deliveryAddress,
        paymentMode: updated.paymentMode,
        deliveryTime: updated.deliveryTime,
        orderRef: updatedRef,
        language: shopLanguage,
      }),
    ];
    if (
      updated.status === "accepted" &&
      updated.paymentMode === "udhaar" &&
      effectiveUdhaarStatus(updated) === "pending"
    ) {
      updatedBlocks.push(buildShopUdhaarPendingAsk(updatedRef, shopLanguage));
    }

    try {
      await replyToShopkeeper(shop, updatedBlocks.join("\n\n"));
    } catch (error) {
      console.error("[orders] failed to notify shopkeeper about updated details", {
        orderId: updated.id,
        messageSid: ctx.message.messageSid,
        error: errorMessage(error),
      });
    }

    blocks.push(
      buildOrderDetailsUpdatedReply({
        orderRef: makeOrderRef(updated.id),
        deliveryAddress: updated.deliveryAddress,
        paymentMode: updated.paymentMode,
        deliveryTime: updated.deliveryTime,
        language,
      }),
    );
  }

  if (resolved.questions.length > 0) {
    blocks.push(resolved.questions.join("\n"));
  }

  if (order.status === "priced") {
    if (blocks.length === 0) {
      await replyToCustomer(customer, buildStoredBill(order, language));
      return;
    }
    blocks.push(buildStoredBill(updated, language));
    await replyToCustomer(customer, blocks.join("\n\n"));
    return;
  }

  if (blocks.length === 0) {
    await replyToCustomer(
      customer,
      buildOrderStatusReply({
        order,
        orderRef: makeOrderRef(order.id),
        language,
      }),
    );
    return;
  }

  await replyToCustomer(customer, blocks.join("\n\n"));
}

async function cancelActiveOrderAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const cancelled = await cancelActiveOrder(db, order.id);
  const ref = makeOrderRef(cancelled.id);

  console.info("[orders] active order cancelled by customer", {
    orderId: cancelled.id,
    previousStatus: order.status,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildCancelledReply(language, ref));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperOrderCancelledMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        orderRef: ref,
        language: shopReplyLanguage(shop),
      }),
    );
  } catch (error) {
    console.error("[orders] failed to notify shopkeeper about cancelled order", {
      orderId: cancelled.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  if (customerReplyError) throw customerReplyError;
}

async function handleReorder(db: DbClient, ctx: CustomerContext): Promise<void> {
  const { shop, customer, language } = ctx;
  const lastOrder = await findLastReorderableOrder(db, customer.id);
  if (!lastOrder) {
    await replyToCustomer(customer, buildNoPreviousOrderReply(language));
    return;
  }

  const saved = savedCustomerCheckout(customer);
  const deliveryAddress =
    saved.deliveryAddress ?? cleanOptional(lastOrder.deliveryAddress);
  const paymentMode = saved.paymentMode ?? lastOrder.paymentMode ?? null;
  const checkout: CheckoutDetails = {
    deliveryAddress,
    paymentMode,
    deliveryTime: null,
  };
  const items = itemsAsDrafts(lastOrder.items);
  const questions = deriveMissingDetailQuestions(items, language);

  const created = await createDraftOrder(db, {
    shopId: shop.id,
    customerId: customer.id,
    items,
    pendingQuestions: questions,
    deliveryAddress: checkout.deliveryAddress,
    paymentMode: checkout.paymentMode,
    deliveryTime: null,
  });

  console.info("[orders] reorder draft created from previous order", {
    orderId: created.id,
    sourceOrderId: lastOrder.id,
    itemCount: created.items.length,
  });

  await finishDraftOrReply(db, ctx, created, questions, checkout);
}

function buildStoredBill(order: Order, language: ReplyLanguage): string {
  return buildPricedBillReply({
    items: order.items,
    deliveryCharge: order.deliveryCharge,
    total: order.total ?? 0,
    paymentMode: order.paymentMode,
    deliveryAddress: order.deliveryAddress,
    deliveryTime: order.deliveryTime,
    orderRef: makeOrderRef(order.id),
    language,
  });
}

async function handlePricedReply(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
  text: string,
): Promise<void> {
  const { customer, language } = ctx;

  if (order.total === null) {
    // Defensive: a priced order should always have a total.
    await replyToCustomer(
      customer,
      buildOrderInProgressReply(language, makeOrderRef(order.id)),
    );
    return;
  }

  if (!text) {
    await replyToCustomer(customer, buildStoredBill(order, language));
    return;
  }

  const decision = classifyPricingReply(text);

  if (decision === "cancel") {
    await cancelPricedOrderAndNotify(db, ctx, order);
    return;
  }
  if (decision === "accept") {
    await acceptPricedOrderAndNotify(db, ctx, order);
    return;
  }
  if (decision === "reject") {
    await rejectPricedOrderAndNotify(db, ctx, order, text);
    return;
  }

  if (isOrderStatusIntent(text)) {
    await replyToCustomer(
      customer,
      buildOrderStatusReply({
        order,
        orderRef: makeOrderRef(order.id),
        language,
      }),
    );
    return;
  }

  if (isAcknowledgementOrThanks(text) || isPureGreeting(text)) {
    await replyToCustomer(customer, buildStoredBill(order, language));
    return;
  }

  // Any other reply might be a checkout change (address / payment / time);
  // extract it against the current order details before falling back to the bill.
  const extracted = await extractCustomerOrder(customer, language, text, {
    previousCheckout: checkoutFromOrder(order),
  });
  if (!extracted) return;
  await applyCheckoutEditToActiveOrder(db, ctx, order, extracted, text);
}

async function acceptPricedOrderAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const accepted = await acceptPricedOrder(db, order.id);
  const total = accepted.total ?? order.total ?? 0;
  const ref = makeOrderRef(accepted.id);

  console.info("[orders] priced order accepted by customer", {
    orderId: accepted.id,
    total,
  });

  const paymentMode = accepted.paymentMode ?? order.paymentMode;
  const udhaarPending =
    paymentMode === "udhaar" && effectiveUdhaarStatus(accepted) !== "approved";

  let customerReplyError: unknown = null;
  try {
    const customerBlocks = [buildTotalAcceptedReply(language, ref)];
    if (udhaarPending) {
      customerBlocks.push(buildTotalAcceptedUdhaarPendingReply(language, ref));
    }
    await replyToCustomer(customer, customerBlocks.join("\n\n"));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperTotalAcceptedMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        total,
        deliveryAddress: accepted.deliveryAddress ?? order.deliveryAddress,
        paymentMode,
        deliveryTime: accepted.deliveryTime ?? order.deliveryTime,
        orderRef: ref,
        language: shopReplyLanguage(shop),
        udhaarPending,
      }),
    );
  } catch (error) {
    console.error("[orders] failed to notify shopkeeper about accepted total", {
      orderId: accepted.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  if (customerReplyError) throw customerReplyError;
}

async function rejectPricedOrderAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
  customerMessage: string,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const rejectedTotal = order.total ?? 0;
  const reopened = await reopenPricedOrder(db, order.id);
  const ref = makeOrderRef(reopened.id);

  console.info("[orders] customer rejected total; order reopened for pricing", {
    orderId: reopened.id,
    rejectedTotal,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildTotalRejectedReply(language, ref));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperTotalRejectedMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        total: rejectedTotal,
        customerMessage,
        orderRef: ref,
        language: shopReplyLanguage(shop),
      }),
    );
  } catch (error) {
    console.error("[orders] failed to notify shopkeeper about rejected total", {
      orderId: reopened.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  if (customerReplyError) throw customerReplyError;
}

async function cancelPricedOrderAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  await cancelPricedOrder(db, order.id);
  const ref = makeOrderRef(order.id);

  console.info("[orders] priced order cancelled by customer", {
    orderId: order.id,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildCancelledReply(language, ref));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperOrderCancelledMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        orderRef: ref,
        language: shopReplyLanguage(shop),
      }),
    );
  } catch (error) {
    console.error("[orders] failed to notify shopkeeper about cancelled order", {
      orderId: order.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  if (customerReplyError) throw customerReplyError;
}
