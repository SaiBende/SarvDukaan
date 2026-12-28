export async function sendWhatsAppMessage(input) {
  const s = globalThis.__m2;
  if (s.failSendTo && s.failSendTo === input.to) {
    throw new Error(`simulated send failure to ${input.to}`);
  }
  s.sent.push({
    to: input.to,
    body: input.body,
    ...(input.mediaUrl ? { mediaUrl: input.mediaUrl } : {}),
  });
  return { sid: `SM${s.sent.length}` };
}

export async function downloadTwilioMedia(url, contentType, filename = "media") {
  const s = globalThis.__m2;
  s.downloadCalls.push({ url, contentType, filename });
  if (s.downloadError) throw s.downloadError;
  return { name: filename, type: contentType };
}
