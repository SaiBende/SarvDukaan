import "server-only";

import { getSarvamClient } from "./client";

export type VisionOutputFormat = "md" | "html" | "json";

export interface ParseDocumentInput {
  /** Image (PNG/JPG) or PDF file, e.g. a photo of a handwritten shopping list. */
  file: File;
  /** Document language, e.g. `hi-IN` or `mr-IN`. */
  language?: string;
  outputFormat?: VisionOutputFormat;
  contentType?: "printed" | "handwritten" | "mixed";
}

export interface ParseDocumentResult {
  jobId: string;
  status: string;
  /** Presigned URL to a ZIP containing the parsed Markdown/HTML/JSON output. */
  downloadUrl: string;
  expiresAt: string;
}

const TERMINAL_STATUSES = new Set(["completed", "partially_completed", "failed", "rejected"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses a document or photo with Sarvam Vision (Document AI) and waits for the job
 * to finish. The output is returned as a download URL to a ZIP archive.
 */
export async function parseDocument(
  input: ParseDocumentInput,
  options: { pollIntervalMs?: number; timeoutMs?: number } = {},
): Promise<ParseDocumentResult> {
  const client = getSarvamClient();
  const pollIntervalMs = options.pollIntervalMs ?? 4000;
  const timeoutMs = options.timeoutMs ?? 180_000;

  const job = await client.docAi.parse({
    file: [input.file],
    language: input.language ?? "hi-IN",
    output_format: input.outputFormat ?? "md",
    content_type: input.contentType ?? "mixed",
  });

  const deadline = Date.now() + timeoutMs;
  let status = await client.docAi.getStatus(job.job_id);

  while (!TERMINAL_STATUSES.has(status.status) && Date.now() < deadline) {
    await sleep(pollIntervalMs);
    status = await client.docAi.getStatus(job.job_id);
  }

  if (!TERMINAL_STATUSES.has(status.status)) {
    throw new Error(`Sarvam Vision job ${job.job_id} timed out while ${status.status}`);
  }

  if (status.status === "failed" || status.status === "rejected") {
    throw new Error(`Sarvam Vision job ${job.job_id} ended with status ${status.status}`);
  }

  const download = await client.docAi.getDownloadUrl(job.job_id);

  return {
    jobId: job.job_id,
    status: status.status,
    downloadUrl: download.url,
    expiresAt: download.expires_at,
  };
}
