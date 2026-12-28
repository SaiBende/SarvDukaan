import "server-only";

import type { SarvamAI } from "sarvamai";
import { withTimeout } from "@/lib/async";
// DocAiGetResultsResponse is a discriminated union keyed by `type`.
import { MAX_VISION_PARSE_MS } from "@/lib/orders/limits";
import { getSarvamClient } from "./client";

export type VisionOutputFormat = "md" | "html" | "json";

export interface ParseDocumentInput {
  /** Image (PNG/JPG) or PDF file, e.g. a photo of a handwritten shopping list. */
  file: File;
  /** Document language, e.g. `hi-IN` or `mr-IN`; defaults to `indic`. */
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

export interface ExtractDocumentTextResult {
  jobId: string;
  status: string;
  /** Plain text assembled from the Vision parse blocks in reading order. */
  text: string;
}

const TERMINAL_STATUSES = new Set(["completed", "partially_completed", "failed", "rejected"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function remainingMs(deadline: number): number {
  const remaining = deadline - Date.now();
  return remaining > 0 ? remaining : 1;
}

async function waitForJob(
  input: ParseDocumentInput,
  options: { pollIntervalMs?: number; timeoutMs?: number },
): Promise<{ jobId: string; status: string }> {
  const client = getSarvamClient();
  const pollIntervalMs = options.pollIntervalMs ?? 1500;
  const timeoutMs = options.timeoutMs ?? MAX_VISION_PARSE_MS;
  const deadline = Date.now() + timeoutMs;

  const job = await withTimeout(
    client.docAi.parse({
      file: [input.file],
      language: input.language ?? "indic",
      output_format: input.outputFormat ?? "md",
      content_type: input.contentType ?? "mixed",
    }),
    remainingMs(deadline),
    "Sarvam Vision submit",
  );

  let status = await withTimeout(
    client.docAi.getStatus(job.job_id),
    remainingMs(deadline),
    "Sarvam Vision status",
  );

  while (!TERMINAL_STATUSES.has(status.status) && Date.now() < deadline) {
    await sleep(Math.min(pollIntervalMs, remainingMs(deadline)));
    if (Date.now() >= deadline) break;
    status = await withTimeout(
      client.docAi.getStatus(job.job_id),
      remainingMs(deadline),
      "Sarvam Vision status",
    );
  }

  if (!TERMINAL_STATUSES.has(status.status)) {
    throw new Error(`Sarvam Vision job ${job.job_id} timed out while ${status.status}`);
  }

  if (status.status === "failed" || status.status === "rejected") {
    throw new Error(`Sarvam Vision job ${job.job_id} ended with status ${status.status}`);
  }

  return { jobId: job.job_id, status: status.status };
}

/**
 * Parses a document or photo with Sarvam Vision (Document AI) and waits for the job
 * to finish. The output is returned as a download URL to a ZIP archive.
 */
export async function parseDocument(
  input: ParseDocumentInput,
  options: { pollIntervalMs?: number; timeoutMs?: number } = {},
): Promise<ParseDocumentResult> {
  const { jobId, status } = await waitForJob(input, options);
  const deadline = Date.now() + (options.timeoutMs ?? MAX_VISION_PARSE_MS);

  const download = await withTimeout(
    getSarvamClient().docAi.getDownloadUrl(jobId),
    remainingMs(deadline),
    "Sarvam Vision download URL",
  );

  return {
    jobId,
    status,
    downloadUrl: download.url,
    expiresAt: download.expires_at,
  };
}

function parseResultText(results: SarvamAI.DocAiGetResultsResponse): string {
  if (results.type !== "digitise") return "";

  const lines: string[] = [];
  for (const document of results.documents ?? []) {
    const pages = [...(document.pages ?? [])].sort(
      (a, b) => (a.page_num ?? 0) - (b.page_num ?? 0),
    );
    for (const page of pages) {
      const blocks = [...(page.blocks ?? [])].sort(
        (a, b) =>
          (a.reading_order ?? Number.MAX_SAFE_INTEGER) -
          (b.reading_order ?? Number.MAX_SAFE_INTEGER),
      );
      for (const block of blocks) {
        const text = block.text?.replace(/\s+/g, " ").trim();
        if (text) lines.push(text);
      }
    }
  }

  return lines.join("\n").trim();
}

/**
 * Parses a photo/document with Sarvam Vision and returns its text blocks in
 * reading order. Used for customer shopping-list photos and shopkeeper price
 * notes. Bounded by a webhook-safe timeout; the file itself is never stored.
 */
export async function extractDocumentText(
  input: ParseDocumentInput,
  options: { pollIntervalMs?: number; timeoutMs?: number } = {},
): Promise<ExtractDocumentTextResult> {
  const timeoutMs = options.timeoutMs ?? MAX_VISION_PARSE_MS;
  const deadline = Date.now() + timeoutMs;
  const { jobId, status } = await waitForJob(input, { ...options, timeoutMs });

  const results = await withTimeout(
    getSarvamClient().docAi.getResults(jobId, { format: "json" }),
    remainingMs(deadline),
    "Sarvam Vision results",
  );

  return {
    jobId,
    status,
    text: parseResultText(results),
  };
}
