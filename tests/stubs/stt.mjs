export async function transcribeAudio(input) {
  const s = globalThis.__m2;
  s.transcriptionCalls.push({
    audioName: input.audio?.name ?? null,
    audioType: input.audio?.type ?? null,
    mode: input.mode ?? null,
    languageCode: input.languageCode ?? "unknown",
  });

  const queue = s.transcriptionQueue;
  if (!queue || queue.length === 0) {
    throw new Error("No queued transcription response");
  }
  const next = queue.shift();
  if (next instanceof Error) throw next;
  return structuredClone(next);
}
