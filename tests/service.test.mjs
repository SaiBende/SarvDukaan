import test from "node:test";
import assert from "node:assert/strict";

process.env.SHOPKEEPER_PHONE = "whatsapp:+919900000001";
process.env.TWILIO_WHATSAPP_NUMBER = "whatsapp:+14155238886";
process.env.TWILIO_ACCOUNT_SID = "ACtest";
process.env.TWILIO_AUTH_TOKEN = "test-token";
process.env.SARVAM_API_KEY = "test-key";
process.env.SHOP_NAME = "Test Kirana";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-secret";

const { processInboundWhatsAppMessage } = await import("@/lib/orders/service");
const { orderRef } = await import("@/lib/orders/guards");
const { MAX_INBOUND_TEXT_LENGTH, MAX_KHATA_REMINDERS_PER_BATCH } = await import(
  "@/lib/orders/limits"
);
const { OrderTooManyItemsError } = await import("@/lib/orders/schemas");

const CUSTOMER = "whatsapp:+919876543210";
const CUSTOMER_E164 = "+919876543210";
const OTHER = "whatsapp:+919812345678";
const OTHER_E164 = "+919812345678";
const THIRD = "whatsapp:+919900003210";
const THIRD_E164 = "+919900003210";
const SHOPKEEPER = "whatsapp:+919900000001";
const SHOPKEEPER_E164 = "+919900000001";

const ITEMS = [
  { name: "atta", quantity: 2, unit: "kg", note: null },
  { name: "Parle-G", quantity: 1, unit: "packet", note: null },
];

function draft(overrides = {}) {
  return {
    items: structuredClone(ITEMS),
    unclear: [],
    deliveryAddress: null,
    paymentMode: null,
    deliveryTime: null,
    ...overrides,
  };
}

function fullOrder(overrides = {}) {
  return draft({
    deliveryAddress: "12 MG Road, Pune 411001",
    paymentMode: "cash",
    ...overrides,
  });
}

function makeItems(count) {
  return Array.from({ length: count }, (_, index) => ({
    name: `product${index + 1}`,
    quantity: 1,
    unit: "kg",
    note: null,
  }));
}

function pricingResponse(total = 170, deliveryCharge = 20) {
  return {
    items: [
      {
        position: 0,
        available: true,
        unitPrice: 60,
        note: null,
        substitute: null,
      },
      {
        position: 1,
        available: true,
        unitPrice: 30,
        note: null,
        substitute: null,
      },
    ],
    deliveryCharge,
    total,
    unclear: [],
  };
}

function substitutionPricingResponse() {
  return {
    items: [
      {
        position: 0,
        available: false,
        unitPrice: null,
        note: null,
        substitute: "Britannia atta",
      },
      {
        position: 1,
        available: true,
        unitPrice: 30,
        note: null,
        substitute: null,
      },
    ],
    deliveryCharge: 20,
    total: 50,
    unclear: [],
  };
}

function reset({ extractions = [], pricing = [] } = {}) {
  globalThis.__m2 = {
    idCounter: 1,
    clock: 0,
    nowMs: 1_700_000_000_000,
    recentWebhookCount: 0,
    shops: [],
    customers: [],
    orders: [],
    khataEntries: [],
    sent: [],
    extractionCalls: [],
    pricingCalls: [],
    downloadCalls: [],
    transcriptionCalls: [],
    ttsCalls: [],
    translateCalls: [],
    transliterateCalls: [],
    identifyCalls: [],
    visionCalls: [],
    uploadCalls: [],
    extractionQueue: [...extractions],
    pricingQueue: [...pricing],
    transcriptionQueue: [],
    visionQueue: [],
    translateQueue: [],
    transliterateQueue: [],
    ttsQueue: [],
    uploadQueue: [],
    downloadError: null,
    visionError: null,
    ttsError: null,
    translateError: null,
    transliterateError: null,
    uploadError: null,
    failSendTo: null,
    lockCalls: [],
    lockQueues: {},
  };
}

let messageCounter = 0;
async function send(overrides = {}) {
  const message = {
    messageSid: `SM-TEST-${++messageCounter}`,
    from: CUSTOMER,
    profileName: "Ravi",
    body: "",
    media: [],
    ...overrides,
  };
  await processInboundWhatsAppMessage(message, {});
  return globalThis.__m2;
}

function customerMessages(state) {
  return state.sent.filter((message) => message.to === CUSTOMER_E164).map((message) => message.body);
}

function shopMessages(state) {
  return state.sent
    .filter((message) => message.to === SHOPKEEPER_E164)
    .map((message) => message.body);
}

function lastCustomer(state) {
  return customerMessages(state).at(-1) ?? "";
}

function lastShop(state) {
  return shopMessages(state).at(-1) ?? "";
}

function messagesTo(state, phone) {
  return state.sent.filter((message) => message.to === phone);
}

// Creates a customer through a real khata query, then seeds khata entries.
async function seedKhataCustomer({
  from = CUSTOMER,
  phone = CUSTOMER_E164,
  profileName = "Ravi",
  body = "mera khata kitna hai",
  entries = [],
} = {}) {
  const state = await send({ from, profileName, body });
  const customer = state.customers.find((row) => row.phone === phone);
  assert.ok(customer, `customer ${phone} was not created`);
  for (const entry of entries) {
    state.khataEntries.push({
      id: `khata-seed-${state.khataEntries.length + 1}-${phone}`,
      customerId: customer.id,
      orderId: entry.orderId ?? null,
      amount: entry.amount,
      type: entry.type,
      note: entry.note ?? null,
      createdAt:
        entry.createdAt ??
        new Date(state.nowMs + state.khataEntries.length * 60_000).toISOString(),
    });
  }
  return customer;
}

function clearOutbound(state) {
  state.sent.length = 0;
  state.extractionCalls.length = 0;
  state.pricingCalls.length = 0;
  state.ttsCalls.length = 0;
  state.translateCalls.length = 0;
  state.transliterateCalls.length = 0;
  state.uploadCalls.length = 0;
}

async function orderToAccepted({ paymentMode = "cash", extraExtractions = [], extraPricing = [] } = {}) {
  reset({
    extractions: [fullOrder({ paymentMode }), ...extraExtractions],
    pricing: [pricingResponse(), ...extraPricing],
  });
  let state = await send({
    body:
      paymentMode === "udhaar"
        ? "2 kg atta aur 1 Parle-G, 12 MG Road Pune, udhaar mein"
        : "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD",
  });
  assert.equal(state.orders[0].status, "confirmed");
  state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
  assert.equal(state.orders[0].status, "priced");
  state = await send({ body: "haan" });
  assert.equal(state.orders[0].status, "accepted");
  return { state, ref: orderRef(state.orders[0].id) };
}

console.info = () => {};
console.warn = () => {};
console.error = () => {};

