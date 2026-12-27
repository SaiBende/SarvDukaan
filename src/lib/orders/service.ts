import "server-only";

import {
  acceptPricedOrder,
  cancelActiveOrder,
  cancelDraftOrder,
  cancelPricedOrder,
  confirmDraftOrder,
  countRecentWebhookEvents,
  createDraftOrder,
  ensureCustomer,
  ensureShop,
  expireStaleOrdersForCustomer,
  expireStaleOrdersForShop,
  findActiveOrder,
  findConfirmedOrdersForShop,
  findCustomerById,
  findLastReorderableOrder,
  priceOrder,
  reopenPricedOrder,
  replaceDraftOrderItems,
  savePricingDraft,
  updateCustomerCheckoutDefaults,
  updateOrderCheckoutDetails,
  withConversationLock,
  type DbClient,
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
  buildItemsReply,
  buildMediaUnsupportedReply,
  buildNoPendingPricingReply,
  buildNoPreviousOrderReply,
  buildOrderAcceptedReply,
  buildOrderDetailsUpdatedReply,
  buildOrderInProgressReply,
  buildOrderReviewReply,
  buildOrderStatusReply,
  buildPaymentSavedReply,
  buildPricedBillReply,
  buildPricingIssuesQuestions,
  buildPricingQuestionsReply,
  buildShopkeeperMediaUnsupportedReply,
  buildShopkeeperNewOrderMessage,
  buildShopkeeperOrderCancelledMessage,
  buildShopkeeperOrderRefNotFoundReply,
  buildShopkeeperOrderUpdatedMessage,
  buildShopkeeperPricingAck,
  buildShopkeeperPricingPrompt,
  buildShopkeeperTotalAcceptedMessage,
  buildShopkeeperTotalRejectedMessage,
  buildTotalAcceptedReply,
  buildTotalRejectedReply,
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
  isCheckoutChangeIntent,
  isReorderIntent,
  mentionsCardPayment,
  orderRef as makeOrderRef,
  paymentModeFromText,
  sanitizeDeliveryAddress,
  validateDeliveryTime,
} from "@/lib/orders/guards";
import {
  hasPricingData,
  mergeOrderPricing,
  resolveOrderPricing,
} from "@/lib/orders/pricing";
import type { OrderDraft, OrderItemDraft } from "@/lib/orders/schemas";
import type { Order, PaymentMode } from "@/lib/orders/types";
import {
  findVoiceMedia,
  normalizeVoiceTranscript,
  voiceMediaFilename,
} from "@/lib/orders/voice";
import { normalizeWhatsAppPhone } from "@/lib/phone";
import { extractOrderItems, extractOrderPricing } from "@/lib/sarvam/llm";
import { transcribeAudio } from "@/lib/sarvam/stt";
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

async function replyToCustomer(customer: CustomerRow, body: string): Promise<void> {
  await sendWhatsAppMessage({ to: customer.phone, body });
}

