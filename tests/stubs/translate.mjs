function nextQueued(queue, fallback) {
  if (!queue || queue.length === 0) return fallback;
  const next = queue.shift();
  if (next instanceof Error) throw next;
  return String(next);
}

export async function translateText(input) {
  const s = globalThis.__m2;
  s.translateCalls = s.translateCalls ?? [];
  s.translateCalls.push({
    text: input.text,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    mode: input.mode ?? "modern-colloquial",
    outputScript: input.outputScript ?? null,
  });
  if (s.translateError) throw s.translateError;
  return nextQueued(s.translateQueue, input.text);
}

export async function transliterateText(input) {
  const s = globalThis.__m2;
  s.transliterateCalls = s.transliterateCalls ?? [];
  s.transliterateCalls.push({
    text: input.text,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    numeralsFormat: input.numeralsFormat ?? null,
    spokenForm: input.spokenForm ?? false,
  });
  if (s.transliterateError) throw s.transliterateError;
  return nextQueued(s.transliterateQueue, input.text);
}

export async function identifyLanguage(input) {
  const s = globalThis.__m2;
  s.identifyCalls = s.identifyCalls ?? [];
  s.identifyCalls.push({ text: input.text });
  return { languageCode: "hi", scriptCode: "Latn" };
}