test("service scenarios", async (t) => {
  await t.test("cash order: deliver and payment commands are recorded and idempotent", async () => {
    reset({ extractions: [fullOrder()], pricing: [pricingResponse()] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders.length, 1);
    assert.equal(state.orders[0].status, "confirmed");
    const ref = orderRef(state.orders[0].id);

    state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
    assert.equal(state.orders[0].status, "priced");
    state = await send({ body: "haan" });
    assert.equal(state.orders[0].status, "accepted");
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.equal(state.orders[0].udhaarStatus, null);

    const customersBeforeUdhaarAttempt = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `approve #${ref}` });
    assert.equal(state.orders[0].status, "accepted");
    assert.match(lastShop(state), /udhaar approval pending nahi/i);
    assert.equal(customerMessages(state).length, customersBeforeUdhaarAttempt);

    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "delivered");
    assert.ok(state.orders[0].deliveredAt);
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.equal(customerMessages(state).length, customersBeforeUdhaarAttempt + 1);
    assert.match(lastCustomer(state), new RegExp(`#${ref}`));
    assert.match(lastCustomer(state), /deliver/i);
    assert.match(lastShop(state), /delivered mark/i);

    // Repeating the delivery command acknowledges without re-notifying the customer.
    const customersBeforeRepeat = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "delivered");
    assert.equal(customerMessages(state).length, customersBeforeRepeat);
    assert.match(lastShop(state), /delivered mark/i);

    state = await send({ from: SHOPKEEPER, body: `payment received #${ref}` });
    assert.equal(state.orders[0].paymentStatus, "paid");
    assert.ok(state.orders[0].paymentRecordedAt);
    assert.match(lastCustomer(state), /Payment record/i);
    assert.match(lastCustomer(state), /170/);
    assert.match(lastCustomer(state), new RegExp(`#${ref}`));
    assert.match(lastShop(state), /Payment record/i);

    const customersBeforePaidRepeat = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `paid #${ref}` });
    assert.equal(state.orders[0].paymentStatus, "paid");
    assert.equal(customerMessages(state).length, customersBeforePaidRepeat);
    assert.match(lastShop(state), /Payment record/i);
  });

  await t.test("udhaar order: approval posts khata, balance query works, payment clears khata", async () => {
    const { state: initial, ref } = await orderToAccepted({ paymentMode: "udhaar" });
    let state = initial;
    assert.equal(state.orders[0].paymentMode, "udhaar");
    assert.equal(state.orders[0].udhaarStatus, "pending");
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.match(lastCustomer(state), /approval|intezaar/i);
    assert.match(lastShop(state), new RegExp(`approve #${ref}`));
    assert.match(lastShop(state), new RegExp(`reject #${ref}`));
    assert.equal(state.khataEntries.length, 0);

    // Delivery and payment are blocked until the shopkeeper approves udhaar.
    const customersBeforeBlocked = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "accepted");
    assert.equal(customerMessages(state).length, customersBeforeBlocked);
    assert.match(lastShop(state), new RegExp(`approve #${ref}`));

    state = await send({ from: SHOPKEEPER, body: `paid #${ref}` });
    assert.equal(state.orders[0].status, "accepted");
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.match(lastShop(state), new RegExp(`approve #${ref}`));

    state = await send({ from: SHOPKEEPER, body: `approve #${ref}` });
    assert.equal(state.orders[0].udhaarStatus, "approved");
    assert.equal(state.orders[0].paymentStatus, "udhaar");
    assert.equal(state.khataEntries.length, 1);
    assert.equal(state.khataEntries[0].type, "udhaar");
    assert.equal(state.khataEntries[0].amount, 170);
    assert.match(lastCustomer(state), /khate|khata/i);
    assert.match(lastCustomer(state), /170/);
    assert.match(lastShop(state), /Udhaar approve/i);
    assert.match(lastShop(state), /170/);

    // Repeat approval is rejected without writing a duplicate khata entry.
    const customersBeforeRepeatApprove = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `approve #${ref}` });
    assert.equal(state.khataEntries.length, 1);
    assert.equal(customerMessages(state).length, customersBeforeRepeatApprove);
    assert.match(lastShop(state), /pending nahi/i);

    const extractionsBeforeKhata = state.extractionCalls.length;
    state = await send({ body: "mera khata kitna hai" });
    assert.equal(state.extractionCalls.length, extractionsBeforeKhata);
    assert.match(lastCustomer(state), /khata balance/i);
    assert.match(lastCustomer(state), /170/);

    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "delivered");
    assert.match(lastCustomer(state), /deliver/i);

    state = await send({ from: SHOPKEEPER, body: `paid #${ref}` });
    assert.equal(state.orders[0].paymentStatus, "paid");
    assert.equal(state.khataEntries.length, 2);
    assert.equal(state.khataEntries[1].type, "payment");
    assert.match(lastCustomer(state), /Payment record/i);
    assert.match(lastShop(state), /Payment record/i);

    state = await send({ body: "khata" });
    assert.match(lastCustomer(state), /khata balance/i);
    assert.match(lastCustomer(state), /0/);

    state = await send({ body: "mera khata kitna hai" });
    assert.equal(state.extractionCalls.length, extractionsBeforeKhata);
    assert.match(lastCustomer(state), /khata balance/i);
    assert.match(lastCustomer(state), /0/);
  });

  await t.test("udhaar rejection blocks delivery until the customer chooses COD/UPI", async () => {
    reset({
      extractions: [
        fullOrder({ paymentMode: "udhaar" }),
        draft({
          items: [],
          deliveryAddress: null,
          paymentMode: "cash",
          deliveryTime: null,
        }),
      ],
      pricing: [pricingResponse()],
    });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, udhaar" });
    state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
    state = await send({ body: "haan" });
    const ref = orderRef(state.orders[0].id);

    state = await send({ from: SHOPKEEPER, body: `reject #${ref}` });
    assert.equal(state.orders[0].udhaarStatus, "rejected");
    assert.equal(state.orders[0].status, "accepted");
    assert.match(lastCustomer(state), /approve nahi/i);
    assert.match(lastCustomer(state), /COD/);
    assert.match(lastCustomer(state), /UPI/);
    assert.match(lastShop(state), /reject kar diya/i);

    // Bare "khata"/"udhaar" after rejection should not be answered as a khata
    // balance query; the customer still needs to choose COD or UPI. Explicit
    // balance questions keep working without a model call.
    const extractionsBeforeRejectedQueries = state.extractionCalls.length;
    state = await send({ body: "khata" });
    assert.equal(state.orders[0].udhaarStatus, "rejected");
    assert.equal(state.extractionCalls.length, extractionsBeforeRejectedQueries);
    assert.match(lastCustomer(state), /approve nahi/i);
    assert.match(lastCustomer(state), /COD/);
    assert.match(lastCustomer(state), /UPI/);
    state = await send({ body: "udhaar" });
    assert.equal(state.extractionCalls.length, extractionsBeforeRejectedQueries);
    assert.match(lastCustomer(state), /approve nahi/i);
    state = await send({ body: "mera khata kitna hai" });
    assert.equal(state.extractionCalls.length, extractionsBeforeRejectedQueries);
    assert.match(lastCustomer(state), /khata balance/i);

    // An already-rejected udhaar order cannot be approved later.
    state = await send({ from: SHOPKEEPER, body: `approve #${ref}` });
    assert.equal(state.orders[0].udhaarStatus, "rejected");
    assert.equal(state.khataEntries.length, 0);
    assert.match(lastShop(state), /reject ho chuka hai/i);

    const customersBeforeBlocked = customerMessages(state).length;
    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "accepted");
    assert.equal(customerMessages(state).length, customersBeforeBlocked);
    assert.match(lastShop(state), /reject ho chuka hai/i);

    state = await send({ from: SHOPKEEPER, body: `paid #${ref}` });
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.match(lastShop(state), /reject ho chuka hai/i);

    state = await send({ body: "COD" });
    assert.equal(state.orders[0].paymentMode, "cash");
    assert.equal(state.orders[0].udhaarStatus, null);
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.equal(state.extractionCalls.length, 2);
    assert.equal(state.extractionCalls[1].previousCheckout.paymentMode, "udhaar");
    assert.match(lastCustomer(state), /COD/);
    assert.match(lastShop(state), /COD/);

    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "delivered");
    assert.match(lastCustomer(state), /deliver/i);
  });

  await t.test("switching an approved udhaar order to UPI removes its khata charge", async () => {
    reset({
      extractions: [
        fullOrder({ paymentMode: "udhaar" }),
        draft({
          items: [],
          deliveryAddress: null,
          paymentMode: "upi",
          deliveryTime: null,
        }),
      ],
      pricing: [pricingResponse()],
    });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, udhaar" });
    state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
    state = await send({ body: "haan" });
    const ref = orderRef(state.orders[0].id);
    state = await send({ from: SHOPKEEPER, body: `approve #${ref}` });
    assert.equal(state.khataEntries.length, 1);

    state = await send({ body: "payment UPI kar do" });
    assert.equal(state.orders[0].paymentMode, "upi");
    assert.equal(state.orders[0].udhaarStatus, null);
    assert.equal(state.orders[0].paymentStatus, "pending");
    assert.equal(state.khataEntries.length, 0);
    assert.match(lastCustomer(state), /UPI/);
    assert.match(lastShop(state), /UPI/);
    assert.doesNotMatch(lastShop(state), new RegExp(`approve #${ref}`));

    state = await send({ body: "mera khata kitna hai" });
    assert.match(lastCustomer(state), /khata balance/i);
    assert.match(lastCustomer(state), /0/);
  });

  await t.test("confirmed order: new items merge, checkout updates, 25-item cap and explicit new order", async () => {
    reset({
      extractions: [
        fullOrder(),
        draft({
          items: [
            { name: "Atta", quantity: 1, unit: "kg", note: null },
            { name: "doodh", quantity: 1, unit: "litre", note: null },
          ],
          deliveryAddress: null,
          paymentMode: "upi",
          deliveryTime: null,
        }),
      ],
    });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders.length, 1);
    assert.equal(state.orders[0].status, "confirmed");

    state = await send({ body: "1 kg atta aur 1 litre doodh, UPI" });
    assert.equal(state.orders.length, 1);
    assert.deepEqual(
      state.orders[0].items.map((item) => [item.name, item.quantity, item.unit]),
      [
        ["atta", 3, "kg"],
        ["Parle-G", 1, "packet"],
        ["doodh", 1, "litre"],
      ],
    );
    assert.equal(state.orders[0].paymentMode, "upi");
    assert.equal(state.orders[0].deliveryAddress, "12 MG Road, Pune 411001");
    assert.equal(state.extractionCalls[1].previousCheckout.paymentMode, "cash");
    assert.match(lastCustomer(state), /items add/i);
    assert.match(lastCustomer(state), /UPI/);
    assert.match(lastShop(state), /doodh/);
    assert.match(lastShop(state), /UPI/);

    // Adding items to a full 25-item order is blocked, but increasing an
    // existing line's quantity still works because no new line is needed.
    reset({
      extractions: [
        fullOrder({ items: makeItems(25) }),
        draft({
          items: [{ name: "mirchi", quantity: 1, unit: "kg", note: null }],
          deliveryAddress: null,
          paymentMode: null,
        }),
        draft({
          items: [{ name: "product1", quantity: 1, unit: "kg", note: null }],
          deliveryAddress: null,
          paymentMode: null,
        }),
      ],
    });
    state = await send({ body: "25 items order, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.orders[0].items.length, 25);
    const shopCountBeforeCap = shopMessages(state).length;

    state = await send({ body: "1 kg mirchi bhej do" });
    assert.equal(state.orders[0].items.length, 25);
    assert.equal(shopMessages(state).length, shopCountBeforeCap);
    assert.match(lastCustomer(state), /25/);
    assert.match(lastCustomer(state), /items/i);

    state = await send({ body: "1 kg extra product1 bhej do" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.orders[0].items.length, 25);
    assert.equal(state.orders[0].items[0].quantity, 2);
    assert.match(lastCustomer(state), /items add/i);
    assert.equal(shopMessages(state).length, shopCountBeforeCap + 1);

    // Explicit "new order" starts a separate order using saved checkout defaults.
    reset({
      extractions: [
        fullOrder(),
        draft({
          items: [{ name: "doodh", quantity: 1, unit: "litre", note: null }],
          deliveryAddress: null,
          paymentMode: null,
        }),
      ],
    });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.customers[0].address, "12 MG Road, Pune 411001");
    state = await send({ body: "1 litre doodh bhej do, naya order" });
    assert.equal(state.orders.length, 2);
    assert.equal(state.orders[1].status, "confirmed");
    assert.deepEqual(
      state.orders[1].items.map((item) => [item.name, item.quantity, item.unit]),
      [["doodh", 1, "litre"]],
    );
    assert.equal(state.orders[1].deliveryAddress, "12 MG Road, Pune 411001");
    assert.equal(state.orders[1].paymentMode, "cash");
    assert.equal(state.orders[0].items.length, 2);
  });

  await t.test("item guards block confirmation and model questions are localised", async () => {
    reset({
      extractions: [
        draft({
          items: [
            { name: "saman", quantity: 2, unit: "kg", note: null },
            { name: "atta", quantity: 200, unit: "kg", note: null },
          ],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
        draft({
          items: [{ name: "atta", quantity: 2, unit: "kg", note: null }],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
      ],
    });
    let state = await send({ body: "2 kg saman aur 200 kg atta, 12 MG Road Pune, COD" });
    assert.equal(state.orders.length, 1);
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.orders[0].pendingQuestions.length, 2);
    assert.ok(state.orders[0].pendingQuestions.some((question) => /saman/.test(question)));
    assert.ok(
      state.orders[0].pendingQuestions.some(
        (question) => /200 kg/.test(question) && /bahut zyada/i.test(question),
      ),
    );
    assert.equal(shopMessages(state).length, 0);
    assert.match(lastCustomer(state), /saman/);
    assert.match(lastCustomer(state), /200 kg/);

    state = await send({ body: "2 kg atta, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.orders[0].pendingQuestions.length, 0);
    assert.equal(shopMessages(state).length, 1);
    assert.equal(state.extractionCalls[1].previousItems.length, 2);
    assert.equal(state.extractionCalls[1].previousQuestions.length, 2);

    // English model question for a Hindi customer is replaced with Hindi copy.
    reset({
      extractions: [
        draft({
          items: [{ name: "atta", quantity: 2, unit: null, note: null }],
          unclear: ["How much atta do you want?"],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
      ],
    });
    state = await send({ body: "2 किलो आटा चाहिए, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.orders[0].pendingQuestions.length, 1);
    assert.doesNotMatch(state.orders[0].pendingQuestions[0], /How much/);
    assert.match(state.orders[0].pendingQuestions[0], /[\u0900-\u097F]/);
    assert.doesNotMatch(lastCustomer(state), /How much/);

    // Devanagari model question for a Hinglish customer is replaced too.
    reset({
      extractions: [
        draft({
          items: [{ name: "atta", quantity: 2, unit: null, note: null }],
          unclear: ["आटा कितना चाहिए?"],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
      ],
    });
    state = await send({ body: "2 kg atta chahiye, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.orders[0].pendingQuestions.length, 1);
    assert.doesNotMatch(state.orders[0].pendingQuestions[0], /[\u0900-\u097F]/);
    assert.match(state.orders[0].pendingQuestions[0], /unclear/i);
    assert.doesNotMatch(lastCustomer(state), /[\u0900-\u097F]/);
  });

  await t.test("stored language separates Hinglish from Devanagari Hindi", async () => {
    reset({ extractions: [fullOrder(), fullOrder()] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.customers[0].language, "hi-Latn-IN");
    assert.equal(state.shops[0].language, "hi-Latn-IN");

    state = await send({ body: "thanks" });
    assert.equal(state.customers[0].language, "hi-Latn-IN");
    assert.match(lastCustomer(state), /shopkeeper/i);

    reset({ extractions: [fullOrder()] });
    state = await send({ body: "2 किलो आटा और 1 पारले-जी, 12 MG Road Pune, COD" });
    assert.equal(state.customers[0].language, "hi-IN");
    assert.match(lastCustomer(state), /[\u0900-\u097F]/);
    assert.equal(state.extractionCalls.length, 1);

    reset({ extractions: [fullOrder()] });
    state = await send({ body: "मला 2 किलो आटा पाहिजे, 12 MG Road Pune, COD" });
    assert.equal(state.customers[0].language, "mr-IN");
    assert.match(lastCustomer(state), /[\u0900-\u097F]/);
  });

  await t.test("limits, profile-name sanitisation and khata intent edge cases", async () => {
    reset({ extractions: [fullOrder()] });
    let state = await send({
      profileName: "  Ravi\u0001  ",
      body:
        "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD " +
        "x".repeat(MAX_INBOUND_TEXT_LENGTH + 500),
    });
    assert.equal(state.extractionCalls[0].text.length, MAX_INBOUND_TEXT_LENGTH);
    assert.match(lastShop(state), /Customer: Ravi \(/);
    assert.equal(lastShop(state).includes("\u0001"), false);

    reset({ extractions: [] });
    state = await send({ body: "mera khata kitna hai" });
    assert.equal(state.extractionCalls.length, 0);
    assert.match(lastCustomer(state), /khata balance/i);
    assert.match(lastCustomer(state), /0/);

    // A bare "khata" reply to the payment prompt is a payment choice, not a
    // balance query.
    reset({
      extractions: [
        draft({
          items: structuredClone(ITEMS),
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: null,
        }),
        draft({
          items: structuredClone(ITEMS),
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "udhaar",
        }),
      ],
    });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune" });
    assert.equal(state.orders[0].status, "draft");
    state = await send({ body: "khata" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.orders[0].paymentMode, "udhaar");
    assert.equal(state.extractionCalls.length, 2);
    assert.doesNotMatch(lastCustomer(state), /khata balance/i);

    // An explicit balance question during that draft is answered without
    // calling the model and leaves the draft untouched.
    reset({
      extractions: [
        draft({
          items: structuredClone(ITEMS),
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: null,
        }),
      ],
    });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune" });
    assert.equal(state.orders[0].status, "draft");
    const customerCountBeforeQuery = customerMessages(state).length;
    state = await send({ body: "mera khata kitna hai" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.extractionCalls.length, 1);
    assert.equal(customerMessages(state).length, customerCountBeforeQuery + 1);
    assert.match(lastCustomer(state), /khata balance/i);
  });

  await t.test("shopkeeper commands on unaccepted or unknown orders do not notify the customer", async () => {
    reset({ extractions: [fullOrder()] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    const ref = orderRef(state.orders[0].id);
    const customersBefore = customerMessages(state).length;

    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(customerMessages(state).length, customersBefore);
    assert.match(lastShop(state), /accepted order/i);

    state = await send({ from: SHOPKEEPER, body: "delivered #ZZZZZZ" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(customerMessages(state).length, customersBefore);
    assert.match(lastShop(state), /pending order nahi/i);

    state = await send({ from: SHOPKEEPER, body: "delivered" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(customerMessages(state).length, customersBefore);
    assert.match(lastShop(state), /pending order nahi/i);
  });

  await t.test("post-delivery status query reads the latest order without calling the model", async () => {
    const { state: initial, ref } = await orderToAccepted();
    let state = initial;
    state = await send({ from: SHOPKEEPER, body: `delivered #${ref}` });
    assert.equal(state.orders[0].status, "delivered");
    const extractionsBefore = state.extractionCalls.length;
    state = await send({ body: "order status" });
    assert.equal(state.extractionCalls.length, extractionsBefore);
    assert.match(lastCustomer(state), /Delivered/i);
    assert.match(lastCustomer(state), new RegExp(`#${ref}`));

    reset({ extractions: [] });
    state = await send({ body: "order status" });
    assert.equal(state.extractionCalls.length, 0);
    assert.match(lastCustomer(state), /order/i);
  });

  await t.test("more than 25 extracted items gets the friendly order limit reply", async () => {
    reset({ extractions: [new OrderTooManyItemsError(26, 25)] });
    const state = await send({ body: "26 items ka order bhej do" });
    assert.equal(state.orders.length, 0);
    assert.equal(state.extractionCalls.length, 1);
    assert.match(lastCustomer(state), /25/);
    assert.match(lastCustomer(state), /items/i);
    assert.doesNotMatch(lastCustomer(state), /technical/i);
  });

  await t.test("voice replies use Bulbul OGG/Opus, optional transliteration and text fallback", async () => {
    // By default Hinglish voice replies skip Mayura transliteration to save a
    // Sarvam call per reply; Bulbul receives the original Hinglish text.
    reset({ extractions: [fullOrder()] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.transliterateCalls.length, 0);
    assert.ok(
      state.ttsCalls.some(
        (call) =>
          call.languageCode === "hi-IN" &&
          call.speaker === "ritu_hi_customer" &&
          call.outputCodec === "opus" &&
          /confirm ho gaya/i.test(call.text),
      ),
    );
    assert.ok(state.uploadCalls.length >= 1);

    // Opting in restores Mayura transliteration before Bulbul synthesises.
    const previousTransliteration = process.env.VOICE_TRANSLITERATION_ENABLED;
    process.env.VOICE_TRANSLITERATION_ENABLED = "true";
    try {
      reset({ extractions: [fullOrder()] });
      globalThis.__m2.transliterateQueue = ["आपका ऑर्डर कन्फर्म हो गया है"];
      state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
      assert.equal(state.orders[0].status, "confirmed");
      assert.ok(state.transliterateCalls.length >= 1);
      assert.deepEqual(
        {
          source: state.transliterateCalls[0].sourceLanguage,
          target: state.transliterateCalls[0].targetLanguage,
        },
        { source: "en-IN", target: "hi-IN" },
      );
      assert.ok(
        state.ttsCalls.some((call) => call.text === "आपका ऑर्डर कन्फर्म हो गया है"),
      );
    } finally {
      if (previousTransliteration === undefined) {
        delete process.env.VOICE_TRANSLITERATION_ENABLED;
      } else {
        process.env.VOICE_TRANSLITERATION_ENABLED = previousTransliteration;
      }
    }

    reset({ extractions: [fullOrder()] });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.ok(state.uploadCalls.length >= 1);
    assert.ok(
      state.uploadCalls.every(
        (call) =>
          call.contentType === "audio/ogg" &&
          call.path.startsWith("voice-replies/"),
      ),
    );
    const customerVoice = state.sent.find(
      (message) => message.to === CUSTOMER_E164 && message.mediaUrl,
    );
    const shopVoice = state.sent.find(
      (message) => message.to === SHOPKEEPER_E164 && message.mediaUrl,
    );
    assert.ok(customerVoice);
    assert.ok(shopVoice);
    assert.match(customerVoice.mediaUrl, /^https:\/\/storage\.test\/voice-replies\//);

    // TTS/storage failure degrades to text without failing the order flow.
    reset({ extractions: [fullOrder()] });
    globalThis.__m2.ttsError = new Error("tts unavailable");
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.ok(state.ttsCalls.length > 0);
    assert.equal(state.uploadCalls.length, 0);
    assert.equal(state.sent.some((message) => message.mediaUrl), false);
    assert.match(lastCustomer(state), /confirm ho gaya/i);

    // Explicit opt-out keeps replies text-only.
    const previous = process.env.VOICE_REPLIES_ENABLED;
    process.env.VOICE_REPLIES_ENABLED = "false";
    try {
      reset({ extractions: [fullOrder()] });
      state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
      assert.equal(state.ttsCalls.length, 0);
      assert.equal(state.sent.some((message) => message.mediaUrl), false);
    } finally {
      if (previous === undefined) delete process.env.VOICE_REPLIES_ENABLED;
      else process.env.VOICE_REPLIES_ENABLED = previous;
    }
  });

  await t.test("Mayura translates model clarifying questions to the customer language", async () => {
    reset({
      extractions: [
        draft({
          items: [{ name: "atta", quantity: 2, unit: null, note: null }],
          unclear: ["How much atta do you want?"],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
      ],
    });
    globalThis.__m2.translateQueue = ["आटा कितना चाहिए?"];
    const state = await send({ body: "2 किलो आटा चाहिए, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.translateCalls.length, 1);
    assert.deepEqual(
      {
        source: state.translateCalls[0].sourceLanguage,
        target: state.translateCalls[0].targetLanguage,
      },
      { source: "auto", target: "hi-IN" },
    );
    assert.equal(state.orders[0].pendingQuestions[0], "आटा कितना चाहिए?");
    assert.match(lastCustomer(state), /आटा कितना चाहिए/);
    assert.doesNotMatch(lastCustomer(state), /How much/);
  });

  await t.test("photo orders use Sarvam Vision and feed extracted text into extraction", async () => {
    reset({ extractions: [fullOrder()] });
    globalThis.__m2.visionQueue = [
      { jobId: "job-1", status: "completed", text: "2 kg atta\n1 Parle-G" },
    ];
    let state = await send({
      body: "",
      media: [
        { url: "https://api.twilio.com/photo", contentType: "image/jpeg" },
        { url: "https://api.twilio.com/extra", contentType: "application/pdf" },
      ],
    });
    assert.equal(state.orders.length, 1);
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.downloadCalls.length, 1);
    assert.deepEqual(
      {
        contentType: state.downloadCalls[0].contentType,
        filename: state.downloadCalls[0].filename,
      },
      { contentType: "image/jpeg", filename: "whatsapp-order-photo.jpg" },
    );
    assert.equal(state.visionCalls.length, 1);
    assert.equal(state.visionCalls[0].method, "extractDocumentText");
    assert.equal(state.visionCalls[0].input.fileName, "whatsapp-order-photo.jpg");
    assert.equal(state.visionCalls[0].input.language, null);
    assert.equal(state.extractionCalls.length, 1);
    assert.match(state.extractionCalls[0].text, /2 kg atta/);
    assert.match(state.extractionCalls[0].text, /Parle-G/);

    // Vision failure gets a localised retry prompt and leaves orders untouched.
    reset({ extractions: [] });
    globalThis.__m2.visionError = new Error("vision failed");
    state = await send({
      body: "",
      media: [{ url: "https://api.twilio.com/photo", contentType: "image/png" }],
    });
    assert.equal(state.orders.length, 0);
    assert.equal(state.extractionCalls.length, 0);
    assert.match(lastCustomer(state), /photo/i);
    assert.match(lastCustomer(state), /text|voice/i);

    // Non-image attachments still get the friendly unsupported-media reply.
    reset({ extractions: [] });
    state = await send({
      body: "",
      media: [{ url: "https://api.twilio.com/doc", contentType: "application/pdf" }],
    });
    assert.equal(state.downloadCalls.length, 0);
    assert.match(lastCustomer(state), /photo/i);
    assert.match(lastCustomer(state), /text, voice note/i);
  });

  await t.test("shopkeeper photo pricing uses Vision text", async () => {
    reset({ extractions: [fullOrder()], pricing: [] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");
    globalThis.__m2.visionQueue = [
      { jobId: "job-2", status: "completed", text: "Sab hai, total 170" },
    ];
    globalThis.__m2.pricingQueue.push(pricingResponse());
    state = await send({
      from: SHOPKEEPER,
      body: "",
      media: [{ url: "https://api.twilio.com/price", contentType: "image/jpeg" }],
    });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.pricingCalls.length, 1);
    assert.match(state.pricingCalls[0].text, /Sab hai, total 170/);
    assert.equal(state.visionCalls.length, 1);
  });

  await t.test("unavailable item substitutions are stored and shown old → new on bill and speech", async () => {
    reset({
      extractions: [fullOrder()],
      pricing: [substitutionPricingResponse()],
    });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    state = await send({
      from: SHOPKEEPER,
      body: "atta nahi hai, Britannia atta de sakte hain, total 50",
    });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.orders[0].items[0].available, false);
    assert.equal(state.orders[0].items[0].substitute, "Britannia atta");
    assert.match(lastCustomer(state), /atta → Britannia atta/);
    assert.match(lastCustomer(state), /Badlav/i);
    assert.ok(state.ttsCalls.some((call) => /Britannia atta/.test(call.text)));

    // Stored bill replay keeps the substitution.
    const customersBeforeReplay = customerMessages(state).length;
    state = await send({ body: "thanks" });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(customerMessages(state).length, customersBeforeReplay + 1);
    assert.match(lastCustomer(state), /atta → Britannia atta/);

    // Accepting the total accepts the substitution shown on the bill.
    state = await send({ body: "haan" });
    assert.equal(state.orders[0].status, "accepted");
    assert.equal(state.orders[0].items[0].substitute, "Britannia atta");
  });

  await t.test("customer khata history lists recent entries newest first without model calls", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      entries: [
        {
          type: "udhaar",
          amount: 170,
          orderId: "order-ABCDEF",
          createdAt: "2026-12-20T06:00:00.000Z",
        },
        { type: "payment", amount: 50, createdAt: "2026-12-21T06:00:00.000Z" },
      ],
    });
    clearOutbound(globalThis.__m2);
    for (let index = 0; index < 8; index += 1) {
      globalThis.__m2.khataEntries.push({
        id: `khata-extra-${index}`,
        customerId: globalThis.__m2.customers[0].id,
        orderId: null,
        amount: 10 + index,
        type: "udhaar",
        note: null,
        createdAt: `2026-12-${22 + index}T06:00:00.000Z`,
      });
    }
    let state = await send({ body: "mera khata history batao" });
    const history = lastCustomer(state);
    assert.equal(state.extractionCalls.length, 0);
    assert.match(history, /khata history/i);
    assert.match(history, /228/);
    assert.match(history, /29 Dec/);
    assert.match(history, /17/);
    assert.match(history, /purani entries/i);
    assert.doesNotMatch(history, /ABCDEF/);
    assert.equal(
      history.split("\n").filter((line) => line.startsWith("• ")).length,
      8,
    );

    state = await send({ body: "mera khata kitna hai" });
    assert.match(lastCustomer(state), /khata balance/i);
    assert.doesNotMatch(lastCustomer(state), /khata history/i);
    assert.equal(state.extractionCalls.length, 0);

    reset({ extractions: [] });
    state = await send({ body: "mera khata history" });
    assert.match(lastCustomer(state), /koi khata entry nahi/i);
    assert.equal(state.extractionCalls.length, 0);

    // History questions during an open draft do not call the model or change it.
    reset({
      extractions: [
        draft({
          items: structuredClone(ITEMS),
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: null,
        }),
      ],
    });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune" });
    assert.equal(state.orders[0].status, "draft");
    state = await send({ body: "khata history batao" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.extractionCalls.length, 1);
    assert.match(lastCustomer(state), /koi khata entry nahi/i);
  });

  await t.test("shopkeeper khata summary lists outstanding balances and last reminders", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [
        {
          type: "udhaar",
          amount: 170,
          orderId: "order-ONE",
          createdAt: "2026-12-27T06:00:00.000Z",
        },
      ],
    });
    await seedKhataCustomer({
      from: OTHER,
      phone: OTHER_E164,
      profileName: "Sita",
      body: "मेरा खाता कितना है",
      entries: [
        { type: "udhaar", amount: 250 },
        { type: "payment", amount: 100 },
      ],
    });
    await seedKhataCustomer({
      from: THIRD,
      phone: THIRD_E164,
      profileName: "Zero",
      entries: [
        { type: "udhaar", amount: 80 },
        { type: "payment", amount: 80 },
      ],
    });
    const state = globalThis.__m2;
    state.customers.find((row) => row.phone === CUSTOMER_E164).last_khata_reminder_at =
      "2026-12-28T06:00:00.000Z";
    clearOutbound(state);
    const after = await send({ from: SHOPKEEPER, body: "khata summary please" });
    const summary = lastShop(after);
    assert.match(summary, /320/);
    assert.match(summary, /2 customers/i);
    assert.match(summary, /Ravi/);
    assert.match(summary, /Sita/);
    assert.match(summary, /170/);
    assert.match(summary, /150/);
    assert.match(summary, /\+919876543210/);
    assert.match(summary, /28 Dec/);
    assert.match(summary, /reminded/i);
    assert.doesNotMatch(summary, /Zero/);
    assert.doesNotMatch(summary, /900003210/);
    assert.equal(after.pricingCalls.length, 0);
    assert.equal(after.extractionCalls.length, 0);
  });

  await t.test("khata reminder all sends localised voice notes and records timestamps", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [{ type: "udhaar", amount: 170, orderId: "order-ONE" }],
    });
    await seedKhataCustomer({
      from: OTHER,
      phone: OTHER_E164,
      profileName: "Sita",
      body: "मेरा खाता कितना है",
      entries: [
        { type: "udhaar", amount: 250 },
        { type: "payment", amount: 100 },
      ],
    });
    let state = globalThis.__m2;
    clearOutbound(state);
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });

    const raviMessages = messagesTo(state, CUSTOMER_E164);
    const sitaMessages = messagesTo(state, OTHER_E164);
    assert.equal(raviMessages.length, 1);
    assert.equal(sitaMessages.length, 1);
    assert.match(raviMessages[0].body, /Ravi/);
    assert.match(raviMessages[0].body, /Test Kirana/);
    assert.match(raviMessages[0].body, /170/);
    assert.ok(raviMessages[0].mediaUrl);
    assert.match(sitaMessages[0].body, /Sita/);
    assert.match(sitaMessages[0].body, /150/);
    assert.match(sitaMessages[0].body, /[\u0900-\u097F]/);
    assert.ok(sitaMessages[0].mediaUrl);
    assert.ok(state.ttsCalls.length >= 2);
    assert.ok(state.uploadCalls.length >= 2);
    assert.ok(
      state.customers.every(
        (customer) => typeof customer.last_khata_reminder_at === "string",
      ),
    );
    const result = lastShop(state);
    assert.match(result, /sent \(2\)/i);
    assert.match(result, /Ravi/);
    assert.match(result, /Sita/);
    assert.equal(state.pricingCalls.length, 0);
  });

  await t.test("khata reminder targeting handles suffix matches, ambiguity and clear usage", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [{ type: "udhaar", amount: 170 }],
    });
    await seedKhataCustomer({
      from: OTHER,
      phone: OTHER_E164,
      profileName: "Sita",
      body: "मेरा खाता कितना है",
      entries: [{ type: "udhaar", amount: 150 }],
    });
    await seedKhataCustomer({
      from: THIRD,
      phone: THIRD_E164,
      profileName: "Meena",
      entries: [{ type: "udhaar", amount: 80 }],
    });
    let state = globalThis.__m2;
    clearOutbound(state);

    // 3210 matches both Ravi (+91...3210) and Meena (+91...3210).
    state = await send({ from: SHOPKEEPER, body: "remind khata 3210 please" });
    assert.match(lastShop(state), /more than one customer/i);
    assert.equal(messagesTo(state, CUSTOMER_E164).length, 0);
    assert.equal(messagesTo(state, OTHER_E164).length, 0);
    assert.equal(messagesTo(state, THIRD_E164).length, 0);
    assert.equal(
      state.customers.every((row) => !row.last_khata_reminder_at),
      true,
    );

    // A unique suffix targets only Sita.
    state = await send({ from: SHOPKEEPER, body: "remind khata 5678 please" });
    assert.equal(messagesTo(state, OTHER_E164).length, 1);
    assert.equal(messagesTo(state, CUSTOMER_E164).length, 0);
    assert.match(lastShop(state), /sent \(1\)/i);
    assert.match(lastShop(state), /Sita/);
    assert.match(lastShop(state), /150/);
    assert.ok(
      state.customers.find((row) => row.phone === OTHER_E164).last_khata_reminder_at,
    );
    assert.equal(
      state.customers.find((row) => row.phone === CUSTOMER_E164).last_khata_reminder_at,
      null,
    );

    // Unknown suffix: no customer message, clear shopkeeper reply.
    const sitaBeforeUnknown = messagesTo(state, OTHER_E164).length;
    state = await send({ from: SHOPKEEPER, body: "remind khata 0000 please" });
    assert.match(lastShop(state), /couldn't find an outstanding khata balance/i);
    assert.equal(messagesTo(state, OTHER_E164).length, sitaBeforeUnknown);

    // Missing target -> usage hint.
    state = await send({ from: SHOPKEEPER, body: "remind khata" });
    assert.match(lastShop(state), /remind khata all/i);

    // All-clear reminder and empty summary.
    reset({ extractions: [] });
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    assert.match(lastShop(state), /no outstanding khata balances/i);
    assert.equal(messagesTo(state, CUSTOMER_E164).length, 0);
    state = await send({ from: SHOPKEEPER, body: "khata summary please" });
    assert.match(lastShop(state), /no customer has an outstanding khata balance/i);
  });

  await t.test("khata reminders isolate failures, fall back to text and cap batches", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [{ type: "udhaar", amount: 170 }],
    });
    await seedKhataCustomer({
      from: OTHER,
      phone: OTHER_E164,
      profileName: "Sita",
      entries: [{ type: "udhaar", amount: 150 }],
    });
    let state = globalThis.__m2;
    clearOutbound(state);

    globalThis.__m2.failSendTo = OTHER_E164;
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    assert.equal(messagesTo(state, CUSTOMER_E164).length, 1);
    assert.equal(messagesTo(state, OTHER_E164).length, 0);
    assert.match(lastShop(state), /sent \(1\)/i);
    assert.match(lastShop(state), /couldn't send 1 reminder/i);
    assert.match(lastShop(state), /1 more customers remain/i);
    assert.ok(
      state.customers.find((row) => row.phone === CUSTOMER_E164).last_khata_reminder_at,
    );
    assert.equal(
      state.customers.find((row) => row.phone === OTHER_E164).last_khata_reminder_at,
      null,
    );
    state.failSendTo = null;

    // Voice failure still sends the text reminder and records it.
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [{ type: "udhaar", amount: 170 }],
    });
    state = globalThis.__m2;
    clearOutbound(state);
    globalThis.__m2.ttsError = new Error("tts down");
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    const raviReminder = messagesTo(state, CUSTOMER_E164)[0];
    assert.ok(raviReminder);
    assert.match(raviReminder.body, /170/);
    assert.equal(raviReminder.mediaUrl, undefined);
    assert.ok(state.customers[0].last_khata_reminder_at);
    assert.match(lastShop(state), /sent \(1\)/i);

    // Batch cap sends a bounded set and leaves the rest for a later command.
    reset({ extractions: [] });
    const total = MAX_KHATA_REMINDERS_PER_BATCH + 1;
    const seeded = [];
    for (let index = 0; index < total; index += 1) {
      const digits = `98765410${String(index).padStart(2, "0")}`;
      const phone = `+91${digits}`;
      await seedKhataCustomer({
        from: `whatsapp:${phone}`,
        phone,
        profileName: `Cust${index}`,
        entries: [{ type: "udhaar", amount: (index + 1) * 100 }],
      });
      seeded.push(phone);
    }
    state = globalThis.__m2;
    clearOutbound(state);
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    const reminded = seeded.filter((phone) => messagesTo(state, phone).length === 1);
    assert.equal(reminded.length, MAX_KHATA_REMINDERS_PER_BATCH);
    const result = lastShop(state);
    assert.match(
      result,
      new RegExp(`sent \\(${MAX_KHATA_REMINDERS_PER_BATCH}\\)`, "i"),
    );
    assert.match(result, /1 more customers remain/i);
    // The lowest balance is left for the next batch.
    assert.equal(messagesTo(state, seeded[0]).length, 0);
    assert.equal(
      state.customers.find((row) => row.phone === seeded[0]).last_khata_reminder_at,
      null,
    );

    // Repeating the command reminds only the remaining never-reminded customer.
    state.nowMs += 60_000;
    clearOutbound(state);
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    assert.equal(messagesTo(state, seeded[0]).length, 1);
    for (const phone of seeded.slice(1)) {
      assert.equal(messagesTo(state, phone).length, 0);
    }
    assert.match(lastShop(state), /sent \(1\)/i);
    assert.doesNotMatch(lastShop(state), /remain/i);
    assert.ok(
      state.customers.find((row) => row.phone === seeded[0]).last_khata_reminder_at,
    );

    // Once everyone has been reminded, the oldest reminders are picked again.
    state.nowMs += 60_000;
    clearOutbound(state);
    state = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    assert.equal(messagesTo(state, seeded[0]).length, 0);
    assert.equal(messagesTo(state, seeded[1]).length, 1);
    assert.match(lastShop(state), /sent \(5\)/i);
    assert.match(lastShop(state), /1 more customers remain/i);
  });

  await t.test("khata reminder remaining includes failures in round-robin batches", async () => {
    reset({ extractions: [] });
    await seedKhataCustomer({
      profileName: "Ravi",
      entries: [{ type: "udhaar", amount: 170 }],
    });
    await seedKhataCustomer({
      from: OTHER,
      phone: OTHER_E164,
      profileName: "Sita",
      body: "मेरा खाता कितना है",
      entries: [{ type: "udhaar", amount: 150 }],
    });
    const state = globalThis.__m2;
    const previousReminder = "2026-12-28T06:00:00.000Z";
    for (const customer of state.customers) {
      customer.last_khata_reminder_at = previousReminder;
    }
    clearOutbound(state);
    state.failSendTo = OTHER_E164;
    const after = await send({ from: SHOPKEEPER, body: "remind khata all please" });
    assert.equal(messagesTo(after, CUSTOMER_E164).length, 1);
    assert.equal(messagesTo(after, OTHER_E164).length, 0);
    assert.match(lastShop(after), /sent \(1\)/i);
    assert.match(lastShop(after), /couldn't send 1 reminder/i);
    assert.match(lastShop(after), /1 more customers remain/i);
    // The failed round-robin target keeps its old timestamp so the next
    // rotation picks it again.
    assert.equal(
      after.customers.find((row) => row.phone === OTHER_E164).last_khata_reminder_at,
      previousReminder,
    );
    assert.notEqual(
      after.customers.find((row) => row.phone === CUSTOMER_E164).last_khata_reminder_at,
      previousReminder,
    );
  });

  await t.test("reprice keeps previous delivery charge and requires correction on mismatch", async () => {
    const repriceSameDelivery = {
      items: [
        { position: 0, available: true, unitPrice: 60, note: null, substitute: null },
        { position: 1, available: true, unitPrice: 30, note: null, substitute: null },
      ],
      deliveryCharge: null,
      total: 170,
      unclear: [],
    };
    reset({
      extractions: [fullOrder()],
      pricing: [pricingResponse(170, 20)],
    });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.orders[0].deliveryCharge, 20);
    assert.equal(state.pricingCalls[0].previousDeliveryCharge, null);

    state = await send({ body: "galat hai" });
    assert.equal(state.orders[0].status, "confirmed");

    // Reprice that omits delivery charge: previous ₹20 is preserved, so a
    // different implied delivery amount becomes a mismatch question instead of
    // silently replacing the delivery charge.
    state.pricingQueue.push({
      items: [
        { position: 0, available: true, unitPrice: 60, note: null, substitute: null },
        { position: 1, available: true, unitPrice: 30, note: null, substitute: null },
      ],
      deliveryCharge: null,
      total: 160,
      unclear: [],
    });
    state = await send({ from: SHOPKEEPER, body: "total 160" });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.pricingCalls.at(-1).previousDeliveryCharge, 20);
    assert.match(lastShop(state), /170/);
    assert.match(lastShop(state), /160/);

    // Correct total with the same preserved delivery charge prices the order.
    state.pricingQueue.push(repriceSameDelivery);
    state = await send({ from: SHOPKEEPER, body: "sorry, total 170" });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.orders[0].deliveryCharge, 20);
    assert.equal(state.orders[0].total, 170);
    assert.equal(state.pricingCalls.at(-1).previousDeliveryCharge, 20);

    // First-time pricing still derives an omitted delivery charge from total -
    // subtotal.
    reset({ extractions: [fullOrder()], pricing: [] });
    state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    state.pricingQueue.push({
      items: [
        { position: 0, available: true, unitPrice: 60, note: null, substitute: null },
        { position: 1, available: true, unitPrice: 30, note: null, substitute: null },
      ],
      deliveryCharge: null,
      total: 170,
      unclear: [],
    });
    state = await send({ from: SHOPKEEPER, body: "Sab hai, total 170" });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.orders[0].deliveryCharge, 20);
    assert.equal(state.pricingCalls[0].previousDeliveryCharge, null);
  });

  await t.test("multiple clarifying questions use one batched Mayura call", async () => {
    reset({
      extractions: [
        draft({
          items: [{ name: "atta", quantity: 2, unit: "kg", note: null }],
          unclear: ["How much atta do you want?", "Which brand of atta?"],
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: "cash",
        }),
      ],
    });
    globalThis.__m2.translateQueue = ["आटा कितना चाहिए?\nआटा का कौन सा ब्रांड?"];
    const state = await send({ body: "2 किलो आटा चाहिए, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "draft");
    assert.equal(state.translateCalls.length, 1);
    assert.match(state.translateCalls[0].text, /^1\. How much atta do you want\?/);
    assert.match(state.translateCalls[0].text, /\n2\. Which brand of atta\?$/);
    assert.deepEqual(state.orders[0].pendingQuestions, [
      "आटा कितना चाहिए?",
      "आटा का कौन सा ब्रांड?",
    ]);
  });

  await t.test("negated payment text resolves to the positive choice during checkout", async () => {
    reset({
      extractions: [
        draft({
          items: structuredClone(ITEMS),
          deliveryAddress: "12 MG Road, Pune 411001",
          paymentMode: null,
        }),
      ],
    });
    const state = await send({
      body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, khata nahi, UPI",
    });
    assert.equal(state.orders[0].status, "confirmed");
    assert.equal(state.orders[0].paymentMode, "upi");
    assert.equal(state.extractionCalls.length, 1);
  });

  await t.test("khata summary answers before pricing without hijacking pricing replies", async () => {
    reset({ extractions: [fullOrder()], pricing: [] });
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
    assert.equal(state.orders[0].status, "confirmed");

    // A report works even while an order awaits pricing.
    state = await send({ from: SHOPKEEPER, body: "khata summary please" });
    assert.match(lastShop(state), /no customer has an outstanding khata balance/i);
    assert.equal(state.pricingCalls.length, 0);
    assert.equal(state.orders[0].status, "confirmed");

    // A pricing reply that mentions udhaar and total still reaches pricing.
    state.pricingQueue.push(pricingResponse());
    state = await send({ from: SHOPKEEPER, body: "udhaar wala hai, total 170" });
    assert.equal(state.orders[0].status, "priced");
    assert.equal(state.pricingCalls.length, 1);
    assert.match(state.pricingCalls[0].text, /udhaar wala hai, total 170/);
  });
});
