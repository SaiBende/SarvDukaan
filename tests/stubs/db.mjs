function state() {
  return globalThis.__m2;
}

function nowMs() {
  return state().nowMs ?? Date.now();
}

function nextId(prefix) {
  return `${prefix}-${state().idCounter++}`;
}

function touchOrder(order) {
  order.updatedSeq = ++state().clock;
  order.updatedAt = `t${order.updatedSeq}`;
  order.updatedMs = nowMs();
}

function cloneOrder(order) {
  return {
    ...order,
    deliveredAt: order.deliveredAt ?? null,
    paymentStatus: order.paymentStatus ?? "pending",
    paymentRecordedAt: order.paymentRecordedAt ?? null,
    udhaarStatus:
      order.udhaarStatus ??
      (order.paymentMode === "udhaar" ? "pending" : null),
    pendingQuestions: [...order.pendingQuestions],
    pricingDraft: order.pricingDraft ? structuredClone(order.pricingDraft) : null,
    items: order.items.map((item) => ({
      ...item,
      substitute: item.substitute ?? null,
    })),
  };
}

export async function ensureShop(_db, input) {
  const s = state();
  let shop = s.shops.find((row) => row.phone === input.phone);
  if (!shop) {
    shop = {
      id: nextId("shop"),
      name: input.name,
      phone: input.phone,
      language: input.language ?? "hi-Latn-IN",
      delivery_charge: 0,
      created_at: "t",
      updated_at: "t",
    };
    s.shops.push(shop);
  } else if (input.language && shop.language !== input.language) {
    shop.language = input.language;
  }
  return shop;
}

export async function ensureCustomer(_db, input) {
  const s = state();
  let customer = s.customers.find(
    (row) => row.shop_id === input.shopId && row.phone === input.phone,
  );
  if (!customer) {
    customer = {
      id: nextId("cust"),
      shop_id: input.shopId,
      phone: input.phone,
      name: input.name,
      language: input.language ?? "hi-Latn-IN",
      address: null,
      preferred_payment_mode: null,
      last_khata_reminder_at: null,
      created_at: "t",
      updated_at: "t",
    };
    s.customers.push(customer);
  } else {
    if (!customer.name && input.name) customer.name = input.name;
    if (input.language) customer.language = input.language;
  }
  return customer;
}

export async function findCustomerById(_db, customerId) {
  return state().customers.find((row) => row.id === customerId) ?? null;
}

export async function updateCustomerCheckoutDefaults(_db, customerId, input) {
  const customer = state().customers.find((row) => row.id === customerId);
  if (!customer) return null;
  const address = input.address?.trim();
  if (address) customer.address = address;
  if (input.preferredPaymentMode) {
    customer.preferred_payment_mode = input.preferredPaymentMode;
  }
  return customer;
}

export async function countRecentWebhookEvents() {
  return state().recentWebhookCount ?? 0;
}

export async function withConversationLock(_db, phone, fn) {
  const s = state();
  s.lockCalls = s.lockCalls ?? [];
  s.lockCalls.push(phone);
  if (s.lockHook) await s.lockHook(phone);
  const queues = (s.lockQueues = s.lockQueues ?? {});
  const previous = queues[phone] ?? Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  queues[phone] = previous.then(() => current);
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export async function expireStaleOrdersForCustomer(_db, customerId) {
  expireStale({ customerId });
}

export async function expireStaleOrdersForShop(_db, shopId) {
  expireStale({ shopId });
}

function expireStale({ customerId, shopId }) {
  const s = state();
  const current = nowMs();
  for (const order of s.orders) {
    if (customerId && order.customerId !== customerId) continue;
    if (shopId && order.shopId !== shopId) continue;
    const age = current - (order.updatedMs ?? current);
    const isStaleDraft = order.status === "draft" && age > 60 * 60 * 1000;
    const isStalePricing =
      (order.status === "confirmed" || order.status === "priced") &&
      age > 24 * 60 * 60 * 1000;
    if (isStaleDraft || isStalePricing) {
      order.status = "expired";
      order.pendingQuestions = [];
      order.pricingDraft = null;
      touchOrder(order);
    }
  }
}

export async function findActiveOrder(_db, customerId) {
  const active = new Set(["draft", "confirmed", "priced", "accepted"]);
  const matches = state().orders.filter(
    (order) => order.customerId === customerId && active.has(order.status),
  );
  const latest = matches.at(-1);
  return latest ? cloneOrder(latest) : null;
}

export async function findConfirmedOrderForShop(_db, shopId) {
  const matches = state().orders.filter(
    (order) => order.shopId === shopId && order.status === "confirmed",
  );
  matches.sort((a, b) => b.updatedSeq - a.updatedSeq);
  return matches[0] ? cloneOrder(matches[0]) : null;
}

export async function findConfirmedOrdersForShop(_db, shopId) {
  return state()
    .orders.filter((order) => order.shopId === shopId && order.status === "confirmed")
    .map(cloneOrder);
}

export async function findLatestOrderForCustomer(_db, customerId) {
  const matches = state().orders.filter((order) => order.customerId === customerId);
  return matches.length > 0 ? cloneOrder(matches.at(-1)) : null;
}

export async function findLastReorderableOrder(_db, customerId) {
  const matches = state().orders.filter(
    (order) =>
      order.customerId === customerId &&
      (order.status === "accepted" || order.status === "delivered"),
  );
  return matches.length > 0 ? cloneOrder(matches.at(-1)) : null;
}

export async function cancelActiveOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (!["confirmed", "priced", "accepted"].includes(order.status)) {
    throw new Error(`Order cannot be cancelled in status: ${order.status}`);
  }
  order.status = "cancelled";
  order.pendingQuestions = [];
  order.pricingDraft = null;
  touchOrder(order);
  return cloneOrder(order);
}

