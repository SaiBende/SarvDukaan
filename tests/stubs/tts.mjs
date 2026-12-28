export async function synthesizeSpeech(input) {
  const s = globalThis.__m2;
  s.ttsCalls = s.ttsCalls ?? [];
  s.ttsCalls.push({
    text: input.text,
    languageCode: input.languageCode,
    speaker: input.speaker,
    outputCodec: input.outputCodec ?? "opus",
    sampleRate: input.sampleRate ?? 24000,
    enablePreprocessing: input.enablePreprocessing ?? false,
  });

  if (s.ttsError) throw s.ttsError;
  if (s.ttsQueue?.length) {
    const next = s.ttsQueue.shift();
    if (next instanceof Error) throw next;
    return structuredClone(next);
  }

  return {
    audio: Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 0x00, 0x02]),
    mimeType: "audio/ogg",
  };
}
