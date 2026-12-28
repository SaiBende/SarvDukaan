export async function uploadAndSignMedia(input) {
  const s = globalThis.__m2;
  s.uploadCalls = s.uploadCalls ?? [];
  s.uploadCalls.push({
    path: input.path,
    contentType: input.contentType,
    byteLength: input.data?.byteLength ?? input.data?.length ?? 0,
    expiresInSeconds: input.expiresInSeconds ?? null,
  });
  if (s.uploadError) throw s.uploadError;
  if (s.uploadQueue?.length) {
    const next = s.uploadQueue.shift();
    if (next instanceof Error) throw next;
    return String(next);
  }
  return `https://storage.test/${input.path}`;
}
