function nextQueued(queue, name) {
  if (!queue || queue.length === 0) {
    throw new Error(`No queued ${name} response`);
  }
  const next = queue.shift();
  if (next instanceof Error) throw next;
  return structuredClone(next);
}

export async function extractOrderItems(text, options = {}) {
  const s = globalThis.__m2;
  s.extractionCalls.push({
    text,
    previousItems: options.previousItems
      ? options.previousItems.map((item) => ({ ...item }))
      : undefined,
    previousQuestions: options.previousQuestions
      ? [...options.previousQuestions]
      : undefined,
    previousCheckout: options.previousCheckout
      ? { ...options.previousCheckout }
      : undefined,
  });
  return nextQueued(s.extractionQueue, "extraction");
}

export async function extractOrderPricing(text, options = {}) {
  const s = globalThis.__m2;
  s.pricingCalls.push({
    text,
    items: options.items.map((item) => ({ ...item })),
    previousTotal: options.previousTotal ?? null,
    previousDeliveryCharge: options.previousDeliveryCharge ?? null,
    previousPricingDraft: options.previousPricingDraft
      ? structuredClone(options.previousPricingDraft)
      : null,
  });
  return nextQueued(s.pricingQueue, "pricing");
}