export async function updateOrderCheckoutDetails(_db, orderId, input) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (!["confirmed", "priced", "accepted"].includes(order.status)) {
    throw new Error(`Order cannot be edited in status: ${order.status}`);
  }
  if (input.deliveryAddress !== undefined) {
    order.deliveryAddress = input.deliveryAddress;
  }
  if (input.paymentMode !== undefined && input.paymentMode !== order.paymentMode) {
    order.paymentMode = input.paymentMode;
    order.udhaarStatus = input.paymentMode === "udhaar" ? "pending" : null;
    order.paymentStatus = "pending";
    order.paymentRecordedAt = null;
  }
  if (input.deliveryTime !== undefined) {
    order.deliveryTime = input.deliveryTime;
  }
  touchOrder(order);
  return cloneOrder(order);
}

export async function createDraftOrder(_db, input) {
  const s = state();
  const order = {
    id: nextId("order"),
    shopId: input.shopId,
    customerId: input.customerId,
    status: "draft",
    deliveryCharge: 0,
    total: null,
    paymentMode: input.paymentMode ?? null,
    deliveryAddress: input.deliveryAddress ?? null,
    deliveryTime: input.deliveryTime ?? null,
    pendingQuestions: [...input.pendingQuestions],
    pricingDraft: null,
    deliveredAt: null,
    paymentStatus: "pending",
    paymentRecordedAt: null,
    udhaarStatus: input.paymentMode === "udhaar" ? "pending" : null,
    createdAt: "t",
    updatedAt: "t",
    createdMs: nowMs(),
    updatedMs: nowMs(),
    updatedSeq: 0,
    items: input.items.map((item) => ({
      id: nextId("item"),
      orderId: "",
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: null,
      available: null,
      note: item.note,
      substitute: item.substitute ?? null,
    })),
  };
  for (const item of order.items) item.orderId = order.id;
  touchOrder(order);
  s.orders.push(order);
  return cloneOrder(order);
}

export async function replaceDraftOrderItems(_db, input) {
  const order = state().orders.find((row) => row.id === input.orderId);
  if (!order) throw new Error("Draft order not found");
  if (order.status !== "draft") throw new Error("Order is no longer a draft");
  order.pendingQuestions = [...input.pendingQuestions];
  if (input.deliveryAddress !== undefined) order.deliveryAddress = input.deliveryAddress;
  if (input.paymentMode !== undefined) {
    order.paymentMode = input.paymentMode;
    order.udhaarStatus = input.paymentMode === "udhaar" ? "pending" : null;
    order.paymentStatus = "pending";
    order.paymentRecordedAt = null;
  }
  if (input.deliveryTime !== undefined) order.deliveryTime = input.deliveryTime;
  order.items = input.items.map((item) => ({
    id: nextId("item"),
    orderId: order.id,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: null,
    available: null,
    note: item.note,
    substitute: item.substitute ?? null,
  }));
  touchOrder(order);
  return cloneOrder(order);
}

export async function confirmDraftOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Draft order not found");
  if (order.status !== "draft") throw new Error("Order is no longer a draft");
  order.status = "confirmed";
  order.pricingDraft = null;
  touchOrder(order);
  return cloneOrder(order);
}

export async function cancelDraftOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Draft order not found");
  if (order.status !== "draft") throw new Error("Order is no longer a draft");
  order.status = "cancelled";
  order.pendingQuestions = [];
  touchOrder(order);
}

export async function savePricingDraft(_db, orderId, pricing) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "confirmed") throw new Error("Order is no longer awaiting pricing");
  order.pricingDraft = pricing ? structuredClone(pricing) : null;
  touchOrder(order);
}

