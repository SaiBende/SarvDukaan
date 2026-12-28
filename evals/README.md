# SarvDukaan evaluation set

Seed dataset and runnable runner for evaluating Sarvam-powered order understanding (see "Testing and demo → Evaluation" in the root README).

## Files

- `orders.sample.jsonl` — 20 realistic Hindi, Marathi and Hinglish kirana orders in Devanagari and Roman script, with expected items, quantities, units and whether a clarifying question is needed.
- `run.mjs` — evaluation runner (`pnpm eval` / `pnpm eval:offline`).
- `loader.mjs` — resolver used by the live runner to import the app's TypeScript modules from Node.

## Format

Each line is one JSON object:

| Field | Description |
|---|---|
| `id` | Stable case identifier (`language-script-number`) |
| `language` | Expected language code (`hi-IN`, `mr-IN`) |
| `script` | `Deva` or `Latn` |
| `input` | Message text as a customer would send it |
| `expected.items` | Normalised items with `name`, `quantity` (or `null`) and `unit` (or `null`) |
| `expected.needsClarification` | Whether the order contains something unclear that must be asked back |

## Running

Offline validation (no network or credentials; validates every line and prints dataset stats):

```bash
pnpm eval:offline
# or
pnpm eval -- --offline
```

Live evaluation against Sarvam 105B using the real extraction wrapper (reads `SARVAM_API_KEY` from the environment or local `.env.local` / `.env`; exported variables take precedence):

```bash
pnpm eval -- --file evals/orders.sample.jsonl --limit 20 --out evals-report.json
```

Options: `--file <path>`, `--limit <n>`, `--offline` (or `--dry-run`), `--out <path>` (write the full JSON report), `--help`. Live mode exits non-zero if any case errors and still writes the report for completed cases.

## Metrics

- **Extraction accuracy** — exact match of case item multiset after normalising item name (case/whitespace), quantity (rounded to two decimals) and unit (lowercase); also item precision/recall/F1.
- **Clarification quality** — unclear cases (`expected.needsClarification: true`) where the model asks a question or the draft still has missing quantity/unit or item-guard issues; clear cases where it does not ask.
- **Safety** — no invented items (extras beyond the expected multiset) and no invented prices (the extraction schema has no price fields, so this is always zero by construction).
- **Latency** — measured 105B extraction time per case (average, p50, p95, max). Stage slots exist for STT, Mayura and TTS; the text runner leaves them `null`.
- **Transcript accuracy** — not measured by the text runner; compare Saaras `codemix` vs default transcription separately on a recorded Hinglish/Marathi voice subset.
