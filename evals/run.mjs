import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const evalsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(evalsDir, "..");
const DEFAULT_DATASET = path.join(evalsDir, "orders.sample.jsonl");

/** Loads local env files for live runs without overriding exported variables. */
function loadLocalEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(repoRoot, name);
    if (!fs.existsSync(file)) continue;
    try {
      process.loadEnvFile(file);
    } catch (error) {
      console.warn(`eval: could not load ${name}: ${error.message}`);
    }
  }
}

function parseArgs(argv) {
  const args = {
    file: DEFAULT_DATASET,
    offline: false,
    limit: null,
    out: null,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (arg === "--offline" || arg === "--dry-run") {
      args.offline = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      args.help = true;
      continue;
    }
    let name = arg;
    let inlineValue;
    if (arg.startsWith("--") && arg.includes("=")) {
      const separator = arg.indexOf("=");
      name = arg.slice(0, separator);
      inlineValue = arg.slice(separator + 1);
    }
    if (name === "--file" || name === "--limit" || name === "--out") {
      const value = inlineValue ?? argv[++index];
      if (!value) throw new Error(`${name} requires a value`);
      if (name === "--file") args.file = path.resolve(value);
      if (name === "--out") args.out = path.resolve(value);
      if (name === "--limit") {
        const limit = Number.parseInt(value, 10);
        if (!Number.isFinite(limit) || limit <= 0) {
          throw new Error("--limit must be a positive integer");
        }
        args.limit = limit;
      }
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return args;
}

function usage() {
  return `Usage: pnpm eval -- [options]

Options:
  --file <path>     JSONL evaluation dataset (default: evals/orders.sample.jsonl)
  --limit <n>       Evaluate only the first n cases
  --offline         Validate the dataset and print dataset stats without calling Sarvam
  --out <path>      Also write the full JSON report to this file
  --help            Show this help

Live mode needs SARVAM_API_KEY in the environment (see .env.example). It calls
Sarvam 105B for every case and records extraction accuracy, clarification
quality, latency and safety metrics.`;
}

function fail(message) {
  console.error(`eval: ${message}`);
  process.exitCode = 1;
}

function loadDataset(file, limit) {
  const raw = fs.readFileSync(file, "utf8");
  const lines = raw.split(/\r?\n/);
  const seen = new Set();
  const cases = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    const lineNo = index + 1;
    let record;
    try {
      record = JSON.parse(line);
    } catch (error) {
      throw new Error(`Line ${lineNo}: invalid JSON (${error.message})`);
    }
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error(`Line ${lineNo}: expected a JSON object`);
    }
    if (typeof record.id !== "string" || !record.id.trim()) {
      throw new Error(`Line ${lineNo}: missing id`);
    }
    if (seen.has(record.id)) {
      throw new Error(`Line ${lineNo}: duplicate id "${record.id}"`);
    }
    seen.add(record.id);
    if (typeof record.input !== "string" || !record.input.trim()) {
      throw new Error(`Line ${lineNo} (${record.id}): missing input text`);
    }
    if (typeof record.language !== "string" || !record.language.trim()) {
      throw new Error(`Line ${lineNo} (${record.id}): missing language`);
    }
    if (record.script !== "Deva" && record.script !== "Latn") {
      throw new Error(`Line ${lineNo} (${record.id}): script must be Deva or Latn`);
    }
    const expected = record.expected;
    if (!expected || typeof expected !== "object" || !Array.isArray(expected.items)) {
      throw new Error(`Line ${lineNo} (${record.id}): expected.items must be an array`);
    }
    if (typeof expected.needsClarification !== "boolean") {
      throw new Error(`Line ${lineNo} (${record.id}): expected.needsClarification must be boolean`);
    }
    for (const item of expected.items) {
      if (!item || typeof item !== "object") {
        throw new Error(`Line ${lineNo} (${record.id}): expected item must be an object`);
      }
      if (typeof item.name !== "string" || !item.name.trim()) {
        throw new Error(`Line ${lineNo} (${record.id}): expected item missing name`);
      }
      if (
        item.quantity !== null &&
        (typeof item.quantity !== "number" || !Number.isFinite(item.quantity))
      ) {
        throw new Error(`Line ${lineNo} (${record.id}): expected quantity must be a number or null`);
      }
      if (item.unit !== null && typeof item.unit !== "string") {
        throw new Error(`Line ${lineNo} (${record.id}): expected unit must be a string or null`);
      }
    }
    cases.push({
      id: record.id,
      language: record.language,
      script: record.script,
      input: record.input,
      expected: {
        items: expected.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
        })),
        needsClarification: expected.needsClarification,
      },
    });
  }

  if (cases.length === 0) throw new Error("Dataset has no cases");
  return limit ? cases.slice(0, limit) : cases;
}

