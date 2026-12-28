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
const { MAX_INBOUND_TEXT_LENGTH } = await import("@/lib/orders/limits");
const { OrderTooManyItemsError } = await import("@/lib/orders/schemas");

const CUSTOMER = "whatsapp:+919876543210";
const CUSTOMER_E164 = "+919876543210";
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

  await t.test("voice replies use Bulbul OGG/Opus and Mayura transliteration with text fallback", async () => {
    reset({ extractions: [fullOrder()] });
    globalThis.__m2.transliterateQueue = ["आपका ऑर्डर कन्फर्म हो गया है"];
    let state = await send({ body: "2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD" });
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
      state.ttsCalls.some(
        (call) =>
          call.languageCode === "hi-IN" &&
          call.speaker === "ritu_hi_customer" &&
          call.outputCodec === "opus",
      ),
    );
    assert.ok(
      state.ttsCalls.some((call) => call.text === "आपका ऑर्डर कन्फर्म हो गया है"),
    );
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
});
