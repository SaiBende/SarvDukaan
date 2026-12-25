# SarvDukaan evaluation set

Seed dataset for evaluating Sarvam-powered order understanding (see "Testing and demo → Evaluation" in the root README).

## Files

- `orders.sample.jsonl` — realistic Hindi, Marathi and Hinglish kirana orders in Devanagari and Roman script, with expected items, quantities and whether a clarifying question is needed.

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

## Metrics

- **Extraction accuracy** — exact match of item name, normalised quantity and unit.
- **Clarification quality** — unclear cases that ask at least one question; clear cases that do not.
- **Transcript accuracy** — Saaras `codemix` vs default transcription on the same Hinglish/Marathi voice notes (voice subset to be recorded).
- **Latency** — per stage: STT, 105B, Mayura, TTS.
- **Safety** — no invented prices or items.
