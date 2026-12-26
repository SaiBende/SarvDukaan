# SarvDukaan — Progress & Working Context

_Last updated: 26 December 2026_

Quick snapshot of what exists, what is live, and what comes next. For the full product spec, architecture and roadmap, see [README.md](./README.md).

## At a glance

| Item | Status |
|---|---|
| Live site | **Live** at [https://sarvdukaan.saibende.in](https://sarvdukaan.saibende.in) (Vercel) |
| Repository | [SaiBende/SarvDukaan](https://github.com/SaiBende/SarvDukaan) · `main` · public |
| Hackathon | Sarvam Year-End Hackathon (Dec 25–30, 2026) · Track: Open Initiative |
| Tagline | **Bolo, aur order ho gaya.** |
| Landing page, brand & SEO | ✅ Complete |
| Custom domain & deployment | ✅ Live |
| Backend scaffold (webhook, SDK wrappers, schema) | ✅ Complete |
| Milestone 1 — WhatsApp text orders | ✅ Implemented, committed and pushed (`5bf6f53`); ⏳ live WhatsApp testing blocked on migrations + env keys |
| Milestone 2 — shopkeeper pricing & total confirmation | ✅ Implemented, committed and pushed (`d7e5cc4`); ⏳ live WhatsApp testing blocked on migrations + env keys |
| Milestone 3 — voice-note orders (Saaras v4) | ✅ Implemented, committed and pushed (`7f1e446`); ⏳ live testing blocked on migrations + env keys |
| Photo orders, Mayura/Bulbul voice replies, khata persistence, Samvaad | ⏳ Next up |
| Evaluations runner | ⏳ Dataset starters + README exist; runner not built |
| Demo video | ⏳ Pending |

## What is completed

### 1. Project scaffold

- Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript, Tailwind CSS v4.3.3, ESLint.
- `cacheComponents: true` and `partialPrefetching: true` in `next.config.ts`.
- Package manager: pnpm (`pnpm-lock.yaml` committed).
- Scripts: `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint`, `pnpm typecheck`.
- `.env.example` with placeholder values and `.gitignore` covering `.env*` and build output. Local `.env` is ignored and never committed.

### 2. Landing page and brand

All components are server components (no client-side JS added), responsive at 390px and 1440px, with keyboard focus styles and reduced-motion support.

- **Brand mark & logo** (`src/components/brand/logo.tsx`): scalloped shop awning over a chat bubble; light/dark tones used in header/footer.
- **Favicon** (`src/app/icon.svg`), **Apple touch icon** (`src/app/apple-icon.png`, 180×180), **web manifest** (`src/app/manifest.ts`).
- **Hand-coded SVG illustrations** (`src/components/illustrations/`):
  - `kirana-shop.tsx` — hero neighbourhood kirana shop scene
  - `voice-note.tsx` — voice note on a phone
  - `list-photo.tsx` — scanning a handwritten shopping list
  - `khata.tsx` — open ledger with voice reminder and coins
- **Landing sections** (`src/components/landing/`):
  - `site-header.tsx` — sticky header, section nav, GitHub CTA
  - `hero.tsx` — headline, CTAs, highlights, framed shop illustration with floating badges
  - `how-it-works.tsx` — four-step order flow
  - `order-story.tsx` — illustrative Hinglish WhatsApp conversation (voice note → items → priced total of ₹245 → confirmation → receipt), clearly labelled with sample prices
  - `features.tsx` — three illustrated cards (voice-first, photo lists, khata) + three compact cards (no surprise charges, substitutes, zero install)
  - `sarvam-stack.tsx` — dark section covering Saaras v4, Sarvam 105B, Mayura, Bulbul v4 Flash, Sarvam Vision, Samvaad (optional fallback), plus the order pipeline strip
  - `cta.tsx` — warm CTA band
  - `site-footer.tsx` — navigation, project links, author, domain
- **Design tokens** (`src/app/globals.css`): cream/forest/saffron/clay palette, Fraunces display font + Geist body, dot-grid backgrounds, gentle float animations behind `prefers-reduced-motion`.

### 3. Site metadata, SEO and sharing

- `src/lib/site.ts` centralises `SITE_URL`, site name, title, description and links.
- `SITE_URL` defaults to `https://sarvdukaan.saibende.in` and can be overridden with `NEXT_PUBLIC_SITE_URL`.
- `src/app/layout.tsx`: title template, description, keywords, authors, canonical, Open Graph, Twitter card, robots.
- File-convention metadata:
  - `src/app/robots.ts` → `/robots.txt` (allows `/`, disallows `/api/`, points to sitemap and host)
  - `src/app/sitemap.ts` → `/sitemap.xml`
  - `src/app/manifest.ts` → `/manifest.webmanifest`
  - `src/app/opengraph-image.png` (1200×630 share card) + `opengraph-image.alt.txt` — Next also uses it as the Twitter image
  - `src/app/icon.svg`, `src/app/apple-icon.png`
- Old default `src/app/favicon.ico` removed.

### 4. Deployment and custom domain

- Deployed on **Vercel** with **Root Directory `./`**, auto-detected Next.js framework, default build/output settings.
- Custom domain **https://sarvdukaan.saibende.in** is live and serving the app.
- Verified live on 26 Dec 2026:

  | URL | Result |
  |---|---|
  | `/` | `200 text/html` |
  | `/api/health` | `200 application/json` |
  | `/robots.txt` | `200` |
  | `/sitemap.xml` | `200` |
  | `/opengraph-image.png` | `200 image/png` (~262 KB) |
  | Canonical / OG / Twitter tags | Point to `https://sarvdukaan.saibende.in` |

- Twilio Sandbox inbound webhook URL for live testing: `https://sarvdukaan.saibende.in/api/webhooks/twilio`.

### 5. Backend foundation

- **Health route** — `GET /api/health` (`src/app/api/health/route.ts`): uses `await connection()` and returns service status + timestamp.
- **Twilio webhook** — `POST /api/webhooks/twilio` (`src/app/api/webhooks/twilio/route.ts`):
  - Reconstructs the public URL from `x-forwarded-proto` / `x-forwarded-host` (works behind ngrok or Vercel).
  - Verifies `X-Twilio-Signature`; returns `401` for invalid signatures, `500` if webhook env is missing.
  - Parses the inbound WhatsApp payload (`parseTwilioWhatsAppPayload`); returns `400` if invalid.
  - Persists the event in `webhook_events`; duplicate `MessageSid` deliveries return `200` empty TwiML without reprocessing; persistence failure returns `500` so Twilio retries.
  - Replies `200` with empty TwiML, then runs the order pipeline asynchronously with Next.js `after()` (see Milestone 1 below).
- **Sarvam AI wrappers** (`src/lib/sarvam/`):
  - `client.ts` — `SarvamAIClient` factory and model constants
  - `stt.ts` — Saaras v4 transcription (`mode: "codemix"`, auto language detection); used by M3 voice notes
  - `llm.ts` — Sarvam 105B (`sarvam-105b-conversations`) strict JSON extraction (`extractOrderItems`, `extractOrderPricing`) + tool-capable chat completion
  - `translate.ts` — Mayura translate, transliterate, language identification
  - `tts.ts` — Bulbul v4 Flash synthesis (OGG/Opus, 24 kHz)
  - `vision.ts` — Sarvam Vision / Document AI parse
- **Twilio helpers** (`src/lib/twilio/`): WhatsApp sender, media download with Basic auth, inbound payload parser, signature verification.
- **Supabase helpers** (`src/lib/supabase/`): server admin client + browser client.
- **Order domain helpers** (`src/lib/orders/`):
  - Order statuses and transitions: `draft → confirmed → priced → accepted → delivered` (plus `cancelled` / `expired`); a priced order rejected by the customer returns `priced → confirmed` for re-pricing; `ACTIVE_ORDER_STATUSES` covers all non-terminal states.
  - Payment modes: `cash`, `upi`, `udhaar`
  - Khata balance helper (sum of `udhaar` entries minus `payment` entries)
  - Zod draft + pricing schemas and model-output normalisation (`schemas.ts`): trims text, lowercases units, rounds quantities and money, dedupes questions, `OrderDraftFormatError`, `OrderPricingFormatError`
  - Pricing merge/resolution helpers (`pricing.ts`): merge partial pricing replies, require shopkeeper-stated total, infer unstated delivery charge from total − item subtotal, validate arithmetic and surface targeted questions
  - Multilingual reply templates (Hinglish, Hindi, Marathi, English), language detection (including spoken-language code detection), draft/pricing intent classification and bill/notification/voice-fallback formatting (`conversation.ts`)
  - Voice-note helpers (`voice.ts`): audio content-type detection, first `audio/*` attachment selection, STT filename mapping, transcript whitespace normalisation
  - Order orchestration service (`service.ts`)
- **Database migrations** (`supabase/migrations/`):
  - `0001_init_schema.sql`: `shops`, `customers`, `orders` (with `pending_questions jsonb` array check), `order_items` (with `position`), `khata_entries`, `webhook_events` (unique `message_sid`); index `order_items (order_id, position)`; RLS enabled with no public policies.
  - `0002_pricing_draft.sql`: nullable `orders.pricing_draft jsonb` (object-type check) for partial shopkeeper pricing replies. **Neither migration is applied yet.**
- **Starter evaluation set** (`evals/`): `README.md` with metric definitions and `orders.sample.jsonl` with sample cases.

### 6. Milestone 1 — text orders on WhatsApp (committed `5bf6f53`, not yet live-tested)

- **Webhook pipeline** (`src/app/api/webhooks/twilio/route.ts`): signature verification → parse → `recordWebhookEvent` → empty TwiML `200` → `after()` runs `processInboundWhatsAppMessage` then marks `processed_at`. Duplicate `MessageSid` is a no-op; async failures are logged and leave `processed_at` null. `maxDuration = 60`.
- **Repositories** (`src/lib/db/`): `client.ts` (typed `DbClient`, `23505` helper), `types.ts` (row shapes), `webhook-events.ts`, `shops.ts` (race-safe ensure by shopkeeper phone), `customers.ts` (ensure by shop + phone; backfills name and language preference), `orders.ts` (`findActiveOrder`, `createDraftOrder` with cleanup on item-insert failure, `replaceDraftOrderItems` insert-new → update-order → delete-old with compensating cleanups, `confirmDraftOrder`, `cancelDraftOrder`).
- **Customer order flow** (`src/lib/orders/service.ts`):
  - Normalises WhatsApp phones (`src/lib/phone.ts`); in M1 shopkeeper messages were logged and ignored (superseded by M2 pricing flow below).
  - Ensures shop (`SHOPKEEPER_PHONE`; optional `SHOP_NAME`, default `SarvDukaan Kirana`) and customer.
  - New text order → `extractOrderItems` (Sarvam 105B, strict JSON schema) → creates `draft` + `pending_questions` → replies with item list + confirm prompt, or clarifying questions. If the model does not return a question for a missing quantity/unit, `deriveMissingDetailQuestions` fills in fallback questions.
  - Draft reply: `confirm` only when items are non-empty, all quantities/units are present, and no pending questions remain; otherwise re-asks pending/derived questions without an LLM call. `cancel` moves the draft to `cancelled`. Anything else is re-extracted with the previous items + open questions as context, replaces the draft items, and replies with questions or the merged list.
  - Confirmed order → customer gets confirmation, shopkeeper gets full new-order message. If shopkeeper notification fails it is logged (e.g. sandbox not joined) and does not produce a misleading customer error; if customer reply fails, shopkeeper is still notified, then the error is surfaced.
  - Non-draft active order → in-progress reply (no new order, no LLM call). Non-audio media → friendly reply (voice notes added in M3 below). Empty text/new customer or no items → prompt without creating an order. Errors → friendly error reply in detected/stored language and rethrown.
  - Language: detects `hinglish | hindi | marathi | english`, stores `hi-IN | mr-IN | en-IN` preference; short acknowledgements (`haan`, `ok`, `confirm`, `thanks`, `cancel karo`) are language-neutral and do not flip the preference. Replies use detected language or stored preference (default Hinglish). Shopkeeper notification is plain Hinglish in M1 (Mayura later).
- **Sarvam 105B extraction update** (`src/lib/sarvam/llm.ts`): new `ExtractOrderOptions` (`previousItems`, `previousQuestions`) adds draft-update prompt rules; one retry on invalid/malformed output or validation only (`MAX_EXTRACTION_ATTEMPTS = 2`); API/network errors propagate immediately (no extra credit spend). Uses normalised parsing from `schemas.ts`.
- **Environment**: optional `SHOP_NAME` added to `.env.example`, `serverEnv.shopName()`, README and this file.
- **Schema additions**: `orders.pending_questions` + `order_items.position`, index changed to `(order_id, position)` — in `supabase/migrations/0001_init_schema.sql`, **not yet applied** to Supabase.
- **Docs**: README and this file updated for Milestone 1.
- **Verification** (26 Dec 2026): `pnpm typecheck`, `pnpm lint`, `pnpm build` pass; pure helper assertions (phone, intent classification, language detection, reply formatting, schema/parsing) 79 pass; mocked-DB/Twilio service scenarios 17 pass (clear order, unclear → re-ask → clarification → confirm, editing/cancel, empty extraction, media, errors, languages, notification failure independence). Live WhatsApp E2E is blocked until Supabase migration is applied and Sarvam/Twilio keys are added.

### 7. Milestone 2 — shopkeeper pricing & total confirmation (committed `d7e5cc4`, pushed; not yet live-tested)

- **Scope**: shopkeeper availability, item prices and total confirmation for the latest `confirmed` order; the customer receives an itemised bill in their stored language and can accept it, reject it (reopening pricing) or cancel the order. M2 launched text-only; M3 adds voice-note input on top of these flows.
- **State and types** (`state.ts`, `types.ts`, `db/types.ts`, `db/orders.ts`): new `priced` transition `confirmed → priced`; `priced → accepted | confirmed | cancelled | expired`; `Order.pricingDraft`; nullable `orders.pricing_draft` row field and mapping (invalid saved JSON is ignored with a warning rather than failing the order load).
- **Migration** (`supabase/migrations/0002_pricing_draft.sql`): adds nullable `orders.pricing_draft jsonb` with an object-type check. **Unapplied.**
- **Pricing schema and resolver** (`schemas.ts`, `pricing.ts`):
  - `OrderPricing { items[{ position, available, unitPrice, note }], deliveryCharge, total, unclear }` with Zod validation, normalisation, money rounding to 2 decimals and `OrderPricingFormatError`; item prices are per ordered unit.
  - `mergeOrderPricing` combines a new extraction with a saved partial reply (new non-null values win, old values fill gaps, stale qualifiers drop when availability flips).
  - `resolveOrderPricing` requires availability for every item and a shopkeeper-stated total; asks targeted questions for missing availability or total; unavailable items are excluded from the subtotal with price cleared; an unstated delivery charge is derived as `total − item subtotal`; stated prices + delivery must match total within ₹0.01 or the shopkeeper is asked for the correct total; previous per-unit prices are kept when a re-pricing reply only changes the total.
- **Repositories** (`src/lib/db/`): `findCustomerById`; `ensureShop` optionally persists detected shopkeeper language; `findConfirmedOrderForShop` (latest confirmed by `updated_at`); `savePricingDraft`; `priceOrder` (updates item availability/prices/notes, then moves order `confirmed → priced` with delivery/total and clears draft/pending questions); `acceptPricedOrder`; `reopenPricedOrder` (`priced → confirmed`, clears draft); `cancelPricedOrder`.
- **Sarvam 105B pricing extraction** (`llm.ts`): `extractOrderPricing(text, { items, previousTotal, previousPricingDraft })` using a strict JSON schema; instructions cover Hindi/Marathi/English/Hinglish, Devanagari, word numbers, per-unit conversion, carrying forward values, and never computing or inventing a total. Malformed output is retried once; API/network errors propagate immediately.
- **Conversation and notifications** (`conversation.ts`): `classifyPricingReply` (`cancel | accept | reject | other`) with strict accept vocabulary (confirm tokens plus total/bill/sahi/theek/accept/…) and narrow reject vocabulary (nahi/galat/wrong/zyada/number phrases); pricing replies/acks are language-neutral. Added `formatMoney`, `buildPricedBillReply` (itemised lines with quantity, per-unit price, line total; unavailable labels; subtotal when computable, delivery only when >0, total; confirm/reject prompt), `buildPricingIssuesQuestions` / `buildPricingQuestionsReply`, `buildShopkeeperPricingPrompt`, `buildShopkeeperPricingAck`, `buildShopkeeperTotalAcceptedMessage`, `buildShopkeeperTotalRejectedMessage`, `buildShopkeeperOrderCancelledMessage`, `buildTotalAcceptedReply`, `buildTotalRejectedReply`, `buildNoPendingPricingReply`, `buildShopkeeperMediaUnsupportedReply`. `buildShopkeeperNewOrderMessage` now localises to shop language and asks for availability + total.
- **Service flow** (`service.ts`):
  - Shopkeeper reply (text, or voice note from M3) → latest confirmed order; no pending order → no-pending reply; non-audio media → friendly unsupported reply; blank text → pricing prompt (all without calling 105B where applicable).
  - Pricing reply: extract → merge partial draft → resolve. Incomplete or inconsistent → save partial draft when it has data and ask targeted questions in the shopkeeper's language. Complete → `priceOrder` → send itemised bill in the customer's stored language → acknowledge shopkeeper in the shop language. If the customer bill fails to send, reopen `priced → confirmed` best-effort and surface the error; if the shopkeeper ack fails, log only.
  - Customer `priced` reply: accept → `accepted` + notify both sides; reject → `priced → confirmed`, customer is told a new total is coming and shopkeeper is notified with the rejected total and customer message; cancel → `cancelled` + notify both sides; empty/other → re-show the stored bill without an LLM call; non-audio media → friendly unsupported reply (voice notes handled from M3 on). Notification failures stay independent; a failed customer reply still notifies the shopkeeper before rethrowing.
  - Language: detected shopkeeper reply (text or voice transcript from M3) updates the shop's stored preference; the bill uses the customer's stored language; short confirm/reject/cancel acknowledgements do not flip stored preferences.
- **Verification at M2 completion** (26 Dec 2026, local): `pnpm typecheck` pass; `pnpm lint` 0 errors / 4 pre-existing warnings; `pnpm build` pass; **64 pure assertions** (pricing schema/merge/resolve, pricing classification, wording and localisation, state transitions) and **26 mocked-DB/Twilio service scenarios** (full flow, unavailable item + inferred delivery, rejection → reprice → accept, partial draft follow-up, targeted availability question, arithmetic mismatch correction, extraction error, media/no pending, unclear bill replay, priced-order cancel, ack/bill/notification failure independence, language preferences, plus M1 draft regressions). Current totals including M3 are below.
- **Live testing**: committed and pushed as `d7e5cc4` on `main` (Vercel auto-deploys). Live WhatsApp E2E remains blocked on applying both migrations and adding Sarvam/Twilio env keys in production.

### 8. Milestone 3 — voice-note orders with Saaras v4 (committed `7f1e446`, pushed; not yet live-tested)

- **Scope**: inbound voice/audio notes from both customers and shopkeepers. Audio is transcribed with Saaras v4 (`mode: "codemix"`, automatic language detection) and the transcript enters the existing M1 order and M2 pricing flows unchanged. Replies remain text-only; Bulbul voice replies are M4. Photos and other non-audio media keep their friendly unsupported reply. No database migration or schema change.
- **Voice helpers** (`src/lib/orders/voice.ts`):
  - `isAudioContentType` checks the normalised `audio/*` type (case-insensitive, strips parameters); `findVoiceMedia` picks the first audio attachment.
  - `voiceMediaFilename` maps common audio types to an extension (ogg/opus, mp3, mp4, wav, aac, amr, flac, m4a, webm) and defaults to `.ogg`; `normalizeVoiceTranscript` collapses whitespace and returns an empty string for blank output.
- **Service flow** (`src/lib/orders/service.ts`):
  - Before the unsupported-media check, an audio attachment is downloaded from Twilio with Basic auth (`downloadTwilioMedia`) and transcribed with `transcribeAudio({ audio, mode: "codemix" })` (auto language). Logs include message SID, content type, language code and transcript length only — never transcript content; audio is not stored or written to the DB.
  - A non-empty transcript becomes the message text and routes through the same `handleCustomerMessage` / `handleShopkeeperMessage` pipelines: new order extraction, clarifications, confirm/cancel, shopkeeper pricing responses and customer bill acceptance/rejection/cancellation all work from voice notes.
  - Empty transcript, STT failure (including over-30-second audio errors) or Twilio media download failure → localised retry prompt (`buildVoiceEmptyReply` / `buildVoiceTranscriptionFailedReply`) in the sender's stored language; order state is untouched. Voice errors are caught and converted to the friendly fallback rather than reaching the generic error handler.
  - Messages with media but no audio attachment (`hasUnsupportedMedia`) still get the friendly photo/unsupported reply; audio takes priority if an audio attachment is present.
  - Voice language detection (`detectSpokenReplyLanguage`): Devanagari/Marathi markers first, then the Saaras language code (`mr` → marathi, `en` → english, `hi` → hinglish for Roman text, `hi` + Devanagari → hindi), falling back to text detection. Short acknowledgements remain language-neutral so stored preferences are not overwritten; detected spoken language updates customer/shop stored preference like text.
- **Conversation** (`src/lib/orders/conversation.ts`): extracted `isLanguageNeutralReply`; added `detectSpokenReplyLanguage`, `buildVoiceEmptyReply`, `buildVoiceTranscriptionFailedReply` in Hinglish/Hindi/Marathi/English; updated unsupported-media copy for customers and shopkeepers to say text and voice-note orders are supported while photos are coming soon.
- **Verification** (26 Dec 2026, local): `pnpm typecheck`, `pnpm lint` (0 errors, 4 pre-existing warnings) and `pnpm build` pass; **67 pure assertions** and **31 mocked-DB/Twilio/Sarvam service scenarios** pass. M3 coverage: full voice flow (customer voice order → confirm → shopkeeper voice pricing → customer voice acceptance), spoken Marathi/English language selection, empty transcript, download/STT failure fallbacks, uppercase/parameterised audio types and filenames, plus all M1/M2 regressions including photo-unsupported handling.
- **Live testing**: committed and pushed as `7f1e446` on `main` (Vercel auto-deploys). Live WhatsApp E2E remains blocked on applying both migrations and adding Sarvam/Twilio/Supabase env keys in production.

### 9. Documentation

- `README.md`: problem statement, solution, differences, how it works, edge cases, Sarvam model usage, tech stack, Mermaid architecture and order-flow diagrams, data model, environment variables, project structure, getting started, deployment, privacy, testing and evaluation plan, roadmap, limitations.
- `PROGRESS.md` (this file): current status snapshot and working context.

## What is not built yet

The public site, scaffold, Milestone 1 text-order flow, Milestone 2 pricing/total flow and Milestone 3 voice-note input (customer + shopkeeper) are in place. The README roadmap is the source of truth; highest-level gaps:

1. **Live end-to-end verification and deploy** — M1 (`5bf6f53`), M2 (`d7e5cc4`) and M3 (`7f1e446`) are pushed to `main` and Vercel auto-deploys. Migrations `0001_init_schema.sql` and `0002_pricing_draft.sql` are still unapplied, and Supabase/Twilio/Sarvam env vars must be set in Vercel (local `.env` is populated, but verify `TWILIO_WHATSAPP_NUMBER` is WhatsApp-enabled; Twilio Sandbox sender is `whatsapp:+14155238886`). Apply migrations, configure production env vars and the Twilio webhook, then test live.
2. **Outbound voice replies and translation** — inbound voice notes now work (Saaras v4), but Bulbul TTS replies, read-aloud totals and Mayura translation/transliteration are not wired yet; replies are text-only.
3. **Photo orders** — wiring Sarvam Vision to extract handwritten lists and confirm them (photos/other non-audio media currently get a friendly unsupported reply).
4. **Structured substitutions and order completion** — M2 marks unavailable items on the bill and excludes them from the total, but an old → new substitute proposal flow is not built; delivery/payment-mode recording (cash, UPI, udhaar) also remains to be wired.
5. **Udhaar/khata persistence and queries** — schema and balance helper exist; DB operations and voice reminders are not wired.
6. **Samvaad voice call fallback** (stretch) — not started.
7. **Evaluation harness** — dataset starters and plan exist; runner and recorded metrics not built.
8. **Demo video** — pending.
9. **Copy refresh** — the landing CTA still says "the demo video and live link are on the way"; the live link is now up, so update that line when the demo video is ready (or sooner).

## Environment variables

All names are documented in `.env.example`. Never commit real values.

| Variable | Purpose | Exposure |
|---|---|---|
| `SARVAM_API_KEY` | Sarvam AI API subscription key | Server only |
| `TWILIO_ACCOUNT_SID` | Twilio account SID | Server only |
| `TWILIO_AUTH_TOKEN` | Twilio auth token (signature verification + API auth) | Server only |
| `TWILIO_WHATSAPP_NUMBER` | Twilio WhatsApp sender (Sandbox default `whatsapp:+14155238886`) | Server only |
| `SHOPKEEPER_PHONE` | Shopkeeper WhatsApp number | Server only |
| `SHOP_NAME` | Optional shop display name used when the shop record is first created (default `SarvDukaan Kirana`) | Server only |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key | Public |
| `SUPABASE_SECRET_KEY` | Supabase server secret key | Server only |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin override; defaults to `https://sarvdukaan.saibende.in` | Public |

Set these in the Vercel project settings for production; keep local values in `.env` / `.env.local`.

- Local `.env` (ignored) now contains Supabase, Sarvam and Twilio values (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`, `SHOPKEEPER_PHONE`, optional `SHOP_NAME`). Never commit it. The local `TWILIO_WHATSAPP_NUMBER` is set to a Twilio number that must be WhatsApp-enabled; if using the Twilio Sandbox, use its sender `whatsapp:+14155238886`.
- `.env.example` now carries `SHOPKEEPER_PHONE=whatsapp:+918975555385` (kept per user decision and committed); swap back to a placeholder if the public template should not include a real number.
- The Supabase tables do **not** exist yet (REST table checks returned `404 PGRST205`, and even the M1 migration is unapplied); apply `supabase/migrations/0001_init_schema.sql` followed by `supabase/migrations/0002_pricing_draft.sql` before live testing. `0002` adds `orders.pricing_draft`; without it pricing replies that need follow-ups will fail when saving the draft and `priceOrder` will fail when clearing/writing pricing state.

## Commands and checks

```bash
pnpm install
pnpm dev          # local dev server
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit
pnpm build        # production build (cacheComponents enabled)
pnpm start        # serve production build
```

Last verified 26 Dec 2026 (Milestone 3 code, local):

- `pnpm typecheck` — passed.
- `pnpm lint` — 0 errors; 4 warnings in `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` (untracked tooling file, not part of the app, pre-existing baseline).
- `pnpm build` — passed; routes generated: `/`, `/_not-found`, `/api/health`, `/api/webhooks/twilio`, `/apple-icon.png`, `/icon.svg`, `/manifest.webmanifest`, `/opengraph-image.png`, `/robots.txt`, `/sitemap.xml`.
- Pure helper checks (temp Node script, no DB/network): **67 assertions passed** — voice media detection, STT filename mapping, transcript normalisation, spoken-language detection, voice retry/unsupported copy, pricing schema validation, partial-draft merging, price/total arithmetic resolution, pricing classification, bill/shopkeeper notifications, language-neutral acknowledgements and state transitions.
- Mocked-DB/Twilio/Sarvam service scenarios (temp Node harness with module loader): **31 scenarios passed** — M3 full voice flow (customer voice order → confirm → shopkeeper voice pricing → customer voice acceptance), spoken Marathi/English language codes, empty voice transcript, transcription/download failure fallbacks, uppercase/parameterised audio types and mp3 filenames, plus all M2 pricing scenarios and M1 draft regressions (clarification loop, fallback question, greeting/photo/empty, draft edit/cancel/fresh order, language replies, notification independence).
- Live webhook/E2E not yet tested: requires applied Supabase migrations (`0001` + `0002`) + Sarvam/Twilio env keys configured in Vercel/local runtime.
- Earlier live checks (before M1, deploy `b55dcfa`): `/api/health` `200`, invalid Twilio signature `401`, site endpoints live on `https://sarvdukaan.saibende.in`.

## Working conventions and gotchas

- **Ask before commit, push or deploy** unless explicit permission has already been given for that action.
- **Never commit secrets** or `.env` / `.env.local`; rotate any key that is exposed. Keep `SUPABASE_SECRET_KEY`, `SARVAM_API_KEY` and Twilio credentials server-side only.
- **README stays professional and public-facing**; keep internal planning/checklists out of it and update it only for real product/deployment changes.
- **Next.js 16.5.3 differs from older versions** — read the bundled docs under `node_modules/next/dist/docs/` before writing routes or metadata code.
  - `cacheComponents` is enabled: do not use `export const dynamic = "force-dynamic"`. Use `await connection()` in routes that need request-time rendering (see `api/health`).
  - File-based metadata (`opengraph-image.png`, `icon.svg`, etc.) supplies images automatically; leave `openGraph.images` / `twitter.images` unset in layout metadata so they inherit.
  - The webhook uses `after()` from `next/server` (after the empty TwiML response) for slow processing; `export const maxDuration = 60` gives the LLM reply time to finish. Call `after()` before returning.
- **Database writes use the server-only Supabase admin client** (`createSupabaseAdminClient` via `SUPABASE_SECRET_KEY`), never a browser client. PostgREST has no multi-statement transaction, so draft item replacement uses insert-new → update-order → delete-old with compensating cleanups; keep that pattern when adding writes.
- **Do not apply/re-run a migration blindly once applied**; as of 26 Dec 2026 both `0001_init_schema.sql` and `0002_pricing_draft.sql` are still unapplied. New schema changes go in a new migration.
- **Pricing invariants (Milestone 2)**: the shopkeeper must state the final total — the model never computes or invents it. Item prices are per ordered unit; unavailable items are excluded from the subtotal; an unstated delivery charge is derived deterministically as `total − subtotal`; arithmetic mismatches block the bill and ask the shopkeeper. Partial replies live in `orders.pricing_draft` and are cleared on pricing/reopen/cancel. Pricing replies work from text or voice-note transcripts.
- **Voice-note invariants (Milestone 3)**: only `audio/*` attachments are transcribed, with Saaras v4 `mode: "codemix"` and automatic language detection; the transcript feeds the existing order/pricing flows. Empty transcripts, STT/download failures and over-30-second audio get a localised retry prompt without changing order state. Audio is never persisted; photos and other non-audio media still get the unsupported reply, and replies remain text-only until M4 (Bulbul).
- **Windows / PowerShell** is the development shell. Git may warn about LF → CRLF conversion; harmless. pnpm writes progress to stderr.
- **`AGENTS.md`** at the repo root is generated by `next dev` and is intentionally left untracked; do not include it in commits.
- **Visual assets** are hand-coded SVG plus raster icons/share card rendered with headless Chrome from those SVGs. External AI image generation was unavailable (empty API balance), so do not rely on it without checking; keep adding vector art where possible.
- **Twilio Sandbox limits** matter for demos: testers must join the sandbox, opt-ins expire after 3 days of inactivity, and free-form replies only work inside the 24-hour session window. Synchronous Saaras calls are capped around 30 seconds of audio.
- **Repo state**: branch `main` tracks `origin/main`; remote is `https://github.com/SaiBende/SarvDukaan`; `gh` CLI authenticated as `SaiBende`.

## Key files

```text
src/
├─ app/
│  ├─ api/health/route.ts               GET  /api/health
│  ├─ api/webhooks/twilio/route.ts       POST /api/webhooks/twilio (verify, dedupe, ack, after())
│  ├─ globals.css                        Palette, fonts, utilities
│  ├─ layout.tsx                         Fonts + shared metadata
│  ├─ page.tsx                           Landing page composition
│  ├─ robots.ts | sitemap.ts | manifest.ts
│  ├─ icon.svg | apple-icon.png | opengraph-image.png (+ .alt.txt)
├─ components/
│  ├─ brand/logo.tsx                     LogoMark + Logo
│  ├─ icons.tsx                          Shared stroke icons
│  ├─ illustrations/                     kirana-shop, voice-note, list-photo, khata
│  └─ landing/                           Header, hero, how-it-works, order-story,
│                                        features, sarvam-stack, cta, footer
└─ lib/
   ├─ env.ts                             Server env accessors (incl. optional SHOP_NAME)
   ├─ phone.ts                           WhatsApp phone normalisation
   ├─ site.ts                            SITE_URL / metadata constants
   ├─ db/                                client, types, shops, customers, orders, webhook-events
   ├─ orders/                            types, state, khata, schemas, pricing,
   │                                     voice, conversation, service
   ├─ sarvam/                            client, stt, llm, translate, tts, vision
   ├─ supabase/                          admin + browser clients
   └─ twilio/                            client, media download, inbound parser, verify
supabase/migrations/0001_init_schema.sql
supabase/migrations/0002_pricing_draft.sql
evals/                                   README + sample cases
```

## Git history

| Commit | Summary |
|---|---|
| `1fff9f8` | Initial commit: project README and gitignore |
| `ace6581` | chore: scaffold Next.js app with Sarvam AI, Twilio webhook and database schema |
| `b55dcfa` | feat: redesign landing page and configure sarvdukaan.saibende.in metadata |
| `5bf6f53` | feat: WhatsApp text order pipeline (Milestone 1) — committed and pushed to `origin/main` |
| `d7e5cc4` | feat: shopkeeper pricing and total confirmation (Milestone 2) — committed and pushed to `origin/main` |
| `7f1e446` | feat: voice-note orders with Saaras v4 (Milestone 3) — committed and pushed to `origin/main` |

Working tree state: Milestone 3 (including the `.env.example` phone edit per user decision) is committed and pushed. Generated `AGENTS.md` remains untracked and must not be committed. Ask before further commits, pushes or deploys.

## How to resume

1. Read `README.md` (product, architecture, data model, roadmap) and this file.
2. **Before live testing**: apply `supabase/migrations/0001_init_schema.sql` then `supabase/migrations/0002_pricing_draft.sql` in the Supabase SQL editor/CLI (tables didn't exist before; `0001` includes `pending_questions` + `position`, `0002` adds `orders.pricing_draft`). Local `.env` (ignored) already has Supabase, Sarvam and Twilio values; verify `TWILIO_WHATSAPP_NUMBER` is a WhatsApp-enabled sender (Sandbox default `whatsapp:+14155238886`) and `SHOPKEEPER_PHONE` matches the shopkeeper test phone (optional `SHOP_NAME`). Join the Twilio Sandbox from both phones so customer and shopkeeper messages can be delivered.
3. Run `pnpm typecheck`, `pnpm lint`, `pnpm build`; then `pnpm dev` and expose via HTTPS tunnel (or test on Vercel after deploy). Set the Twilio Sandbox inbound URL to `https://<host>/api/webhooks/twilio`.
   - M1 path: "Bhaiya, dedh kilo atta aur ek Parle-G" → item list → reply "haan" → customer confirmation + shopkeeper new-order message; test unclear "2 atta" → question → "2 kilo" → list → confirm; test edit/cancel; test duplicate `MessageSid` (still one order).
   - M2 path: shopkeeper replies by text with availability/prices/delivery/total for the latest confirmed order → customer gets an itemised bill → customer replies "haan" (accepted) or "total galat hai" (back to shopkeeper for repricing) or "cancel". Also test partial pricing follow-up, unavailable item, arithmetic mismatch and reprice.
   - M3 path: customer sends a Hinglish/Hindi/Marathi/English voice note → transcribed order list reply → confirm by voice or text → shopkeeper replies by voice note with availability/prices/delivery/total → customer gets the itemised bill → customer accepts/rejects by voice. Test empty/too-long/unclear voice note → friendly retry with order unchanged; test a photo still gets the unsupported reply.
4. Milestone 3 is committed and pushed (`7f1e446`). Add the env vars (Supabase, Sarvam, Twilio, `SHOPKEEPER_PHONE`, optional `SHOP_NAME`) in Vercel for production, and apply the two migrations. Decide later whether to replace the real-looking `SHOPKEEPER_PHONE` in `.env.example` with a generic placeholder.
5. Next implementation focus: M4 outbound voice replies (Bulbul v4 Flash, OGG/Opus), read-aloud total and Mayura translation/transliteration; then M5 photo orders (Sarvam Vision), khata persistence/reminders, structured substitutions/payment recording, evals and demo video.