async function replyToShopkeeper(shop: ShopRow, body: string): Promise<void> {
  await sendWhatsAppMessage({ to: shop.phone, body });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function shopReplyLanguage(shop: ShopRow): ReplyLanguage {
  return replyLanguageFromStored(shop.language);
}

function customerDisplayName(
  customer: CustomerRow,
  message: InboundWhatsAppMessage,
): string | null {
  return customer.name ?? message.profileName ?? null;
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

async function replyToVoiceFallback(
  db: DbClient,
  message: InboundWhatsAppMessage,
  isShopkeeper: boolean,
  kind: VoiceFallbackKind,
): Promise<void> {
  const senderPhone = normalizeWhatsAppPhone(message.from);
  const bodyFor = (language: ReplyLanguage) =>
    kind === "empty"
      ? buildVoiceEmptyReply(language)
      : buildVoiceTranscriptionFailedReply(language);

  if (isShopkeeper) {
    const shop = await ensureShop(db, {
      phone: senderPhone,
      name: serverEnv.shopName(),
    });
    await replyToShopkeeper(shop, bodyFor(shopReplyLanguage(shop)));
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

  await replyToCustomer(
    customer,
    bodyFor(replyLanguageFromStored(customer.language)),
  );
}

/**
 * Entry point for one inbound WhatsApp message.
 *
 * Incoming audio/voice notes are transcribed with Saaras v4 (codemix, auto
 * language) and then follow the same text order or pricing pipelines below.
 * Empty or failed transcriptions get a short retry prompt without touching any
 * order state.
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
      let text = message.body.trim();
      let detected = detectReplyLanguage(message.body);

      if (audio) {
        const transcription = await transcribeInboundVoice(message, audio);
        if (!transcription) {
          await replyToVoiceFallback(db, message, isShopkeeper, "failed");
          return;
        }
        text = transcription.transcript;
        if (!text) {
          console.info("[orders] voice note transcript empty", {
            messageSid: message.messageSid,
          });
          await replyToVoiceFallback(db, message, isShopkeeper, "empty");
          return;
        }
        detected = detectSpokenReplyLanguage(text, transcription.languageCode);
        language = detected ?? language;
      }

      const hasUnsupportedMedia = message.media.length > 0 && !audio;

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

async function priceConfirmedOrder(
  db: DbClient,
  ctx: ShopkeeperContext & {
    order: Order;
    pendingRefs: readonly string[];
  },
): Promise<void> {
  const { shop, order, text, language, message } = ctx;
  const ref = makeOrderRef(order.id);

  const extracted = await extractOrderPricing(text, {
    items: order.items.map((item, position) => ({
      position,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      available: item.available,
      unitPrice: item.unitPrice,
    })),
    previousTotal: order.total,
    previousPricingDraft: order.pricingDraft,
  });

  const merged = mergeOrderPricing(order.pricingDraft, extracted);
  const resolution = resolveOrderPricing(merged, order.items);

  if (!resolution.ok) {
    const questions = buildPricingIssuesQuestions(
      resolution.issues,
      resolution.unclear,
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
    })),
    deliveryCharge: resolution.pricing.deliveryCharge,
    total: resolution.pricing.total,
  });

  console.info("[orders] order priced", {
    orderId: priced.id,
    total: priced.total,
    deliveryCharge: priced.deliveryCharge,
  });

  const bill = buildPricedBillReply({
    items: resolution.pricing.items,
    deliveryCharge: resolution.pricing.deliveryCharge,
    total: resolution.pricing.total,
    paymentMode: order.paymentMode,
    deliveryAddress: order.deliveryAddress,
    deliveryTime: order.deliveryTime,
    orderRef: ref,
    language: replyLanguageFromStored(customer.language),
  });

  try {
    await sendWhatsAppMessage({ to: customer.phone, body: bill });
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
        customerName: customer.name,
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
  return order.status === "accepted"
    ? buildOrderAcceptedReply(language, ref)
    : buildOrderInProgressReply(language, ref);
}

async function handleCustomerMessage(
  db: DbClient,
  ctx: CustomerContext,
): Promise<void> {
  const { customer, language, text } = ctx;

  await expireStaleOrdersForCustomer(db, customer.id);
  const activeOrder = await findActiveOrder(db, customer.id);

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

    if (isCheckoutChangeIntent(text) || mentionsCardPayment(text)) {
      const extracted = await extractOrderItems(text, {
        previousCheckout: checkoutFromOrder(activeConfirmed),
      });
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
    const extracted = await extractOrderItems(text);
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

  await createDraftFromText(db, ctx, text);
}

function isDraftItemsConfirmable(draft: Order): boolean {
  if (draft.items.length === 0 || draft.pendingQuestions.length > 0) return false;

  return draft.items.every(
    (item) =>
      item.quantity !== null &&
      item.quantity > 0 &&
      item.unit !== null &&
      item.unit.trim().length > 0,
  );
}

/**
 * Uses the model's clarifying questions when it returned any; otherwise fills
 * in questions for items still missing a quantity or unit.
 */
function resolveQuestions(draft: OrderDraft, language: ReplyLanguage): string[] {
  if (draft.unclear.length > 0) return draft.unclear;
  return deriveMissingDetailQuestions(draft.items, language);
}

function orderDraftQuestions(draft: Order, language: ReplyLanguage): string[] {
  if (draft.pendingQuestions.length > 0) return draft.pendingQuestions;
  return deriveMissingDetailQuestions(draft.items, language);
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
    resolveQuestions(extracted, language),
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
  const extracted = await extractOrderItems(
    text,
    hasSaved ? { previousCheckout: saved } : undefined,
  );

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
              questions: resolveQuestions(extracted, language),
              language,
            });
      await replyToCustomer(customer, reply);
      return;
    }

    const questions = resolveQuestions(extracted, language);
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

  const extracted = await extractOrderItems(text, {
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
    baseQuestions = resolveQuestions(extracted, language);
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

  let shopkeeperNotified = true;
  try {
    await sendWhatsAppMessage({
      to: shop.phone,
      body: buildShopkeeperNewOrderMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        items: confirmed.items,
        deliveryAddress,
        paymentMode,
        deliveryTime,
        orderRef: ref,
        language: shopReplyLanguage(shop),
      }),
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

    console.info("[orders] active order checkout details updated", {
      orderId: order.id,
      status: order.status,
    });

    try {
      await replyToShopkeeper(
        shop,
        buildShopkeeperOrderUpdatedMessage({
          customerName: customerDisplayName(customer, ctx.message),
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
  const extracted = await extractOrderItems(text, {
    previousCheckout: checkoutFromOrder(order),
  });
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

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildTotalAcceptedReply(language, ref));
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
        paymentMode: accepted.paymentMode ?? order.paymentMode,
        deliveryTime: accepted.deliveryTime ?? order.deliveryTime,
        orderRef: ref,
        language: shopReplyLanguage(shop),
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