export async function priceOrder(_db, input) {
  const order = state().orders.find((row) => row.id === input.orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "confirmed") throw new Error("Order is no longer awaiting pricing");
  for (const itemInput of input.items) {
    const item = order.items.find((row) => row.id === itemInput.id);
    if (!item) throw new Error("Order item not found while pricing");
    item.available = itemInput.available;
    item.unitPrice = itemInput.available ? itemInput.unitPrice : null;
    item.note = itemInput.note;
    item.substitute = itemInput.available
      ? null
      : (itemInput.substitute ?? null);
  }
  order.status = "priced";
  order.deliveryCharge = input.deliveryCharge;
  order.total = input.total;
  order.pendingQuestions = [];
  order.pricingDraft = null;
  touchOrder(order);
  return cloneOrder(order);
}

export async function acceptPricedOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "priced") throw new Error("Order is no longer awaiting total confirmation");
  order.status = "accepted";
  order.udhaarStatus = order.paymentMode === "udhaar" ? "pending" : null;
  order.paymentStatus = "pending";
  order.paymentRecordedAt = null;
  touchOrder(order);
  return cloneOrder(order);
}

export async function reopenPricedOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "priced") throw new Error("Order is no longer awaiting total confirmation");
  order.status = "confirmed";
  order.pricingDraft = null;
  touchOrder(order);
  return cloneOrder(order);
}

export async function cancelPricedOrder(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "priced") throw new Error("Order is no longer awaiting total confirmation");
  order.status = "cancelled";
  order.pricingDraft = null;
  touchOrder(order);
}

function khataEntries() {
  const s = state();
  s.khataEntries = s.khataEntries ?? [];
  return s.khataEntries;
}

function insertKhataEntry(_db, input, type) {
  const amount = Math.round(input.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return { inserted: false };
  const entries = khataEntries();
  if (
    input.orderId &&
    entries.some((entry) => entry.orderId === input.orderId && entry.type === type)
  ) {
    return { inserted: false };
  }
  entries.push({
    id: nextId("khata"),
    customerId: input.customerId,
    orderId: input.orderId ?? null,
    amount,
    type,
    note: input.note ?? null,
    createdAt: new Date(nowMs() + entries.length * 60_000).toISOString(),
  });
  return { inserted: true };
}

export async function recordKhataUdhaar(_db, input) {
  return insertKhataEntry(_db, input, "udhaar");
}

export async function recordKhataPayment(_db, input) {
  return insertKhataEntry(_db, input, "payment");
}

export async function getKhataBalance(_db, customerId) {
  const balance = khataEntries()
    .filter((entry) => entry.customerId === customerId)
    .reduce(
      (total, entry) =>
        entry.type === "udhaar" ? total + entry.amount : total - entry.amount,
      0,
    );
  return Math.round(balance * 100) / 100;
}

export async function deleteKhataEntriesForOrder(_db, orderId) {
  const s = state();
  s.khataEntries = khataEntries().filter((entry) => entry.orderId !== orderId);
}

export async function listRecentKhataEntries(_db, customerId, limit = 10) {
  return khataEntries()
    .filter((entry) => entry.customerId === customerId)
    .slice()
    .reverse()
    .slice(0, Math.max(1, limit))
    .map((entry) => ({ ...entry }));
}

export async function getShopKhataSummary(_db, shopId) {
  const s = state();
  const accounts = [];
  let totalOutstanding = 0;

  for (const customer of s.customers.filter((row) => row.shop_id === shopId)) {
    const entries = khataEntries().filter(
      (entry) => entry.customerId === customer.id,
    );
    const balance =
      Math.round(
        entries.reduce(
          (total, entry) =>
            entry.type === "udhaar"
              ? total + entry.amount
              : total - entry.amount,
          0,
        ) * 100,
      ) / 100;
    if (balance <= 0) continue;
    accounts.push({
      customerId: customer.id,
      name: customer.name ?? null,
      phone: customer.phone,
      language: customer.language,
      balance,
      entryCount: entries.length,
      lastActivityAt: entries.at(-1)?.createdAt ?? null,
      lastRemindedAt: customer.last_khata_reminder_at ?? null,
    });
    totalOutstanding += balance;
  }

  accounts.sort(
    (a, b) => b.balance - a.balance || a.customerId.localeCompare(b.customerId),
  );
  return {
    accounts,
    totalOutstanding: Math.round(totalOutstanding * 100) / 100,
  };
}

export async function markCustomerKhataReminded(_db, customerId) {
  const customer = state().customers.find((row) => row.id === customerId);
  if (!customer) return;
  customer.last_khata_reminder_at = new Date(nowMs()).toISOString();
}

export async function findOrdersForShopCommands(_db, shopId) {
  const s = state();
  const active = s.orders.filter(
    (order) =>
      order.shopId === shopId &&
      ["confirmed", "priced", "accepted"].includes(order.status),
  );
  const delivered = s.orders
    .filter((order) => order.shopId === shopId && order.status === "delivered")
    .slice(-20)
    .reverse();
  return [...active, ...delivered].map(cloneOrder);
}

export async function markOrderDelivered(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status === "delivered") return cloneOrder(order);
  if (order.status !== "accepted") {
    throw new Error(`Invalid order transition: ${order.status} → delivered`);
  }
  order.status = "delivered";
  order.deliveredAt = new Date().toISOString();
  touchOrder(order);
  return cloneOrder(order);
}

