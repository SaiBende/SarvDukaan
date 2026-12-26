import "server-only";

import {
  acceptPricedOrder,
  cancelDraftOrder,
  cancelPricedOrder,
  confirmDraftOrder,
  createDraftOrder,
  ensureCustomer,
  ensureShop,
  findActiveOrder,
  findConfirmedOrderForShop,
  findCustomerById,
  priceOrder,
  reopenPricedOrder,
  replaceDraftOrderItems,
  savePricingDraft,
  type DbClient,
} from "@/lib/db";
import type { CustomerRow, ShopRow } from "@/lib/db/types";
import { serverEnv } from "@/lib/env";
import {
  buildCancelledReply,
  buildConfirmedReply,
  buildErrorMessage,
  buildItemsReply,
  buildMediaUnsupportedReply,
  buildNoPendingPricingReply,
  buildOrderInProgressReply,
  buildPricedBillReply,
  buildPricingIssuesQuestions,
  buildPricingQuestionsReply,
  buildShopkeeperMediaUnsupportedReply,
  buildShopkeeperNewOrderMessage,
  buildShopkeeperOrderCancelledMessage,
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
  replyLanguageFromStored,
  toStoredLanguage,
  type ReplyLanguage,
} from "@/lib/orders/conversation";
import {
  hasPricingData,
  mergeOrderPricing,
  resolveOrderPricing,
} from "@/lib/orders/pricing";
import type { OrderDraft } from "@/lib/orders/schemas";
import type { Order } from "@/lib/orders/types";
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
 * - no open order -> extract items with Sarvam 105B -> create draft -> reply
 *   with the item list (or clarifying questions)
 * - open draft -> confirm / cancel / merge a clarification or edit -> reply
 * - confirmed order -> shopkeeper is notified and the customer is acknowledged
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
export async function processInboundWhatsAppMessage(
  message: InboundWhatsAppMessage,
  db: DbClient,
): Promise<void> {
  const senderPhone = normalizeWhatsAppPhone(message.from);
  let language: ReplyLanguage = detectReplyLanguage(message.body) ?? "hinglish";

  try {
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
  const { shop, language, message, text } = ctx;
  const order = await findConfirmedOrderForShop(db, shop.id);
  if (!order) {
    await replyToShopkeeper(shop, buildNoPendingPricingReply(language));
    return;
  }

  if (!text) {
    await replyToShopkeeper(shop, buildShopkeeperPricingPrompt(order.items, language));
    return;
  }

  await priceConfirmedOrder(db, { shop, order, text, language, message });
}

async function priceConfirmedOrder(
  db: DbClient,
  ctx: ShopkeeperContext & { order: Order; text: string },
): Promise<void> {
  const { shop, order, text, language, message } = ctx;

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
      buildPricingQuestionsReply(questions, language),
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

async function handleCustomerMessage(
  db: DbClient,
  ctx: CustomerContext,
): Promise<void> {
  const { customer, language, text } = ctx;

  const activeOrder = await findActiveOrder(db, customer.id);

  if (activeOrder) {
    if (activeOrder.status === "draft") {
      await handleDraftReply(db, ctx, activeOrder, text);
      return;
    }
    if (activeOrder.status === "priced") {
      await handlePricedReply(db, ctx, activeOrder, text);
      return;
    }

    await replyToCustomer(customer, buildOrderInProgressReply(language));
    return;
  }

  if (!text) {
    await replyToCustomer(
      customer,
      buildItemsReply({ items: [], questions: [], language }),
    );
    return;
  }

  await createDraftFromText(db, ctx, text);
}

function isDraftConfirmable(draft: Order): boolean {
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

async function createDraftFromText(
  db: DbClient,
  ctx: CustomerContext,
  text: string,
): Promise<void> {
  const { shop, customer, language } = ctx;
  const extracted = await extractOrderItems(text);
  const questions = resolveQuestions(extracted, language);

  if (extracted.items.length === 0) {
    await replyToCustomer(
      customer,
      buildItemsReply({ items: [], questions, language }),
    );
    return;
  }

  const created = await createDraftOrder(db, {
    shopId: shop.id,
    customerId: customer.id,
    items: extracted.items,
    pendingQuestions: questions,
  });

  console.info("[orders] draft order created", {
    orderId: created.id,
    itemCount: created.items.length,
    questionCount: questions.length,
  });

  await replyToCustomer(
    customer,
    buildItemsReply({ items: created.items, questions, language }),
  );
}

async function handleDraftReply(
  db: DbClient,
  ctx: CustomerContext,
  draft: Order,
  text: string,
): Promise<void> {
  const { customer, language } = ctx;
  const intent = classifyCustomerIntent(text);

  if (intent === "confirm") {
    if (isDraftConfirmable(draft)) {
      await confirmDraftAndNotify(db, ctx, draft);
      return;
    }

    // A bare "haan"/"ok" cannot answer open questions or fill missing details.
    // Re-ask instead of guessing or forwarding an incomplete order.
    const questions =
      draft.pendingQuestions.length > 0
        ? draft.pendingQuestions
        : deriveMissingDetailQuestions(draft.items, language);

    await replyToCustomer(
      customer,
      buildItemsReply({ items: draft.items, questions, language }),
    );
    return;
  }

  if (intent === "cancel") {
    await cancelDraftOrder(db, draft.id);
    console.info("[orders] draft order cancelled", { orderId: draft.id });
    await replyToCustomer(customer, buildCancelledReply(language));
    return;
  }

  if (!text) {
    await replyToCustomer(
      customer,
      buildItemsReply({
        items: draft.items,
        questions: draft.pendingQuestions,
        language,
      }),
    );
    return;
  }

  const extracted = await extractOrderItems(text, {
    previousItems: draft.items,
    previousQuestions: draft.pendingQuestions,
  });
  const questions = resolveQuestions(extracted, language);

  if (extracted.items.length === 0) {
    // Nothing usable in the reply: leave the current draft untouched and show
    // it again (with its open questions, if any) instead of starting over.
    const openQuestions =
      draft.pendingQuestions.length > 0
        ? draft.pendingQuestions
        : deriveMissingDetailQuestions(draft.items, language);
    await replyToCustomer(
      customer,
      buildItemsReply({
        items: draft.items,
        questions: openQuestions,
        language,
      }),
    );
    return;
  }

  const updated = await replaceDraftOrderItems(db, {
    orderId: draft.id,
    items: extracted.items,
    pendingQuestions: questions,
  });

  console.info("[orders] draft order updated", {
    orderId: updated.id,
    itemCount: updated.items.length,
    questionCount: questions.length,
  });

  await replyToCustomer(
    customer,
    buildItemsReply({ items: updated.items, questions, language }),
  );
}

async function confirmDraftAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  draft: Order,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const confirmed = await confirmDraftOrder(db, draft.id);

  console.info("[orders] draft order confirmed", { orderId: confirmed.id });

  // Try both outbound messages even if one fails: the order is already
  // confirmed, so the shopkeeper should still hear about it and the customer
  // should still get their confirmation when possible.
  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildConfirmedReply(language));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await sendWhatsAppMessage({
      to: shop.phone,
      body: buildShopkeeperNewOrderMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
        items: confirmed.items,
        language: shopReplyLanguage(shop),
      }),
    });
  } catch (error) {
    // Log instead of sending the customer a misleading error reply (for
    // example when the shopkeeper has not joined the Twilio Sandbox yet).
    console.error("[orders] failed to notify shopkeeper about confirmed order", {
      orderId: confirmed.id,
      messageSid: message.messageSid,
      error: errorMessage(error),
    });
  }

  if (customerReplyError) throw customerReplyError;
}

