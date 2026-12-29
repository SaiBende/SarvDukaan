# SarvDukaan — Progress & Working Context

_Last updated: 29 December 2026_

Quick snapshot of what exists, what is live, and what comes next. For the full product spec, architecture and roadmap, see [README.md](./README.md).

## At a glance

| Item | Status |
|---|---|
| Live site | **Live** at [https://sarvdukaan.saibende.in](https://sarvdukaan.saibende.in) (Vercel) |
| Repository | [SaiBende/SarvDukaan](https://github.com/SaiBende/SarvDukaan) · `main` · public |
| Hackathon | Sarvam Year-End Hackathon (Dec 25–30, 2026) · Track: Open Initiative |
| Tagline | **Bolo, aur order ho gaya.** |
| Landing page, brand & SEO | ✅ Complete |
| Custom domain & deployment | ✅ Live at [https://sarvdukaan.saibende.in](https://sarvdukaan.saibende.in); user confirmed Vercel redeploy done for prior commits (re-verify `/demo.mp4` after next deploy) |
| Backend scaffold (webhook, SDK wrappers, schema) | ✅ Complete |
| Migrations `0001`–`0005` applied | ✅ User confirmed handled (27–28 Dec 2026); **`0006_m4_media_and_substitutions.sql` and `0007_khata_reminders.sql` are pending application** (`0006` adds `order_items.substitute` + private `sarvdukaan-media` Storage bucket; `0007` adds `customers.last_khata_reminder_at` + khata history index) |
| Milestone 1 — WhatsApp text orders | ✅ Implemented, committed and pushed (`5bf6f53`); local real-Sarvam E2E verified; live WhatsApp customer testing blocked on second phone joining Twilio Sandbox |
| Milestone 2 — shopkeeper pricing & total confirmation | ✅ Implemented, committed and pushed (`d7e5cc4`); live shopkeeper reply verified through Twilio Sandbox |
| Milestone 3 — voice-note orders (Saaras v4) | ✅ Implemented, committed and pushed (`7f1e446`); mocked/harness verified |
| Checkout details + repeat ordering (address, COD/UPI/udhaar, delivery time, 1–2 message confirm) | ✅ Committed and pushed (`a7fc134`); migration `0003` handled per user |
| Reliability batch (audit #1–#7, #9, #12, #15, #16, #18: expiry, locks, rate limit, `#REF`/FIFO, post-confirm edits, guards) | ✅ Committed and pushed (`a7fc134`); migration `0004` handled per user |
| Approved audit fixes (#10, #11, #13, #14, #17, #19–#24: delivery/payment recording, udhaar approval + khata, add-to-confirmed-order, item guards, localised clarifications, Hindi/Hinglish stored split, limits/privacy/timeouts, checked-in tests) | ✅ Committed and pushed (`1fb1449`); migration `0005` handled per user; `pnpm test` added |
| M4 batch — Bulbul voice replies + Mayura, Sarvam Vision photo orders, substitutions, eval runner, landing copy, small fixes | ✅ Committed and pushed (`d1b6dd7`); docs commit `a33fcc1`; migration `0006` pending application |
| M5 - Khata history, shopkeeper khata summary and voice reminders | ✅ Committed and pushed (`9554a8c`); migration `0007` pending application |
| Post-M5 audit hardening (Batches A–C) | ✅ Implemented locally, **uncommitted**; `pnpm test` (**52 tests**), typecheck, lint, build and `eval:offline` pass locally (see section 15) |
| Samvaad voice-call fallback | ⏳ Optional stretch, not built |
| Landing page problem section & demo-video slot | ✅ Committed and pushed (`2302cd4`) with `public/demo.mp4` below the hero; CTA/demo copy refreshed in M4 batch |
| Evaluations runner | ✅ `pnpm eval` / `pnpm eval:offline` over 20-case dataset with metrics; live metrics not yet run |
| Demo video | ✅ Updated local recording (`public/demo.mp4`, ~103 s, ~4.6 MB) with **real Sarvam Bulbul v4 Flash voiceover, customer voice note, bill read-aloud and khata reminder**, showcasing text/voice/photo orders, pricing & substitutions, udhaar/khata history/summary/reminders and safeguards; embedded below hero, **uncommitted** and needs Vercel redeploy |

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
- ⚠️ **Deployment gap found 27 Dec 2026 (resolved per user)**: commit `2302cd4` (landing problem section, demo video, README) had been pushed to `origin/main`, but the live site was serving cached old HTML and `/demo.mp4` returned `404`. User later confirmed Vercel redeploy was done for prior commits; re-verify `/demo.mp4` and the `#demo` section after the next redeploy.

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
  - Deterministic checkout/reliability guards (`guards.ts`): short order refs (`orderRef`/`extractOrderRef`), card-payment detection, payment normalisation, vague/partial address sanitisation, delivery-time validation, reorder/checkout-change intent detection.
  - Order orchestration service (`service.ts`)
- **Database migrations** (`supabase/migrations/`):
  - `0001_init_schema.sql`: `shops`, `customers`, `orders` (with `pending_questions jsonb` array check), `order_items` (with `position`), `khata_entries`, `webhook_events` (unique `message_sid`); index `order_items (order_id, position)`; RLS enabled with no public policies.
  - `0002_pricing_draft.sql`: nullable `orders.pricing_draft jsonb` (object-type check) for partial shopkeeper pricing replies.
  - `0003_checkout_details.sql` (applied per user): `customers.address`, `customers.preferred_payment_mode` (check `cash`/`upi`/`udhaar`), `orders.delivery_address`, `orders.delivery_time`. `orders.payment_mode` already existed from `0001`.
  - `0004_reliability.sql` (applied per user): `conversation_locks` per-phone lease table (RLS enabled), `acquire_conversation_lock(text, integer)` / `release_conversation_lock(text)` RPCs, and `webhook_events (from_phone, created_at desc)` index for rate limiting.
  - `0005_order_completion.sql` (applied per user), `0006_m4_media_and_substitutions.sql` (**pending**), `0007_khata_reminders.sql` (**pending**, M5) — see sections 12–14.
  - `0001`–`0005` are **applied** to Supabase per user confirmation (27–28 Dec 2026; `0001`/`0002` also verified directly). `0006` and `0007` must be run in the Supabase SQL editor before M4/M5 storage, substitution, khata-summary and reminder features work live.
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
- **Repositories** (`src/lib/db/`): `findCustomerById`; `ensureShop` optionally persists detected shopkeeper language; `findConfirmedOrderForShop` (latest confirmed by `updated_at`; replaced in the reliability batch by FIFO `findConfirmedOrdersForShop`); `savePricingDraft`; `priceOrder` (updates item availability/prices/notes, then moves order `confirmed → priced` with delivery/total and clears draft/pending questions); `acceptPricedOrder`; `reopenPricedOrder` (`priced → confirmed`, clears draft); `cancelPricedOrder`.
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

### 9. Checkout details & repeat ordering (implemented locally, uncommitted; extended by section 10)

- **Scope**: fix the existing customer ordering flow so a customer can order repeatedly, checkout takes 1–2 customer messages, and each order captures delivery address, payment preference (COD/cash, UPI/pay now, udhaar/pay later) and delivery time (optional, defaults to ASAP). No change to the shopkeeper pricing/total-confirmation flow beyond showing the new details in messages.
- **Root cause of repeat-order failure**: `findActiveOrder` returned any active order including `accepted`; accepted orders never leave `accepted`, so every later customer message hit the in-progress reply instead of starting a new order.
- **Migration** (`supabase/migrations/0003_checkout_details.sql`): `customers.address`, `customers.preferred_payment_mode`; `orders.delivery_address`, `orders.delivery_time`. Applied per user confirmation (27–28 Dec 2026).
- **Extraction** (`src/lib/sarvam/llm.ts`, `src/lib/orders/schemas.ts`):
  - `ORDER_DRAFT_JSON_SCHEMA` and `OrderDraft` now include nullable `deliveryAddress`, `paymentMode` (`cash | upi | udhaar | null`) and `deliveryTime`.
  - Instructions forbid treating address/payment/time phrases as items, map payment phrases (COD → cash, UPI/online/pay before → upi, udhaar/khata/pay later → udhaar), and add a rule to use piece/packet for single countable packaged items instead of asking.
  - `normalizePaymentMode` defensively maps free-form payment strings; `normalizeOrderDraft` defaults missing fields to `null` so older shapes still parse.
  - Draft follow-up calls pass `previousCheckout` (`deliveryAddress`, `paymentMode`, `deliveryTime`) along with existing items/questions; update rules say to return existing items unchanged when the reply only supplies checkout details and keep unmentioned fields.
- **Repositories** (`src/lib/db/`):
  - `updateCustomerCheckoutDefaults` saves a customer's latest non-empty address/payment preference (nulls ignored; failures are logged and never fail the order).
  - `createDraftOrder` and `replaceDraftOrderItems` accept/store `deliveryAddress`, `paymentMode`, `deliveryTime`; compensation on replace failure restores the previous checkout values too.
- **Conversation** (`src/lib/orders/conversation.ts`):
  - New localised copy in Hinglish/Hindi/Marathi/English: checkout checklist intro, ask-address, ask-payment (COD/UPI/Udhaar), optional delivery-time hint, detail labels, ASAP fallback, payment labels, confirmed header, accepted-order status.
  - `buildOrderReviewReply` shows items + every open item question + missing address/payment together in one reply.
  - `buildConfirmedOrderReply` shows items, address, payment and delivery time (ASAP when unset).
  - `buildPricedBillReply`, `buildShopkeeperNewOrderMessage` and `buildShopkeeperTotalAcceptedMessage` include address/payment/delivery-time lines.
- **Service flow** (`src/lib/orders/service.ts`):
  - A new order auto-confirms and notifies the shopkeeper as soon as items are clear and address + payment are available; otherwise it replies once with items and all missing info. Missing delivery time is shown as ASAP.
  - Repeat customers reuse saved `customers.address` / `preferred_payment_mode` when the new message does not restate them, so an item-only message can confirm in one step. New address/payment in a message become the new saved defaults.
  - While an earlier order is `confirmed` or `accepted`, a message with new items starts and confirms a new order (new extraction, no previous-draft context); a non-order message (e.g. "thanks") gets a status reply (`order accepted` or `order in progress`). Only a `draft` or `priced` order still captures the next message.
  - Draft follow-up replies that supply only checkout details keep existing items; combined item-question + checkout replies still merge through `extractOrderItems` with `previousItems` / `previousQuestions` / `previousCheckout`.
- **Known limitation (resolved in section 10)**: the shopkeeper pricing flow originally targeted only the latest `confirmed` order by `updated_at`, so an older confirmed order could be stranded. The reliability batch replaces this with FIFO pricing plus `#REF` targeting.
- **Open question**: user mentioned delivery time being "free for some time etc." — currently this is modelled as a per-order `deliveryTime` text preference (optional, defaults to ASAP). If it means a shop-level free-delivery window/offer, that needs a separate design.
- **Verification at checkout-flow stage (27 Dec 2026, local)**:
  - `pnpm typecheck`, `pnpm lint` (0 errors; 4 pre-existing warnings in untracked `.github/modernize/...`) and `pnpm build` pass.
  - New mocked service suite (`m4-checkout-test.mjs` in temp): **14 scenarios pass** — payment normalisation, first order asks items + address + payment together then confirms on message 2, one-message full checkout, repeat order after accepted using saved address/payment (ASAP default), new order while previous confirmed, checkout-only follow-up, combined item question + checkout, accepted-order greeting status, draft cancel, Hindi copy, saved address reuse, voice-note order with full checkout, priced bill/reject/reprice/accept with details, greeting prompt.
  - Real-Sarvam live LLM harness (temp, no DB/Twilio network): extraction correctly captured address/payment/time from Hinglish/Hindi-style messages, 2-turn flow confirmed on turn 2, single-message full checkout confirmed immediately, "pay later" mapped to `udhaar`.
  - The older `m2-service-test.mjs` (31 scenarios) encodes the previous explicit "haan to confirm draft" flow and auto-confirm-without-checkout assumptions, so it no longer passes as-is; it needs rewriting around the new auto-confirm flow. Pure tests (`m2-tests.mjs`, 67 assertions) still pass.

### 10. Reliability & stability batch (audit items #1–#7, #9, #12, #15, #16, #18 — implemented locally, uncommitted)

- **Scope**: approved stability batch on top of checkout/repeat ordering. No new customer-facing features beyond guards/clarifications and post-confirmation controls; shopkeeper pricing/total flow is unchanged except FIFO/ref handling and truthful notifications.
- **Migration** (`supabase/migrations/0004_reliability.sql`): `conversation_locks` (phone primary key, `locked_until`, `updated_at`, RLS enabled) + `acquire_conversation_lock(text, integer)` / `release_conversation_lock(text)` RPCs, and index `webhook_events (from_phone, created_at desc)` for rate limiting. Applied per user confirmation (27–28 Dec 2026).
- **New deterministic helpers**:
  - `src/lib/orders/guards.ts`: `orderRef` (last 6 alphanumerics of order id, uppercased) / `extractOrderRef`; `mentionsCardPayment`; `paymentModeFromText`; `isVagueAddress`; `normalizeDeliveryAddressText`; `sanitizeDeliveryAddress` (vague/same-address fallback, partial flat/house merge with saved address); `validateDeliveryTime`; `isReorderIntent`; `isCheckoutChangeIntent`.
  - `src/lib/db/locks.ts`: `tryAcquireConversationLock`, `releaseConversationLock`, `withConversationLock` (per-phone lease, 90s TTL, 25s max wait, 350ms+ retry loop, release in `finally`).
- **Expiry (#1, #15)**: `expireStaleOrdersForCustomer` / `expireStaleOrdersForShop` opportunistically mark stale `draft` orders older than 60 minutes and stale `confirmed`/`priced` orders older than 24 hours as `expired`, clearing pending questions and pricing drafts. Runs before customer and shopkeeper flows; a stale confirmed order is skipped for shopkeeper pricing without an LLM call.
- **Multiple confirmed orders + `#REF` / FIFO (#2)**: `findConfirmedOrdersForShop` returns confirmed orders oldest first (`created_at`, then `id`; limited to 20). The shopkeeper sees pending refs; a reply with a `#REF` targets that order, and a reply without one prices the oldest confirmed order. Unknown refs get a no-matching-order reply without calling the extraction model. Order refs are included in shopkeeper prompts/acks and customer confirmations/bills/status/cancel messages. Customer extraction prompts ignore stray `#REF` text.
- **Post-auto-confirm cancel/status/edit (#3, #18)**: `cancelActiveOrder` and `updateOrderCheckoutDetails` work on `confirmed`, `priced` and `accepted` orders; state transitions allow active → `cancelled` and active → `expired`. Status and cancel messages are answered locally (no extraction call) with a ref-aware reply and, for cancel, notify the shopkeeper. Other customer messages on confirmed/accepted orders that mention checkout changes use the extraction model with `previousCheckout` only, update the order, save new defaults, notify the shopkeeper and reply with updated details. Edits on a `priced` order update the order in place, keep the existing total, notify the shopkeeper and resend the updated details/bill; an invalid delivery time asks for clarification and leaves the old value. cancel/ack/short-circuit handling prevents stray LLM calls.
- **Split-message race (#4)**: `processInboundWhatsAppMessage` serializes processing per normalized sender phone via `withConversationLock`, so two quick messages (for example item list then address/payment) run in order and merge into one order rather than racing into duplicates. Duplicate webhook `MessageSid` protection remains in the route.
- **Address validity/defaults (#5)**: vague values (“home”, “ghar”, “same address”) use the saved address when one exists, otherwise trigger an address question; a partial correction such as “Flat 4B” merges with the saved full address. Customer address/payment defaults are saved only when an order is confirmed (or an explicit address/payment-only first message is received), not while a draft is incomplete. Reorder fallback and saved defaults are handled consistently.
- **Payment/card guards (#6)**: `normalizePaymentMode` now maps only explicit COD/cash, UPI/pay now/pay before/online, and udhaar/khata/pay later; card/Visa/Master mentions and vague timing words (`after`, `before`, `later`) return `null`. `mentionsCardPayment` overrides a model misclassification, and the customer gets a localised “cards not supported, choose COD/UPI/Udhaar” clarification instead of silently storing cash/udhaar. Payment clarification combines with missing address/payment/details in the normal review reply.
- **Truthful shopkeeper notifications (#7)**: `confirmDraftAndNotify` sends the shopkeeper notification first and records success/failure. The customer still receives the confirmed order (with `#REF` and full details), but if the shopkeeper message failed the header truthfully says the notification could not be sent / order is saved, rather than “sent to shopkeeper”.
- **Reorder “same as last time” (#9)**: `findLastReorderableOrder` returns the latest `accepted`/`delivered` order for the customer (newest `created_at`). A reorder intent message rebuilds a new draft from those items without an extraction call, uses saved customer defaults (falling back to the previous order’s address/payment), resets delivery time to ASAP (`null`), and goes through the normal auto-confirm/review path; no previous order gets a localised “no previous order” reply. New orders are still allowed while older orders are `confirmed`/`accepted`.
- **Delivery-time validation (#12)**: `validateDeliveryTime` accepts common English/Hinglish/Marathi/Devanagari phrases (minutes/hours, am/pm/baje, today/tomorrow/evening, weekdays, dates, relative terms); empty/`asap` maps to `null` (ASAP). Impossible or unclear values (for example “kabhi nahi”, “yesterday”, “someday”, “whenever”) are flagged invalid, not stored, and ask a localised clarification while blocking auto-confirm; a valid follow-up confirms.
- **Rate limiting + local short-circuits (#16)**: before taking the lock, `countRecentWebhookEvents` counts inbound webhook events from the sender in the last 60s; more than 15 skips the message with no lock, model call or outgoing reply. Exactly 15 still processes. If counting fails it logs and continues (fail-open so legitimate messages are not blocked). Pure greetings/thanks/acks are answered with local templates without calling Sarvam: customer greeting prompts for items, thanks/ack keeps context; shopkeeper greeting/thanks lists pending orders (or says none are pending); priced-order ack/greeting replays the stored bill.
- **Prompt/schema/repository updates**: `llm.ts` prompts cover card rejection, immediate checkout answers, address merging/saved defaults, ignoring `#REF`, the `previousCheckout`-only edit path, and `deliveryTime: null` for ASAP. `schemas.ts` truncates address (500) / time (160) and tightens payment normalisation. `webhook-events.ts` adds `countRecentWebhookEvents`. `orders.ts` adds expiry/FIFO/reorder/cancel/edit functions and removes `findConfirmedOrderForShop`; `customers.ts` keeps defaults update narrow. `db/index.ts` exports locks.
- **Verification (27 Dec 2026, local)**:
  - `pnpm typecheck` — passed.
  - `pnpm lint` — 0 errors; 4 pre-existing warnings in untracked `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`.
  - `pnpm build` — passed (same routes as before; `/`, `/api/health`, `/api/webhooks/twilio`, metadata files).
  - Pure assertions (`m2-tests.mjs`, temp harness): **67 passed**.
  - Checkout mocked-service suite (`m4-checkout-test.mjs`, temp harness): **14 scenarios passed** (all prior checkout/repeat/voice scenarios still pass with the new guards).
  - Stability mocked-service suite (`m4-stability-test.mjs`, temp harness): **15 scenarios passed** covering payment narrowing/delivery-time/address/reorder pure helpers; 60-minute draft expiry; 24-hour priced/confirmed expiry; FIFO pricing + `#REF` targeting + unknown ref; cancel/status after auto-confirm; confirmed checkout edits; price-order checkout edits; split-message lock serialization; vague/partial/address-only handling and defaults; card rejection; failed shopkeeper notification copy; “same as last time” reorder; invalid delivery time clarification; rate limit >15; threshold 15 still processes; pure greetings/thanks short-circuit.
  - Real-Sarvam live LLM harness was last run for checkout extraction only (not rerun after the stability guards); live WhatsApp E2E remains blocked on applying `0003` + `0004`, Vercel redeploy and a second phone joining the Twilio Sandbox.
- **Deferred audit items (implemented next in section 12)**: #10 delivered/payment recording, #11 udhaar approval/khata, #13 LLM clarifying language, #14 message length/limits, #17 stored Hindi/Hinglish distinction, #19 item ambiguity/absurd quantity, #20 add-to-confirmed-order behaviour, #21–#24 reliability/PII/tests-in-repo.

### 12. Approved audit fixes #10, #11, #13, #14, #17, #19–#24 (committed and pushed as `1fb1449`)

- **Scope**: finish every remaining approved fix from the stability audit, with deterministic safeguards and checked-in tests. Images/photos and voice replies stay out of scope.
- **Migration** (`supabase/migrations/0005_order_completion.sql`, applied per user confirmation 27–28 Dec 2026): adds `orders.delivered_at`, `orders.payment_status` (`pending`/`paid`/`udhaar`, default `pending`), `orders.payment_recorded_at`, `orders.udhaar_status` (`pending`/`approved`/`rejected`, only when `payment_mode='udhaar'`, constraint `orders_udhaar_status_payment_check`), backfills existing udhaar orders to `pending`; adds unique partial indexes `khata_entries_order_udhaar_unique` and `khata_entries_order_payment_unique`; changes `customers.language` and `shops.language` defaults to `hi-Latn-IN`; scrubs existing `webhook_events.payload` to allowlisted metadata only.
- **Order completion / payment recording (#10)**:
  - `src/lib/db/orders.ts`: `toOrder` maps the new completion fields (with safe defaults for legacy rows); `acceptPricedOrder` resets `payment_status='pending'`/`payment_recorded_at=null` and sets `udhaar_status='pending'` for udhaar orders (cleared otherwise); `findOrdersForShopCommands` returns active orders awake-first plus recent delivered orders (ref targeting and idempotent repeats); new `markOrderDelivered`, `recordOrderPayment`, `approveOrderUdhaar`, `rejectOrderUdhaar`, `addItemsToConfirmedOrder`. `replaceDraftOrderItems` keeps `udhaar_status` consistent with `payment_mode` and compensates new checkout fields on rollback.
  - `src/lib/orders/guards.ts`: `parseShopkeeperCommand` parses explicit commands (`delivered`, `paid` / `payment received`, `approve`, `reject`, optional `#REF`, Hinglish/Devanagari forms) without catching normal pricing replies; `orderRef` targeting; `isKhataIntent` + `isKhataBalanceQuery` (bare "khata"/"udhaar" during a draft/priced payment prompt is treated as the payment choice, not a balance query).
  - `src/lib/orders/service.ts`: shopkeeper command handler supports `delivered`, `paid`, `approve`, `reject` with optional combined actions (`approve and delivered`), targets by `#REF` or FIFO, blocks delivery/payment until udhaar is approved, tells the shopkeeper when an order is not accepted yet or no order matches, and sends independent customer/shopkeeper notifications. Repeated deliver/paid/approve commands are idempotent and do not re-notify the customer. Customer acceptance of a udhaar order adds a pending-approval note; the shopkeeper's accepted-total message includes `approve #REF`/`reject #REF` instructions. Rejected udhaar asks the customer to choose COD/UPI; switching an accepted udhaar order to COD/UPI clears its khata entries; the new `orders` fields are shown/handled through existing status/details replies.
- **Udhaar approval / khata persistence (#11)**:
  - New `src/lib/db/khata.ts` (exported from `src/lib/db/index.ts`): `listKhataEntries`, paginated `getKhataBalance` (all entries, not capped at one PostgREST page), idempotent `recordKhataUdhaar`/`recordKhataPayment` (unique violations treated as already recorded), `deleteKhataEntriesForOrder`.
  - `approveOrderUdhaar` inserts the order charge then marks `udhaar_status='approved'`, `payment_status='udhaar'`; `recordOrderPayment` inserts the matching khata repayment for approved udhaar then sets `payment_status='paid'`; retries are safe via the partial unique indexes. Customer khata balance queries ("mera khata kitna hai", "khata") are answered locally without a model call; `calculateKhataBalance` semantics unchanged.
- **Clarifying-question language (#13)** & **language split (#17)**:
  - `toStoredLanguage("hinglish")` now stores `hi-Latn-IN`, while Devanagari Hindi stores `hi-IN`; `replyLanguageFromStored` maps both back correctly (and remains backwards compatible for old `hi-IN` rows by treating them as Hindi; existing users update on their next detected non-neutral message). `db/customers.ts` + `db/shops.ts` docs updated; `sanitizeProfileName` applied in customer/shop name paths (`customerDisplayName` sanitises both stored and message names).
  - `conversation.ts`: `sanitizeClarifyingQuestions` validates model-generated questions against the reply language/script and replaces foreign-language or wrong-script questions with localised `clarifyGeneric` copy (capped at 8, length-capped, deduped). `buildItemGuardQuestions` gives deterministic localised guard questions; `buildOrderItemsAddedReply`, `buildOrderTooManyItemsReply`, all completion/udhaar/khata builders added across Hinglish/Hindi/Marathi/English; `buildShopkeeperTotalAcceptedMessage` accepts `udhaarPending` and appends approve/reject instructions.
- **Item guards / add-to-confirmed-order (#19, #20)**:
  - `findItemIssues` flags vague item names ("saman", "kuch", quantity-only) and implausible quantities (weight/volume >100 kg/L, small units >100000, count units >500, unknown >1000); `mergeAddedOrderItems` merges matching name+unit lines and appends new lines. Guards block auto-confirm (`isDraftItemsConfirmable`), feed `resolveQuestions`/`orderDraftQuestions`, and produce localised questions in the review reply or add-to-order flow.
  - While the active order is `confirmed` (not yet priced), new item messages are treated as additions to that order unless `isExplicitNewOrderIntent` ("new order", "naya order", "alag order", etc.) is present; extraction uses the confirmed order's checkout context, checkout edits are applied to the same order, matching lines merge quantities, total lines are capped at 25 (`buildOrderTooManyItemsReply`), and the shopkeeper gets an updated-order message. Items sent while the order is `accepted` or an explicit new order start a fresh order; existing draft/priced flows are unchanged.
- **Limits, reliability, privacy, timeouts (#14, #21–#24)**:
  - New `src/lib/orders/limits.ts` centralises caps; `src/lib/privacy.ts` provides `sanitizeWebhookPayload` (allowlist `MessageSid`, `SmsMessageSid`, `AccountSid`, `MessageType`, `MessageStatus`, `NumMedia`, `NumSegments`, `ChannelPrefix`, `ChannelTo`), `maskPhone`, `redactSensitiveText`, `sanitizeProfileName`, `truncateText`, `safeSlice`; `src/lib/async.ts` provides `withTimeout` (TimeoutError); `src/lib/twilio/message.ts` provides `splitWhatsAppText` (prefers paragraph/line/space boundaries, surrogate-safe, max 4 chunks / ~1500 chars, ellipsis if capped).
  - Webhook route: streamed body read with 64 KB cap (413), sanitized audit payload passed to `recordWebhookEvent`, redacted error logs. Inbound parser: caps `NumMedia` at 5, body at 2000 chars, URL/content-type lengths, sanitizes profile name. Service: truncates inbound text/transcript to 2000 chars, sanitizes display names, redacts error logs via `errorMessage`. Twilio client: `sendWhatsAppMessage` sends ordered chunks sequentially (media on last chunk); `downloadTwilioMedia` aborts/time-boxes at 20s and rejects media over 10 MB using content-length + actual byte check. Sarvam wrappers: shared 35s overall LLM deadline across extraction retries, 25s STT timeout, input truncation, and JSON schema `maxItems`/`maxLength`/`maximum` bounds. Orders schemas enforce field/array caps with safe truncation.
- **Checked-in tests (#24)**: `tests/` now holds `loader.mjs` (resolves `@/` + `.ts`, stubs DB/Twilio/Sarvam/STT for service mode), `stubs/` (in-memory DB/Twilio/Sarvam/STT with the new khata/completion APIs and `hi-Latn-IN` defaults), `pure.test.mjs` (13 tests: privacy, parser caps, timeout, splitting, commands/guards, merging, language split, clarification localisation, reply builders, schema truncation, khata math) and `service.test.mjs` (9 scenarios: cash deliver/payment + idempotency, udhaar approval/khata/payment, rejection → COD, approved udhaar → UPI khata cleanup, add-to-confirmed merge/cap/explicit new order, item guards + foreign-question localisation, stored language split, limits/name sanitisation/khata intent edge cases, command guards). `package.json` adds `pnpm test` (`node --no-warnings --conditions=react-server --import ./tests/loader.mjs --test tests/pure.test.mjs tests/service.test.mjs`).
- **Verification (27 Dec 2026, local)**:
  - `pnpm typecheck` — passed.
  - `pnpm lint` — 0 errors; 4 pre-existing warnings in untracked `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`.
  - `pnpm test` — **23 tests passed** (14 top-level: 13 pure + 1 parent with 9 service subtests; all green).
  - Existing temp harness suites: pure assertions **67 passed**; checkout mocked service **15 scenarios passed** (updated for add-to-confirmed-order + explicit new order); stability mocked service **15 scenarios passed** (updated FIFO/partial-address tests to use explicit "naya order").
  - `pnpm build` — passed (run after docs edits in final verification; rerun confirmed green).
- **Live follow-up (historical at `1fb1449`)**: `0003`–`0005` were later applied per user confirmation; see top snapshot for pending `0006`/`0007` and current deploy/live-test state.

### 13. M4 batch — voice replies, Mayura, Vision photo orders, substitutions, evals, landing & small fixes (committed and pushed as `d1b6dd7`)

- **Scope**: finish Milestone 4 infrastructure and polish: Bulbul v4 Flash voice replies (OGG/Opus) with read-aloud totals, Mayura translation/transliteration, Sarvam Vision photo orders (customers + shopkeeper pricing photos), explicit old → new substitutions, runnable evaluation runner + metrics over a 20-case dataset, stale landing/demo/README copy, post-delivery `status` lookup from latest order, and a friendly >25-item reply.
- **Migration** (`supabase/migrations/0006_m4_media_and_substitutions.sql`, **unapplied**): adds nullable `order_items.substitute text`; creates private Storage bucket `sarvdukaan-media` (1 MB limit, `audio/ogg` allowed) for short-lived voice-reply files. Apply after `0005` in the Supabase SQL editor. `SUPABASE_MEDIA_BUCKET` can override the bucket name.
- **Voice replies + Mayura**:
  - `src/lib/orders/voice-reply.ts`: per-language Bulbul v4 Flash profiles (`hinglish`/`hindi` → `hi-IN` + `ritu_hi_customer`; `marathi` → `mr-IN` + `ishita_mr_conversational`; `english` → `en-IN` + `ishita_en_customer`), reply text cleanup/truncation (1,200 chars, `₹` → rupaye/rupees), Mayura transliteration of Roman Hinglish → Devanagari (`en-IN` → `hi-IN`, `spokenForm: true`) before speech, OGG/Opus synthesis at 24 kHz with preprocessing, upload + one-hour signed URL via `src/lib/supabase/storage.ts` (private bucket, random object paths). Any TTS/transliteration/storage failure logs a sanitized warning and returns null so the caller sends text only. `VOICE_REPLIES_ENABLED=false` disables voice replies; `serverEnv.voiceRepliesEnabled()` default true; `serverEnv.mediaBucket()` default `sarvdukaan-media`.
  - `src/lib/sarvam/tts.ts` and `translate.ts`: added timeouts (15s each, plus `identifyLanguage`), TTS `enable_preprocessing`, translate `output_script`/`numerals_format`.
  - Service `replyToCustomer`/`replyToShopkeeper` accept `{ language, voice, spokenText }`; Bulbul voice notes are attached to customer confirmations, shopkeeper new-order notifications, and the priced bill (read-aloud total via `buildPricedBillSpeech`, including delivery and substitutions) using the existing Twilio `mediaUrl` attachment on the last chunk.
  - Mayura question localisation (`src/lib/orders/localize.ts`): model-generated clarifying questions that don't match the recipient's language/script are translated with Mayura (`source: "auto"`, target `hi-IN`/`mr-IN`/`en-IN`; Hinglish uses `hi-IN` + `roman` output script); failed translations fall back to localised generic questions. Used for draft clarifications and shopkeeper pricing unclear questions. `questionMatchesReplyLanguage` distinguishes Marathi Devanagari markers.
- **Photo orders (Sarvam Vision)**:
  - `src/lib/orders/photo.ts`: `isImageContentType` (image/* except SVG), `findImageMedia`, `imageMediaFilename`, `visionLanguageForReplyLanguage`.
  - `src/lib/sarvam/vision.ts`: refactored shared poll loop; added `extractDocumentText` that calls `docAi.getResults(jobId, { format: "json" })` and assembles text blocks in page/reading order. Webhook-safe bounds: 30s default (`MAX_VISION_PARSE_MS`), 1.5s polling, each SDK step wrapped in `withTimeout`.
  - Service: when no audio is present and an image is attached, download from Twilio in memory, call Vision, merge extracted text with any caption, detect language from caption/photo, and feed into the normal customer extraction or shopkeeper pricing flow. Mixed attachments use the first image; only non-image/non-audio media gets the updated unsupported-media reply. Vision failure/empty text sends localised photo retry copy (`buildPhotoExtractionFailedReply` / `buildShopkeeperPhotoExtractionFailedReply`) without touching order state. Updated `mediaUnsupported`/`shopMediaUnsupported` copy in all 4 languages (no more "coming soon").
- **Substitutions**:
  - `orderItemPricingSchema` / `normalizeOrderPricing` add explicit `substitute` (nullable, max note length; cleared when `available: true`). `ORDER_PRICING_JSON_SCHEMA` requires `substitute`; prompt asks for replacement name when out of stock, not in `note`; `PricingItemContext` includes current substitute.
  - `mergeOrderPricing` carries substitute while unavailable, drops it on availability flip/available; `hasPricingData` counts it; `resolveOrderPricing` outputs `substitute` on unavailable resolved items. DB `order_items.substitute` mapped through `OrderItem`/`OrderItemRow`/`priceOrder` (`PriceOrderItemInput.substitute`) and test stub.
  - `conversation.ts`: `PricedBillItem` accepts `substitute`; `buildPricedBillReply` adds a 4-language old → new substitution block (`atta → Britannia atta`) plus confirm/reject note, and `buildPricedBillSpeech` reads total/delivery/payment/substitutions aloud. Stored bill replays keep substitutions; accepting the total accepts the displayed substitution; rejecting reopens pricing for the shopkeeper.
- **Small fixes**:
  - `findLatestOrderForCustomer` in `db/orders.ts` (+ test stub): when no active order, `status` questions answer from the latest order in any status (for example delivered) without calling the model; no orders gets `buildNoPreviousOrderReply`. Draft and priced orders also answer status locally.
  - `OrderTooManyItemsError` in `schemas.ts`: `normalizeOrderDraft` throws it before Zod max validation when extracted items > 25; `ORDER_DRAFT_JSON_SCHEMA` allows up to 50 (`MAX_EXTRACTED_ORDER_ITEMS`) so the model can return all items; prompt says return every item up to 50; `extractOrderItems` rethrows this error without retry; `extractCustomerOrder` service helper catches it at every customer extraction call site and replies `buildOrderTooManyItemsReply(25, language)`.
- **Evaluation runner**:
  - `evals/run.mjs` + `evals/loader.mjs`; `package.json` scripts `pnpm eval` and `pnpm eval:offline`. Live mode uses real `extractOrderItems` (needs `SARVAM_API_KEY`) and reports extraction exact match + item precision/recall/F1, clarification quality, latency (105B avg/p50/p95/max; other stage slots null), safety (invented items/extra items; invented prices = 0 by schema), errors; `--offline` validates dataset and prints stats; `--out` writes JSON report; `--file`, `--limit`, `--help`.
  - Expanded `evals/orders.sample.jsonl` from 10 to 20 Hindi/Marathi/Hinglish cases; rewrote `evals/README.md` with runner usage and metric definitions. Offline validation passed on 20 cases.
- **Landing/docs/copy**:
  - `src/components/landing/cta.tsx`: removed "in active development"; refreshed copy/checks (Voice · Photo · Text).
  - `src/components/landing/demo-video.tsx`: updated description/footer to full Sarvam stack; replaced "Demo video coming soon" fallback with a live-flow fallback; local `public/demo.mp4` still present (~33 MB) and used when `NEXT_PUBLIC_DEMO_VIDEO_URL` is unset.
  - `.env.example`: added `SUPABASE_MEDIA_BUCKET=sarvdukaan-media` and `VOICE_REPLIES_ENABLED=true` (kept existing `SHOPKEEPER_PHONE` value; still an open question).
  - `README.md`: updated status, solution, how-it-works, edge cases, Sarvam usage, engineering notes, data model, env vars, project structure, migrations, privacy, testing/evaluation, roadmap ticks (substitutions, Mayura, photo, voice replies, read-aloud total, eval runner) and limitations.
- **Tests stubs**: `tests/loader.mjs` now stubs `@/lib/sarvam/tts`, `translate`, `vision`, `@/lib/supabase/storage`; new stubs `tts.mjs`, `translate.mjs`, `vision.mjs`, `storage.mjs`; `twilio.mjs` records `mediaUrl`; `db.mjs` adds `findLatestOrderForCustomer` and `substitute` fields. Added pure tests (order limit, substitution normalize/merge/resolve, bill/speech/photo builders all languages, image helpers, speech sanitisation/profiles) and service scenarios (post-delivery status, >25 friendly reply, voice replies + Mayura transliteration + TTS fallback + opt-out, Mayura question translation, customer photo + mixed attachments + failure + unsupported, shopkeeper photo pricing, substitutions stored/billed/replayed/accepted).
- **Verification (28 Dec 2026, local)**: see "Commands and checks" below after running typecheck/lint/test/build + `pnpm eval:offline`.
- **Not yet done**: apply `0006_m4_media_and_substitutions.sql`; live voice/photo/substitution/E2E verification; live `pnpm eval` run with Sarvam credits.

### 14. M5 — Khata history, shopkeeper khata summary and voice reminders (committed and pushed as `9554a8c`)

- **Scope**: make khata useful day to day for both sides: customers can list recent khata entries, the shopkeeper can see who owes what (with last reminder dates), and the shopkeeper can send localised Bulbul voice reminders to one customer or a capped batch. All reporting/reminder parsing and message building is deterministic and local (no model calls).
- **Migration** (`supabase/migrations/0007_khata_reminders.sql`, **pending application**; apply after `0006`): adds nullable `customers.last_khata_reminder_at timestamptz` and `khata_entries (customer_id, created_at desc)` index for recent-first history lookups.
- **Data access** (`src/lib/db/khata.ts`, `src/lib/db/types.ts`, test stub):
  - `CustomerRow.last_khata_reminder_at` nullable timestamp.
  - `listRecentKhataEntries(db, customerId, limit)` returns newest-first entries (bounded 1–50; deterministic `created_at desc, id desc`).
  - `getShopKhataSummary(db, shopId)` pages all shop customers and khata entries (in customer chunks) to compute per-customer positive outstanding balances, entry counts, last activity and `lastRemindedAt`, sorted largest balance first, plus `totalOutstanding`.
  - `markCustomerKhataReminded(db, customerId)` sets `last_khata_reminder_at` to now (called only after a successful reminder send; timestamp errors are logged and non-fatal).
- **Guards** (`src/lib/orders/guards.ts`):
  - Expanded khata query vocabulary (`summary`, `report`, `list`, `details`, `statement`, `history`, `entries`, `ledger`, `records`, `hisaab`, `transactions`, `outstanding` and Devanagari/Marathi equivalents) and added `isKhataHistoryIntent`.
  - `isShopkeeperKhataSummaryIntent` uses dedicated narrower patterns so pricing replies such as `udhaar wala hai, total 170` are not hijacked as summary requests (notably `total` is excluded).
  - `parseKhataReminderCommand` parses `remind khata all`, `khata reminder <phone>`, `udhaar yaad dilao sabko` and Devanagari/Marathi forms; extracts a single 4–15 digit phone run (single formatted `+91 98765 43210` allowed) and slices an overlong 12-digit `+91...` to its last 10 digits (preserves genuine 10-digit numbers that start with `91`). Later hardened in section 15 to reject ambiguous `all`+number and multiple-number targets.
- **Helpers and limits**: `src/lib/orders/khata.ts` adds `formatKhataDate` (short IST date like `29 Dec`; empty string for missing/invalid dates). `src/lib/orders/limits.ts` adds `MAX_KHATA_HISTORY_ENTRIES = 8`, `MAX_SHOP_KHATA_ACCOUNTS = 20`, `MAX_KHATA_REMINDERS_PER_BATCH = 5`.
- **Conversation builders** (`src/lib/orders/conversation.ts`): four-language copy and builders for customer history (balance + up to 8 entries newest first, `+` udhaar / `-` payment, optional `#REF`, “older entries” note), shopkeeper summary (total outstanding, count, per-customer balance + phone/name + last reminded date, truncation note, reminder command hint), reminder message (named/generic with shop name and balance), reminder result (sent list, failure note, remaining count), reminder usage/ambiguous/no-pending/all-clear replies.
- **Service flow** (`src/lib/orders/service.ts`):
  - Customer `handleKhataQuery` returns balance + recent history when `isKhataHistoryIntent` matches, otherwise the existing balance reply; still works during an open draft/priced order while bare payment-choice replies like `khata` stay on the order flow.
  - Shopkeeper routing parses reminder commands first, then khata summary, then pending-order pricing. Summary returns up to 20 accounts with total outstanding and last reminder dates.
  - `handleKhataReminderCommand` handles suffix targeting (unique match required; no pending balance or ambiguous matches get clear replies), missing target usage hint, and `all` batching. Reminder targets are selected with `selectKhataReminderTargets`: never-reminded customers first (then oldest `lastRemindedAt` once everyone has at least one reminder), capped at 5, so repeated `remind khata all` reaches remaining customers without re-sending the previous batch; remaining count is reported (later hardened in section 15 to include failed sends). Sends are sequential with per-target try/catch isolation, use the customer's stored language via `replyToCustomer(..., { language, voice: true })` (Bulbul voice note with silent text fallback), and mark the timestamp only after a successful send.
- **Docs/landing**: `README.md` status/scope/edge cases/Sarvam usage/engineering notes/data model/migrations/testing checklist/roadmap/limitations/future plans updated for M5; `src/components/landing/features.tsx` khata card no longer calls voice reminders a planned extension.
- **Tests**: added pure coverage in `tests/pure.test.mjs` (history/summary/reminder guards, parsers, date formatting, all-language history/summary/reminder builders) and service coverage in `tests/service.test.mjs` (history newest-first + cap 8 + empty + during draft; shopkeeper summary excluding zero balances and showing last reminder date without model calls; reminder-all voice/timestamps/localisation; suffix targeting + ambiguity + no-pending + usage + all-clear; failure isolation/text fallback/batch cap/repeat-all rotation; summary-vs-pricing precedence). Test DB stub mirrors the new khata helper APIs and timestamp field.
- **Not yet done**: apply `0006` and `0007` in Supabase, redeploy and live-test reminders/summary/history. Code is committed and pushed as `9554a8c` (app code + README + landing copy + tests + migration 0007; progress notes follow in the docs commit).

### 15. Post-M5 audit hardening — Batches A–C (implemented locally, uncommitted)

- **Batch A — correctness/privacy**
  - `guards.ts`: Hindi `डिलीवरी` (delivery charge) no longer matches the `deliver` command; only `डिलीवर` / `डिलीवरी हो गई` etc. do. `udhaar nahi` style rejection only parses as a command when the text is command-shaped (no digits, pricing/total/delivery/availability hints), so pricing replies like `udhaar nahi, total 170` no longer trigger `reject_udhaar` while `udhaar nahi #AB12CD` and `उधार नहीं` still do. Delivery-time validator now uses `MAX_ORDER_DELIVERY_TIME_LENGTH` (160) instead of hardcoded 80; address/profile/webhook/voice slices use surrogate-safe `safeSlice`.
  - `parseKhataReminderCommand`: rejects ambiguous `all` + number (`all 2026`), multiple-number targets, and preserves single formatted numbers (`+91 98765 43210`, `919876543210`, 10-digit `9123456789`).
  - `schemas.ts` `normalizePaymentMode`: clause/token-aware negation handling (`khata nahi, upi` → `upi`, `cash nahi, upi` → `upi`, `udhaar nahi, COD` → `cash`, bare negations → `null`), preserving existing COD/UPI/udhaar/card/timing behavior.
  - Twilio webhook: `isTwilioStatusCallback` + `hasInboundMessageContent` helpers in `inbound.ts`; route ignores status callbacks and empty no-media webhook calls with empty TwiML before DB/model work (minimal `{ MessageSid, From }` parser behavior unchanged).
  - `privacy.ts`: removed `ChannelTo` from webhook audit allowlist; `sanitizeWebhookPayload`/`sanitizeProfileName` use `safeSlice`.
  - `addItemsToConfirmedOrder` returns the freshly touched order row (`select("*").maybeSingle()` after `updated_at` update).
- **Batch B — pricing/completion**
  - Reprice preserves the previous delivery charge: `ExtractOrderPricingOptions.previousDeliveryCharge` + prompt line in `llm.ts`, `priceConfirmedOrder` passes `order.deliveryCharge` when a prior total exists, `resolveOrderPricing(pricing, items, previousDeliveryCharge)` uses it as fallback and surfaces `total_mismatch` rather than re-deriving a different delivery charge; first-time pricing still derives from `total − subtotal`. Test stub records `previousDeliveryCharge`.
  - Rejected udhaar cannot be approved later: `selectShopCommandTarget` only targets pending udhaar; explicit `approve #REF` on rejected replies with rejected-waiting copy; `approveOrderUdhaar` (and stub) throws for rejected orders.
- **Batch C — cost/robustness/data consistency**
  - `localizeClarifyingQuestions` batches all mismatched questions into one Mayura call (numbered newline list; falls back to generic localised questions if parsing fails or translation errors), reducing multiple calls to at most one per message.
  - Hinglish voice transliteration is opt-in via `VOICE_TRANSLITERATION_ENABLED` (default `false`) in `env.ts`/`voice-reply.ts`/`.env.example`/README; default saves a Mayura call per Hinglish voice reply. Removed redundant outer `withTimeout` around `synthesizeSpeech` (TTS keeps internal timeout).
  - `downloadTwilioMedia` streams response body via exported `readResponseBytesWithLimit` with running byte cap + single AbortController timeout covering fetch and streaming; removed outer `withTimeout`. `pure.test.mjs` imports the real client via relative path so direct download tests are not hidden by the service stub.
  - `storage.ts`: removes orphan upload if signed URL creation fails; best-effort background pruning of voice-reply objects older than 24h on later uploads.
  - `recordOrderPayment` writes the paid order flag first (conditional on not already paid), then writes the idempotent khata repayment; on khata failure it reverts the order flag; already-paid approved-udhaar rows repair a missing khata repayment on retry. Mocked DB test covers order-first sequence, compensation and repair.
  - Khata reminders: `remaining` now adds failed sends (and covers round-robin failures); result reply still sent once after the loop; failed timestamps unchanged.
  - Customer bare `khata`/`udhaar` during an accepted rejected-udhaar order replies with the COD/UPI rejection prompt without an LLM call; explicit balance/history questions still answer normally.
  - `ensureCustomer` / `ensureShop` unique-race fallbacks re-apply pending name/language updates instead of returning the stale raced row (fake-DB tests cover both).
- **README rewrite (hackathon/developer-friendly)**: replaced the long README with a concise guide — removed the Milestones/Status block; added "Try it on WhatsApp (judges & testers)" with Sandbox steps, join-code request email (`bendesai5703@gmail.com`) and two-sided caveat; added detailed "Run locally (developers)" with own API keys, migration order, tunnel, Twilio webhook, two-phone test flow, troubleshooting, checks and env table; corrected Sarvam usage to match actual implementation. Old README content appended to untracked `AGENTS.md` as backup.
- **Tests/docs**: `tests/pure.test.mjs` expanded from 18 to 25 tests (privacy allowlist/surrogate slicing, status callback/content helpers, command/reminder/payment negation guards, delivery-time limit, reprice charge, streamed media cap + direct download, fake-DB race/recordOrderPayment/addItems regressions); `tests/service.test.mjs` expanded to 26 subtests (reprice delivery preservation/mismatch, rejected udhaar bare-khata/approval block, batched Mayura call, negated payment checkout, reminder remaining with failures/round-robin, optional transliteration). README/.env.example updated; `0006`/`0007` remain pending. `SHOPKEEPER_PHONE` real value in `.env.example` and delivery-time "free for some time" semantics remain open user questions.
- **Full-feature demo video (local, uncommitted)**: rebuilt `public/demo.mp4` (~103 s, 1280×720 H.264/AAC, ~4.6 MB) without physical phones using a deterministic canvas mockup of two WhatsApp chats (customer + shopkeeper) rendered and recorded in headless Chrome (`MediaRecorder` MP4). Audio is generated with the real **Sarvam Bulbul v4 Flash** API (`simran_en_narration` for English narration; `ritu_hi_customer` for the Hinglish customer voice note, bill read-aloud and khata reminder) plus soft message blips; live TTS scripts used local `.env` key without exposing it (15 short clips, ~90 s of speech). Scenes: intro/stack; text order + auto-confirm + 105B callout; voice note (Saaras v4 codemix transcript), photo shopping list (Sarvam Vision) and Hindi/Mayura clarification; shopkeeper pricing, old→new substitution, Bulbul read-aloud bill, total rejection and re-price with previous delivery charge preserved; udhaar approval with khata balance/history; shopkeeper khata summary and voice reminder; 8-card feature grid (add items, reorder, edits, 4 languages, guards, pricing safety, abuse/cost limits, privacy/tests); outro with live URL/GitHub/stack and Bulbul voiceover credit. Updated `src/components/landing/demo-video.tsx` copy and README demo section. Temporary generator scripts/clips live under `C:\Users\Dream Computer\AppData\Local\Temp\opencode\sd-demo\`.

### 11. Documentation

- `README.md`: problem statement, solution, differences, how it works, edge cases, Sarvam model usage, tech stack, Mermaid architecture and order-flow diagrams, data model, environment variables, project structure, getting started, deployment, privacy, testing and evaluation plan, roadmap, limitations.
- `PROGRESS.md` (this file): current status snapshot and working context.

## What is not built yet

The public site, scaffold, Milestones 1–5 flows and the M4/M5 batches (sections 13–14) are implemented and committed. The README roadmap is the source of truth; highest-level remaining gaps:

1. **Operational rollout** — user confirmed migrations `0001`–`0005`, Vercel redeploy and production env vars handled (verify customer Sandbox join before live testing). **Apply `0006_m4_media_and_substitutions.sql` then `0007_khata_reminders.sql`** in the Supabase SQL editor before live M4/M5 features: `0006` adds `order_items.substitute` and the private `sarvdukaan-media` Storage bucket (voice replies/substitutions), `0007` adds `customers.last_khata_reminder_at` and the khata history index (summary/timestamps). Set `SUPABASE_MEDIA_BUCKET`/`VOICE_REPLIES_ENABLED` if overriding defaults. Redeploy Vercel after migrations/code; live E2E for M4/M5 (voice replies, photos, substitutions, khata history/summary/reminders) and a live `pnpm eval` run are still to do.
2. **Commit/push M5** — done: committed and pushed as `9554a8c` (migration `0007` included; untracked `AGENTS.md` excluded). M4 was committed and pushed as `d1b6dd7` (docs `a33fcc1`).
3. **Samvaad voice call fallback** (stretch) — not started.
4. **Voice-transcript evaluation subset** — the 20-case text dataset and live runner exist; recorded Hinglish/Marathi voice notes for Saaras codemix vs default comparison are not recorded yet.
5. **Demo video** — recorded at `public/demo.mp4` and embedded below the hero; confirm it is served after the next production deploy (file is ~33 MB; consider compressing).
6. **Open user questions** — clarify delivery-time semantics ("free for some time": per-order preference vs shop-level free-delivery window) and whether to keep the real `SHOPKEEPER_PHONE` value in `.env.example`.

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
| `SUPABASE_MEDIA_BUCKET` | Optional private Storage bucket for voice replies; default `sarvdukaan-media` | Server only |
| `VOICE_REPLIES_ENABLED` | Optional Bulbul voice replies toggle; default `true`, `false` = text only | Server only |
| `VOICE_TRANSLITERATION_ENABLED` | Optional Mayura Hinglish→Devanagari speech transliteration; default `false` (saves one Sarvam call per Hinglish voice reply) | Server only |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin override; defaults to `https://sarvdukaan.saibende.in` | Public |

Set these in the Vercel project settings for production; keep local values in `.env` / `.env.local`.

- Local `.env` (ignored) contains Supabase, Sarvam and Twilio values (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`, `SHOPKEEPER_PHONE`, optional `SHOP_NAME`); the new M4 vars are optional with safe defaults. Never commit it.
- `.env.example` carries `SHOPKEEPER_PHONE=whatsapp:+918975555385` (kept per earlier decision; still an open question whether to replace with a placeholder), plus optional `SUPABASE_MEDIA_BUCKET=sarvdukaan-media`, `VOICE_REPLIES_ENABLED=true` and `VOICE_TRANSLITERATION_ENABLED=false`.
- Supabase migrations `0001`–`0005` are **applied** per user confirmation (27–28 Dec 2026). `supabase/migrations/0006_m4_media_and_substitutions.sql` (order_items.substitute + private `sarvdukaan-media` bucket) and `supabase/migrations/0007_khata_reminders.sql` (last_khata_reminder_at + khata history index) are **pending application**; live voice replies fall back to text, substitutions cannot persist, and khata summary/reminders fail until they are run.

## Commands and checks

```bash
pnpm install
pnpm dev          # local dev server
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit
pnpm test         # checked-in pure + mocked-service tests (no network/credentials)
pnpm eval:offline # validate evaluation dataset without network
pnpm eval         # live Sarvam 105B evaluation (requires SARVAM_API_KEY)
pnpm build        # production build (cacheComponents enabled)
pnpm start        # serve production build
```

Last verified 29 Dec 2026 (post-M5 audit hardening, local — see sections 13–15 for scope):

- `pnpm typecheck` — passed.
- `pnpm test` — **52 tests passed** (`tests/pure.test.mjs` 25 tests + `tests/service.test.mjs` parent with 26 service subtests), covering all prior M1–M5 scenarios plus audit regressions (command/deliver/reject-udhaar guards, reminder parser ambiguity, negation-aware payment parsing, delivery-time limit, reprice delivery-charge preservation, rejected-udhaar approval block and bare `khata` flow, batched Mayura localisation, optional speech transliteration, streamed media byte cap/direct download, privacy allowlist/surrogate slicing, status-callback helpers, storage/customer/shop race fallback, `recordOrderPayment` order/compensation/repair and fresh add-items row).
- `pnpm eval:offline` — passed: 20 cases validated (hi-IN 14, mr-IN 6); live evaluation not run (needs Sarvam credits).
- `pnpm lint` — 0 errors; 4 pre-existing warnings in untracked `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` (tooling file, not part of the app); no app warnings.
- `pnpm build` — passed; routes generated: `/`, `/_not-found`, `/api/health`, `/api/webhooks/twilio`, `/apple-icon.png`, `/icon.svg`, `/manifest.webmanifest`, `/opengraph-image.png`, `/robots.txt`, `/sitemap.xml`.
- `node --conditions=react-server --import ./evals/loader.mjs` import check — live eval wrappers resolve (`extractOrderItems`, `findItemIssues`).
- Previous baseline (28 Dec 2026, M4 `d1b6dd7`): typecheck/lint/build passed; 33 tests passed; `eval:offline` validated 20 cases.

## Working conventions and gotchas

- **Ask before commit, push or deploy** unless explicit permission has already been given for that action.
- **Never commit secrets** or `.env` / `.env.local`; rotate any key that is exposed. Keep `SUPABASE_SECRET_KEY`, `SARVAM_API_KEY` and Twilio credentials server-side only.
- **README stays professional and public-facing**; keep internal planning/checklists out of it and update it only for real product/deployment changes.
- **Next.js 16.5.3 differs from older versions** — read the bundled docs under `node_modules/next/dist/docs/` before writing routes or metadata code.
  - `cacheComponents` is enabled: do not use `export const dynamic = "force-dynamic"`. Use `await connection()` in routes that need request-time rendering (see `api/health`).
  - File-based metadata (`opengraph-image.png`, `icon.svg`, etc.) supplies images automatically; leave `openGraph.images` / `twitter.images` unset in layout metadata so they inherit.
  - The webhook uses `after()` from `next/server` (after the empty TwiML response) for slow processing; `export const maxDuration = 60` gives the LLM reply time to finish. Call `after()` before returning.
- **Database writes use the server-only Supabase admin client** (`createSupabaseAdminClient` via `SUPABASE_SECRET_KEY`), never a browser client. PostgREST has no multi-statement transaction, so draft item replacement uses insert-new → update-order → delete-old with compensating cleanups; keep that pattern when adding writes.
- **Do not apply/re-run a migration blindly once applied**; as of 29 Dec 2026 `0001`–`0005` are applied per user confirmation, and `0006_m4_media_and_substitutions.sql` + `0007_khata_reminders.sql` are the pending migrations (add `order_items.substitute` + private `sarvdukaan-media` Storage bucket, and `customers.last_khata_reminder_at` + khata history index). New schema changes go in a new migration.
- **Checked-in tests** live in `tests/` and run with `pnpm test`; `tests/loader.mjs` resolves `@/` + `.ts` and swaps DB/Twilio/Sarvam (LLM/STT/TTS/translate/vision) and Supabase storage for the stubs in `tests/stubs/`. Keep new service behaviour covered there rather than only in temp harnesses. Temp harnesses under `C:\Users\Dream Computer\AppData\Local\Temp\opencode\` are scratch only.
- **Evaluation runner** lives in `evals/` (`evals/run.mjs` + `evals/loader.mjs`, scripts `pnpm eval` / `pnpm eval:offline`). Live mode imports the real `@/lib/sarvam/llm` via the eval loader and needs `SARVAM_API_KEY`; offline mode validates the JSONL dataset only. Keep exported dataset fields stable (`id`, `language`, `script`, `input`, `expected.items`, `expected.needsClarification`).
- **Checkout/repeat-order invariants**: a customer message with new items starts a new order even while older orders are `confirmed`/`accepted`; only `draft` and `priced` orders lock the conversation to that order. An order is auto-confirmed when items are clear and both a delivery address and payment mode are known (stated now or saved on `customers`); missing details are asked together in one reply. Delivery time is optional and displayed as ASAP when unset. Payment modes are `cash` (COD), `upi` (pay now/before) and `udhaar` (pay later/khata); cards are unsupported and vague timing words must not map to a mode. Customer defaults are saved only on confirmation or an address/payment-only first message. "Same as last time" rebuilds the latest accepted/delivered order without an extraction call and resets delivery time to ASAP.
- **Reliability invariants (stability batch)**: messages are rate-limited to 15/min per phone before locking (fail-open if counting fails), then serialised per normalized phone by `withConversationLock` (90s TTL, 25s wait). Drafts expire after 60 minutes and confirmed/priced orders after 24 hours. Confirmed orders are priced FIFO unless the shopkeeper includes a valid `#REF`; customer/shop messages carry short refs derived from order ids. Confirmed/priced/accepted orders can be cancelled or have address/payment/time edited; priced edits keep the existing total and notify the shopkeeper. Vague addresses fall back to saved defaults, partial flat/house corrections merge, cards are rejected, invalid delivery times are clarified and block auto-confirm. Customer order notifications must stay truthful when the shopkeeper send fails.
- **Pricing invariants (Milestone 2 + FIFO update + substitutions)**: the shopkeeper must state the final total — the model never computes or invents it. Item prices are per ordered unit; unavailable items are excluded from the subtotal; an unstated delivery charge is derived deterministically as `total − subtotal`; arithmetic mismatches block the bill and ask the shopkeeper. Partial replies live in `orders.pricing_draft` and are cleared on pricing/reopen/cancel. Pricing replies work from text, voice-note transcripts or shopkeeper photos. A shopkeeper reply without `#REF` targets the oldest `confirmed` order; unknown refs do not call the pricing model. A proposed replacement is explicit `substitute` data (never merged into `note`), only valid while unavailable, stored on `order_items.substitute`, shown as old → new on bill/speech, and accepts/rejects with the total.
- **Media invariants (M3 + M4 + audit hardening)**: inbound audio (`audio/*`) is transcribed with Saaras v4 (`mode: "codemix"`, auto language detection); if both audio and image are attached, audio wins. Without audio, an image (`image/*` except SVG) is downloaded in memory (streamed with a 10 MB running cap + one abort timer) and parsed with Sarvam Vision (30s budget), and extracted text + caption feeds the normal customer extraction or shopkeeper pricing flow. Other attachments get a localised unsupported-media reply; unreadable/empty photos get a localised retry prompt without changing order state. Inbound media is never persisted; outbound voice replies are synthesized as OGG/Opus via Bulbul (internal TTS timeout only), uploaded to private Storage with random paths + one-hour signed URLs (orphan removed on signing failure, old expired objects pruned best-effort), and fall back silently to text on any failure. Voice replies attach to confirmations, shopkeeper new-order notifications, bills (read-aloud total + substitutions) and khata reminders; `VOICE_REPLIES_ENABLED=false` disables them; Hinglish Mayura transliteration is opt-in via `VOICE_TRANSLITERATION_ENABLED=true` (default off). Keep Mayura and TTS calls out of the critical path failure modes (graceful fallback), and never translate canonical item names or numbers. `status` with no active order uses `findLatestOrderForCustomer`; >25-item extraction throws `OrderTooManyItemsError` (never retried) and gets the friendly 25-item reply.
- **Khata reporting/reminder invariants (M5 + audit hardening)**: all khata history/summary/reminder parsing and copy are local (no model calls). Customer history shows balance + latest 8 entries newest-first; during an open `draft`/`priced` order, explicit balance/history questions still work while bare `khata`/`udhaar` remains a payment choice; during an accepted rejected-udhaar order a bare `khata`/`udhaar` repeats the COD/UPI prompt while explicit balance/history questions still answer. Shopkeeper routing checks reminder command → khata summary → pending pricing; summary uses dedicated narrow patterns (does not hijack pricing replies mentioning `udhaar`/`total`) and lists up to 20 positive-balance customers with total outstanding and last reminder dates. Reminders target one unique phone suffix or `all` (ambiguous `all`+number and multiple-number targets are ignored); `all` batches at most 5, prioritising never-reminded then oldest-reminded customers so repeated commands reach the rest, reports remaining count including failed sends, sends sequentially with per-target error isolation, voices in the customer's stored language with silent text fallback, and updates `last_khata_reminder_at` only after a successful send. Rejected udhaar orders cannot be approved later.
- **Audit hardening invariants**: status callbacks/empty webhook calls return empty TwiML before DB/model work; pricing replies like `udhaar nahi, total 170` and `डिलीवरी 20, total 170` never parse as shopkeeper commands; `normalizePaymentMode` ignores negated mentions; reprice preserves the previous delivery charge and flags mismatches instead of re-deriving; `recordOrderPayment` writes order state first and compensates/repairs khata payment; `ensureCustomer`/`ensureShop` race fallbacks apply pending name/language updates; delivery-time length uses `MAX_ORDER_DELIVERY_TIME_LENGTH` (160); webhook audit payload excludes `ChannelTo`; speech/address/profile truncation is surrogate-safe; clarifying questions are batched into one Mayura call.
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
   ├─ db/                                client, types, shops, customers, orders, khata, locks, webhook-events
   ├─ orders/                            types, state, khata, schemas, pricing,
   │                                     voice, photo, localize, voice-reply,
   │                                     guards, conversation, service
   ├─ sarvam/                            client, stt, llm, translate, tts, vision
   ├─ supabase/                          admin + browser clients, storage (voice replies)
   └─ twilio/                            client, media download, inbound parser, verify
supabase/migrations/0001_init_schema.sql
supabase/migrations/0002_pricing_draft.sql
supabase/migrations/0003_checkout_details.sql
supabase/migrations/0004_reliability.sql
supabase/migrations/0005_order_completion.sql
supabase/migrations/0006_m4_media_and_substitutions.sql
supabase/migrations/0007_khata_reminders.sql
evals/                                   README, loader, runner + 20 sample cases
tests/                                   loader + stubs + pure/service tests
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
| `4cc034a` | docs: record Milestone 3 commit — committed and pushed to `origin/main` |
| `2302cd4` | feat: add landing problem section, demo video below hero, and README update — committed and pushed to `origin/main` (Vercel redeploy later confirmed for prior commits; re-verify `/demo.mp4` after next deploy) |
| `a7fc134` | feat: add checkout details, repeat ordering and reliability guards — committed and pushed to `origin/main` |
| `1fb1449` | feat: add order completion, udhaar khata and reliability fixes — committed and pushed to `origin/main` |
| `3195102` | docs: record audit-fixes commit in progress notes — committed and pushed to `origin/main` |
| `d1b6dd7` | feat: add M4 voice replies, photo orders, substitutions and eval runner — committed and pushed to `origin/main` |
| `a33fcc1` | docs: record M4 batch commit in progress notes — committed and pushed to `origin/main` |
| `9554a8c` | feat: add M5 khata history, summary and voice reminders — committed and pushed to `origin/main` |

Working tree state: M5 feature commit `9554a8c` and audit-hardening commit `90b54b5` are pushed. New full-feature demo video and matching copy/docs changes are local and **uncommitted** (`public/demo.mp4`, `src/components/landing/demo-video.tsx`, `README.md`, `PROGRESS.md`). Generated `AGENTS.md` remains untracked and must not be committed. Ask before commits, pushes, deploys or applying migrations.

## How to resume

1. Read `README.md` (product, architecture, data model, roadmap) and this file.
2. **Before live testing the new flows**: apply `supabase/migrations/0006_m4_media_and_substitutions.sql` then `0007_khata_reminders.sql` in the Supabase SQL editor/CLI (`0001`–`0005` are already applied per user). Local `.env` (ignored) already has Supabase, Sarvam and Twilio values; `TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886` (Sandbox sender), `SHOPKEEPER_PHONE=whatsapp:+918975555385`. Confirm a second customer phone has joined the Sandbox (send `join <code>` to `+14155238886` on WhatsApp) before testing the customer side live. Verify `https://sarvdukaan.saibende.in/demo.mp4` and the `#demo` section after the next production deploy.
3. M5 is committed and pushed (`9554a8c`). Post-M5 audit hardening (Batches A–C, section 15) is implemented locally and **uncommitted** — ask user before committing/pushing. Next apply `0006`/`0007` and redeploy Vercel. Local checks pass: `pnpm typecheck`, `pnpm lint` (0 errors, 4 pre-existing tooling warnings), `pnpm test` (**52 tests**), `pnpm build`, `pnpm eval:offline` (20 cases).
4. Live test paths once deployed with `0006` + `0007` applied:
   - M4 flows: voice reply attached to confirmation/new-order/bill; photo order with handwritten list; shopkeeper unavailable item with substitute shown old → new on bill/speech; voice note fallback.
   - Customer khata: after an approved udhaar order, send `mera khata kitna hai` (balance) and `mera khata history` (balance + latest 8 entries newest first, `#REF`, dates, older-entries note); also check history works during an open draft while bare `khata` still selects payment.
   - Shopkeeper khata report: send `khata summary` (total outstanding, customers largest first, last reminded dates, reminder hint); confirm a pricing reply like `udhaar wala hai, total 170` still prices the order rather than hijacking to summary.
   - Shopkeeper reminders: send `remind khata all` or `remind khata <phone suffix>`; verify customer receives localised Bulbul voice note + text fallback, `last_khata_reminder_at` updates only on success, summary shows the date, batch caps at 5 and repeating `remind khata all` reaches the remaining never-reminded customers, unknown/ambiguous suffix replies are clear.
   - Existing order/udhaar completion: `approve #REF` / `reject #REF`, `delivered #REF`, `paid #REF`, repeated commands idempotent, khata balance clears after payment.
5. Run live evaluation with Sarvam credits and record metrics: `pnpm eval -- --limit 20 --out evals-report.json` (see `evals/README.md`).
6. Open clarifications for the user: what "time to deliver too free for some time etc." means (per-order delivery-time preference vs shop-level free-delivery time window), and whether to keep the real-looking `SHOPKEEPER_PHONE` in `.env.example`.
7. Next focus after M5: optional Samvaad voice-call fallback (stretch), voice-transcript evaluation subset (Saaras codemix vs default), real-shop test; keep the landing/demo copy and live site in sync after deploys.