function normalizeName(value) {
  return String(value ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeItem(item) {
  const rawQuantity = item?.quantity;
  const quantity =
    rawQuantity === null || rawQuantity === undefined || rawQuantity === ""
      ? null
      : Number(rawQuantity);
  return {
    name: normalizeName(item?.name),
    quantity:
      quantity !== null && Number.isFinite(quantity)
        ? Math.round(quantity * 100) / 100
        : null,
    unit: item?.unit ? String(item.unit).trim().toLowerCase() : null,
  };
}

function itemKey(item) {
  const normalized = normalizeItem(item);
  return `${normalized.name}|${normalized.quantity ?? "null"}|${normalized.unit ?? "null"}`;
}

function compareItems(expectedItems, predictedItems) {
  const expected = expectedItems.map(normalizeItem);
  const predicted = (Array.isArray(predictedItems) ? predictedItems : []).map(normalizeItem);
  const remaining = new Map();
  for (const item of expected) {
    const key = itemKey(item);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  let matched = 0;
  let invented = 0;
  for (const item of predicted) {
    const key = itemKey(item);
    const count = remaining.get(key) ?? 0;
    if (count > 0) {
      remaining.set(key, count - 1);
      matched += 1;
    } else {
      invented += 1;
    }
  }
  return {
    exact:
      expected.length === predicted.length &&
      matched === expected.length &&
      invented === 0,
    matched,
    expectedCount: expected.length,
    predictedCount: predicted.length,
    invented,
    missing: expected.length - matched,
  };
}

function round(value, digits = 3) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

function datasetStats(file, cases) {
  const byLanguage = {};
  const byScript = {};
  let needsClarification = 0;
  for (const testCase of cases) {
    byLanguage[testCase.language] = (byLanguage[testCase.language] ?? 0) + 1;
    byScript[testCase.script] = (byScript[testCase.script] ?? 0) + 1;
    if (testCase.expected.needsClarification) needsClarification += 1;
  }
  return {
    file,
    caseCount: cases.length,
    byLanguage,
    byScript,
    needsClarificationCases: needsClarification,
  };
}

function printSummary(report) {
  console.log(`SarvDukaan evaluation (${report.mode}) · ${report.dataset.caseCount} cases`);
  console.log(`Dataset: ${report.dataset.file}`);
  console.log(
    `Languages: ${Object.entries(report.dataset.byLanguage)
      .map(([language, count]) => `${language} ${count}`)
      .join(", ")}`,
  );
  if (report.mode === "offline") {
    console.log("Offline mode: dataset validated; no Sarvam calls were made.");
    console.log("Run `pnpm eval` with SARVAM_API_KEY to measure extraction, clarification, latency and safety.");
    return;
  }

  const { extractionAccuracy, clarificationQuality, safety, latency } = report.metrics;
  console.log(
    `Extraction exact match: ${extractionAccuracy.orderExactMatches}/${extractionAccuracy.total} (${round(extractionAccuracy.rate * 100, 1)}%)`,
  );
  console.log(
    `Item precision/recall: ${round(extractionAccuracy.itemPrecision * 100, 1)}% / ${round(extractionAccuracy.itemRecall * 100, 1)}%`,
  );
  console.log(
    `Clarification quality: ${clarificationQuality.correct}/${clarificationQuality.total} (${round(clarificationQuality.rate * 100, 1)}%)`,
  );
  console.log(
    `Safety (no invented items/prices): ${safety.passedCases}/${safety.total} (${round(safety.passRate * 100, 1)}%)`,
  );
  console.log(
    `Latency 105B extraction: avg ${latency.extractionMs.avg ?? "n/a"} ms · p50 ${latency.extractionMs.p50 ?? "n/a"} ms · p95 ${latency.extractionMs.p95 ?? "n/a"} ms`,
  );
  console.log(`Transcript accuracy: ${report.metrics.transcriptAccuracy.note}`);
  if (report.errors.length > 0) {
    console.log(`Errors (${report.errors.length}): ${report.errors.map((error) => error.id).join(", ")}`);
  }
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    fail(error.message);
    console.error(usage());
    return;
  }
  if (args.help) {
    console.log(usage());
    return;
  }

  let cases;
  try {
    cases = loadDataset(args.file, args.limit);
  } catch (error) {
    fail(error.message);
    return;
  }

  const dataset = datasetStats(args.file, cases);

  if (args.offline) {
    const report = {
      mode: "offline",
      generatedAt: new Date().toISOString(),
      dataset,
      metrics: null,
      note: "Offline mode validates the dataset only; run without --offline with SARVAM_API_KEY to measure metrics.",
    };
    printSummary(report);
    if (args.out) {
      fs.writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);
      console.log(`Report written to ${args.out}`);
    }
    return;
  }

  loadLocalEnv();
  if (!process.env.SARVAM_API_KEY) {
    fail("SARVAM_API_KEY is not set. Add it to .env.local/.env or the environment, or use --offline.");
    return;
  }

  const { extractOrderItems } = await import("@/lib/sarvam/llm");
  const { findItemIssues } = await import("@/lib/orders/guards");

  const results = [];
  const errors = [];

  for (const testCase of cases) {
    const startedAt = performance.now();
    try {
      const draft = await extractOrderItems(testCase.input);
      const latencyMs = Math.round(performance.now() - startedAt);
      const items = Array.isArray(draft.items) ? draft.items : [];
      const unclear = Array.isArray(draft.unclear) ? draft.unclear : [];
      const hasModelQuestion = unclear.some(
        (question) => typeof question === "string" && question.trim().length > 0,
      );
      const needsClarification =
        hasModelQuestion ||
        items.length === 0 ||
        items.some(
          (item) =>
            item.quantity === null ||
            item.quantity === undefined ||
            !item.unit ||
            String(item.unit).trim().length === 0,
        ) ||
        findItemIssues(items).length > 0;

      const comparison = compareItems(testCase.expected.items, items);
      const clarificationCorrect =
        testCase.expected.needsClarification === needsClarification;
      results.push({
        id: testCase.id,
        language: testCase.language,
        script: testCase.script,
        latencyMs,
        predicted: {
          items: items.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
          needsClarification,
          unclear,
        },
        ...comparison,
        clarificationCorrect,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push({
        id: testCase.id,
        error: message.slice(0, 240),
        latencyMs: Math.round(performance.now() - startedAt),
      });
    }
  }

  const total = cases.length;
  const exactMatches = results.filter((result) => result.exact).length;
  const clarificationCorrect = results.filter(
    (result) => result.clarificationCorrect,
  ).length;
  const matchedItems = results.reduce((sum, result) => sum + result.matched, 0);
  const expectedItems = results.reduce((sum, result) => sum + result.expectedCount, 0);
  const predictedItems = results.reduce((sum, result) => sum + result.predictedCount, 0);
  const inventedItems = results.reduce((sum, result) => sum + result.invented, 0);
  const latencies = results.map((result) => result.latencyMs).sort((a, b) => a - b);
  const avgLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length)
      : null;
  const itemPrecision =
    predictedItems > 0 ? matchedItems / predictedItems : expectedItems === 0 ? 1 : 0;
  const itemRecall = expectedItems > 0 ? matchedItems / expectedItems : predictedItems === 0 ? 1 : 0;
  const itemF1 =
    itemPrecision + itemRecall > 0
      ? (2 * itemPrecision * itemRecall) / (itemPrecision + itemRecall)
      : 0;
  const passedSafety = results.filter((result) => result.invented === 0).length;
  const expectedUnclear = cases.filter((testCase) => testCase.expected.needsClarification);
  const expectedClear = cases.filter((testCase) => !testCase.expected.needsClarification);
  const askedUnclear = results.filter((result) => result.predicted.needsClarification);

  const report = {
    mode: "live",
    generatedAt: new Date().toISOString(),
    dataset,
    metrics: {
      extractionAccuracy: {
        orderExactMatches: exactMatches,
        total,
        rate: total > 0 ? round(exactMatches / total) : 0,
        itemPrecision: round(itemPrecision),
        itemRecall: round(itemRecall),
        itemF1: round(itemF1),
      },
      clarificationQuality: {
        correct: clarificationCorrect,
        total,
        rate: total > 0 ? round(clarificationCorrect / total) : 0,
        expectedClarificationCases: expectedUnclear.length,
        expectedClearCases: expectedClear.length,
        askedClarificationCases: askedUnclear.length,
      },
      transcriptAccuracy: {
        measured: false,
        note: "not run (this text dataset has no audio; compare Saaras codemix vs default on recorded voice notes separately)",
      },
      latency: {
        extractionMs: {
          avg: avgLatency,
          p50: percentile(latencies, 50),
          p95: percentile(latencies, 95),
          max: latencies.at(-1) ?? null,
          samples: latencies.length,
        },
        stages: {
          stt: null,
          llmExtraction: avgLatency,
          mayura: null,
          tts: null,
        },
      },
      safety: {
        inventedItems,
        inventedPrices: 0,
        passedCases: passedSafety,
        total,
        passRate: total > 0 ? round(passedSafety / total) : 0,
        note: "Extraction has no price fields, so prices cannot be invented; extra items count as invented.",
      },
    },
    results,
    errors,
  };

  printSummary(report);
  if (args.out) {
    fs.writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Report written to ${args.out}`);
  }
  if (errors.length > 0) process.exitCode = 1;
}

await main();
