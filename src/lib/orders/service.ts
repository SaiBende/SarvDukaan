import "server-only";

import {
  cancelDraftOrder,
  confirmDraftOrder,
  createDraftOrder,
  ensureCustomer,
  ensureShop,
  findActiveOrder,
  replaceDraftOrderItems,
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
  buildOrderInProgressReply,
  buildShopkeeperNewOrderMessage,
  classifyCustomerIntent,
  deriveMissingDetailQuestions,
  detectReplyLanguage,
  replyLanguageFromStored,
  toStoredLanguage,
  type ReplyLanguage,
} from "@/lib/orders/conversation";
import type { OrderDraft } from "@/lib/orders/schemas";
import type { Order } from "@/lib/orders/types";
import { normalizeWhatsAppPhone } from "@/lib/phone";
import { extractOrderItems } from "@/lib/sarvam/llm";
import { sendWhatsAppMessage } from "@/lib/twilio/client";
import type { InboundWhatsAppMessage } from "@/lib/twilio/inbound";

interface CustomerContext {
  shop: ShopRow;
  customer: CustomerRow;
  message: InboundWhatsAppMessage;
  language: ReplyLanguage;
}

async function replyToCustomer(customer: CustomerRow, body: string): Promise<void> {
  await sendWhatsAppMessage({ to: customer.phone, body });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/**
 * Entry point for one inbound WhatsApp message (Milestone 1: text orders).
 *
 * Customer flow:
 * - no open order -> extract items with Sarvam 105B -> create draft -> reply with
 *   the item list (or clarifying questions)
 * - open draft -> confirm / cancel / merge a clarification or edit -> reply
 * - confirmed order -> shopkeeper is notified and the customer is acknowledged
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

    if (senderPhone === shopkeeperPhone) {
      console.info("[orders] shopkeeper message ignored (shopkeeper commands not enabled yet)", {
        messageSid: message.messageSid,
      });
      return;
    }

    const shop = await ensureShop(db, {
      phone: shopkeeperPhone,
      name: serverEnv.shopName(),
    });

    const detected = detectReplyLanguage(message.body);
    const customer = await ensureCustomer(db, {
      shopId: shop.id,
      phone: senderPhone,
      name: message.profileName,
      language: detected ? toStoredLanguage(detected) : null,
    });

    language = detected ?? replyLanguageFromStored(customer.language);

    await handleCustomerMessage(db, { shop, customer, message, language });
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

async function handleCustomerMessage(
  db: DbClient,
  ctx: CustomerContext,
): Promise<void> {
  const { customer, message, language } = ctx;
  const text = message.body.trim();

  if (message.media.length > 0) {
    await replyToCustomer(customer, buildMediaUnsupportedReply(language));
    return;
  }

  const activeOrder = await findActiveOrder(db, customer.id);

  if (activeOrder && activeOrder.status !== "draft") {
    await replyToCustomer(customer, buildOrderInProgressReply(language));
    return;
  }

  if (activeOrder) {
    await handleDraftReply(db, ctx, activeOrder, text);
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
        customerName: customer.name ?? message.profileName ?? null,
        customerPhone: customer.phone,
        items: confirmed.items,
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
