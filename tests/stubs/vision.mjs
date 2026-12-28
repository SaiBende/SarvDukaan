function nextVision(queue) {
  if (!queue || queue.length === 0) {
    throw new Error("No queued vision response");
  }
  const next = queue.shift();
  if (next instanceof Error) throw next;
  return structuredClone(next);
}

function recordCall(name, input, options) {
  const s = globalThis.__m2;
  s.visionCalls = s.visionCalls ?? [];
  s.visionCalls.push({
    method: name,
    input: {
      fileName: input.file?.name ?? null,
      fileType: input.file?.type ?? null,
      language: input.language ?? null,
      outputFormat: input.outputFormat ?? null,
      contentType: input.contentType ?? null,
    },
    options: { ...(options ?? {}) },
  });
}

export async function parseDocument(input, options = {}) {
  recordCall("parseDocument", input, options);
  if (globalThis.__m2.visionError) throw globalThis.__m2.visionError;
  return nextVision(globalThis.__m2.visionQueue);
}

export async function extractDocumentText(input, options = {}) {
  recordCall("extractDocumentText", input, options);
  if (globalThis.__m2.visionError) throw globalThis.__m2.visionError;
  return nextVision(globalThis.__m2.visionQueue);
}