export async function recordOrderPayment(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "accepted" && order.status !== "delivered") {
    throw new Error(`Order cannot record payment in status: ${order.status}`);
  }
  if ((order.paymentStatus ?? "pending") === "paid") return cloneOrder(order);
  if (order.paymentMode === "udhaar") {
    if (order.udhaarStatus !== "approved") {
      throw new Error("Udhaar must be approved before recording payment");
    }
    insertKhataEntry(
      _db,
      {
        customerId: order.customerId,
        orderId: order.id,
        amount: order.total ?? 0,
        note: "Order payment received",
      },
      "payment",
    );
  }
  order.paymentStatus = "paid";
  order.paymentRecordedAt = new Date().toISOString();
  touchOrder(order);
  return cloneOrder(order);
}

export async function approveOrderUdhaar(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "accepted") {
    throw new Error(`Order cannot approve udhaar in status: ${order.status}`);
  }
  if (order.paymentMode !== "udhaar") throw new Error("Order is not an udhaar order");
  if (order.udhaarStatus === "approved") return cloneOrder(order);
  if (order.udhaarStatus === "rejected") {
    throw new Error("Rejected udhaar order cannot be approved");
  }
  insertKhataEntry(
    _db,
    {
      customerId: order.customerId,
      orderId: order.id,
      amount: order.total ?? 0,
      note: "Udhaar order",
    },
    "udhaar",
  );
  order.udhaarStatus = "approved";
  order.paymentStatus = "udhaar";
  order.paymentRecordedAt = new Date().toISOString();
  touchOrder(order);
  return cloneOrder(order);
}

export async function rejectOrderUdhaar(_db, orderId) {
  const order = state().orders.find((row) => row.id === orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "accepted") {
    throw new Error(`Order cannot reject udhaar in status: ${order.status}`);
  }
  if (order.paymentMode !== "udhaar") throw new Error("Order is not an udhaar order");
  if (order.udhaarStatus === "rejected") return cloneOrder(order);
  if (order.udhaarStatus === "approved") {
    throw new Error("Approved udhaar cannot be rejected");
  }
  order.udhaarStatus = "rejected";
  touchOrder(order);
  return cloneOrder(order);
}

function normalizeStubItemName(name) {
  return name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:'"“”‘’()\-–—]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stubItemKey(name, unit) {
  return `${normalizeStubItemName(name)}|${(unit ?? "").trim().toLowerCase()}`;
}

export async function addItemsToConfirmedOrder(_db, input) {
  const order = state().orders.find((row) => row.id === input.orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "confirmed") {
    throw new Error(`Order is no longer awaiting pricing (status: ${order.status})`);
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("Cannot add an empty item list");
  }
  const additions = [];
  for (const addition of input.items) {
    const key = stubItemKey(addition.name, addition.unit);
    if (addition.quantity !== null) {
      const existingMatch = order.items.find(
        (item) => stubItemKey(item.name, item.unit) === key && item.quantity !== null,
      );
      if (existingMatch) {
        existingMatch.quantity =
          Math.round((existingMatch.quantity + addition.quantity) * 100) / 100;
        continue;
      }
      const pendingMatch = additions.find(
        (item) => stubItemKey(item.name, item.unit) === key && item.quantity !== null,
      );
      if (pendingMatch) {
        pendingMatch.quantity =
          Math.round((pendingMatch.quantity + addition.quantity) * 100) / 100;
        continue;
      }
    }
    additions.push({ ...addition });
  }
  if (order.items.length + additions.length > 25) {
    throw new Error("Order item limit exceeded");
  }
  for (const addition of additions) {
    order.items.push({
      id: nextId("item"),
      orderId: order.id,
      name: addition.name,
      quantity: addition.quantity,
      unit: addition.unit,
      unitPrice: null,
      available: null,
      note: addition.note,
      substitute: addition.substitute ?? null,
    });
  }
  touchOrder(order);
  return cloneOrder(order);
}