function buildStoredBill(order: Order, language: ReplyLanguage): string {
  return buildPricedBillReply({
    items: order.items,
    deliveryCharge: order.deliveryCharge,
    total: order.total ?? 0,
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
    await replyToCustomer(customer, buildOrderInProgressReply(language));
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

  // Unclear reply: show the bill again with the confirm/reject instructions.
  await replyToCustomer(customer, buildStoredBill(order, language));
}

async function acceptPricedOrderAndNotify(
  db: DbClient,
  ctx: CustomerContext,
  order: Order,
): Promise<void> {
  const { shop, customer, message, language } = ctx;
  const accepted = await acceptPricedOrder(db, order.id);
  const total = accepted.total ?? order.total ?? 0;

  console.info("[orders] priced order accepted by customer", {
    orderId: accepted.id,
    total,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildTotalAcceptedReply(language));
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

  console.info("[orders] customer rejected total; order reopened for pricing", {
    orderId: reopened.id,
    rejectedTotal,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildTotalRejectedReply(language));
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

  console.info("[orders] priced order cancelled by customer", {
    orderId: order.id,
  });

  let customerReplyError: unknown = null;
  try {
    await replyToCustomer(customer, buildCancelledReply(language));
  } catch (error) {
    customerReplyError = error;
  }

  try {
    await replyToShopkeeper(
      shop,
      buildShopkeeperOrderCancelledMessage({
        customerName: customerDisplayName(customer, message),
        customerPhone: customer.phone,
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
