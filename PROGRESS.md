# SarvDukaan — Progress & Working Context

_Last updated: 27 December 2026_

Quick snapshot of what exists, what is live, and what comes next. For the full product spec, architecture and roadmap, see [README.md](./README.md).

## At a glance

| Item | Status |
|---|---|
| Live site | **Live** at [https://sarvdukaan.saibende.in](https://sarvdukaan.saibende.in) (Vercel) |
| Repository | [SaiBende/SarvDukaan](https://github.com/SaiBende/SarvDukaan) · `main` · public |
| Hackathon | Sarvam Year-End Hackathon (Dec 25–30, 2026) · Track: Open Initiative |
| Tagline | **Bolo, aur order ho gaya.** |
| Landing page, brand & SEO | ✅ Complete |
| Custom domain & deployment | ✅ Live at [https://sarvdukaan.saibende.in](https://sarvdukaan.saibende.in), but ⚠️ Vercel is not deploying new commits (`2302cd4` not live; `/demo.mp4` 404) — check Vercel project Git connection |
| Backend scaffold (webhook, SDK wrappers, schema) | ✅ Complete |
| Migrations `0001` + `0002` applied | ✅ Tables and `orders.pricing_draft` verified in Supabase; `0003_checkout_details.sql`, `0004_reliability.sql` and `0005_order_completion.sql` are **pending application** (run in order in SQL editor) |
| Milestone 1 — WhatsApp text orders | ✅ Implemented, committed and pushed (`5bf6f53`); local real-Sarvam E2E verified; live WhatsApp customer testing blocked on second phone joining Twilio Sandbox |
| Milestone 2 — shopkeeper pricing & total confirmation | ✅ Implemented, committed and pushed (`d7e5cc4`); live shopkeeper reply verified through Twilio Sandbox |
| Milestone 3 — voice-note orders (Saaras v4) | ✅ Implemented, committed and pushed (`7f1e446`); mocked/harness verified |
| Checkout details + repeat ordering (address, COD/UPI/udhaar, delivery time, 1–2 message confirm) | ✅ Committed and pushed (`a7fc134`); migration `0003_checkout_details.sql` still to apply |
| Reliability batch (audit #1–#7, #9, #12, #15, #16, #18: expiry, locks, rate limit, `#REF`/FIFO, post-confirm edits, guards) | ✅ Committed and pushed (`a7fc134`); migration `0004_reliability.sql` still to apply |
| Approved audit fixes (#10, #11, #13, #14, #17, #19–#24: delivery/payment recording, udhaar approval + khata, add-to-confirmed-order, item guards, localised clarifications, Hindi/Hinglish stored split, limits/privacy/timeouts, checked-in tests) | ✅ Implemented locally (uncommitted on top of `a7fc134`); migration `0005_order_completion.sql` still to apply; `pnpm test` added |
| Photo orders, Mayura/Bulbul voice replies, Samvaad | ⏳ Next up |
| Landing page problem section & demo-video slot | ✅ Committed and pushed (`2302cd4`) with `public/demo.mp4` below the hero; ⚠️ not yet deployed by Vercel |
| Evaluations runner | ⏳ Dataset starters + README + checked-in pure/mocked-service tests exist (`tests/`); LLM evaluation runner not built |
| Demo video | ✅ Local recording added (`public/demo.mp4`) and embedded below hero; ⚠️ not yet live |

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
- ⚠️ **Deployment gap found 27 Dec 2026**: commit `2302cd4` (landing problem section, demo video, README) is pushed to `origin/main`, but the live site still serves cached old HTML (no `#demo`, no video, no problem section) and `/demo.mp4` returns `404`. GitHub shows no webhooks on the repo and the commit has no Vercel deployment/status — likely the Vercel project Git connection or production branch needs reconnecting in the Vercel Dashboard, followed by a redeploy. New code commits also will not go live until this is fixed.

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
  - `0003_checkout_details.sql` (**unapplied**): `customers.address`, `customers.preferred_payment_mode` (check `cash`/`upi`/`udhaar`), `orders.delivery_address`, `orders.delivery_time`. `orders.payment_mode` already existed from `0001`.
  - `0004_reliability.sql` (**unapplied**): `conversation_locks` per-phone lease table (RLS enabled), `acquire_conversation_lock(text, integer)` / `release_conversation_lock(text)` RPCs, and `webhook_events (from_phone, created_at desc)` index for rate limiting.
  - `0001` and `0002` are **applied** to Supabase and verified (tables, RLS and `orders.pricing_draft` present). `0003` and `0004` must both be run in the Supabase SQL editor before the new checkout/reliability code works live.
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
- **Migration** (`supabase/migrations/0003_checkout_details.sql`): `customers.address`, `customers.preferred_payment_mode`; `orders.delivery_address`, `orders.delivery_time`. **Unapplied** — apply before live testing.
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
- **Migration** (`supabase/migrations/0004_reliability.sql`): `conversation_locks` (phone primary key, `locked_until`, `updated_at`, RLS enabled) + `acquire_conversation_lock(text, integer)` / `release_conversation_lock(text)` RPCs, and index `webhook_events (from_phone, created_at desc)` for rate limiting. **Unapplied** — apply with `0003` before live testing.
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

### 12. Approved audit fixes #10, #11, #13, #14, #17, #19–#24 (implemented locally, uncommitted on top of `a7fc134`)

- **Scope**: finish every remaining approved fix from the stability audit, with deterministic safeguards and checked-in tests. Images/photos and voice replies stay out of scope.
- **Migration** (`supabase/migrations/0005_order_completion.sql`, **unapplied**): adds `orders.delivered_at`, `orders.payment_status` (`pending`/`paid`/`udhaar`, default `pending`), `orders.payment_recorded_at`, `orders.udhaar_status` (`pending`/`approved`/`rejected`, only when `payment_mode='udhaar'`, constraint `orders_udhaar_status_payment_check`), backfills existing udhaar orders to `pending`; adds unique partial indexes `khata_entries_order_udhaar_unique` and `khata_entries_order_payment_unique`; changes `customers.language` and `shops.language` defaults to `hi-Latn-IN`; scrubs existing `webhook_events.payload` to allowlisted metadata only. Apply after `0003` + `0004`.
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
- **Not yet done for live**: apply `0003`, `0004`, `0005` in Supabase SQL editor; fix Vercel deployment Git connection/redeploy; join second customer phone to Twilio Sandbox; ask user about delivery-time semantics and keeping real `SHOPKEEPER_PHONE` in `.env.example`; ask before committing/pushing this batch.

### 11. Documentation

- `README.md`: problem statement, solution, differences, how it works, edge cases, Sarvam model usage, tech stack, Mermaid architecture and order-flow diagrams, data model, environment variables, project structure, getting started, deployment, privacy, testing and evaluation plan, roadmap, limitations.
- `PROGRESS.md` (this file): current status snapshot and working context.

## What is not built yet

The public site, scaffold, Milestone 1 text-order flow, Milestone 2 pricing/total flow and Milestone 3 voice-note input (customer + shopkeeper) are in place. The README roadmap is the source of truth; highest-level gaps:

1. **Live end-to-end verification and deploy** — `0001` and `0002` are applied; `0003_checkout_details.sql`, `0004_reliability.sql` and `0005_order_completion.sql` are **not yet applied** (run in order in the Supabase SQL editor). `a7fc134` is committed and pushed; the approved-fixes batch (section 12) is **uncommitted locally** pending user permission. Commits `2302cd4` onward are not deploying on Vercel (site serves old cached HTML; `/demo.mp4` 404; no webhook on repo) — fix the Vercel Git connection and redeploy. Live customer-side WhatsApp testing is blocked because only shopkeeper `+918975555385` has joined the Twilio Sandbox; a second customer phone must send `join <code>` to `+14155238886`. Shopkeeper replies via Twilio Sandbox were verified earlier with sender `whatsapp:+14155238886`.
2. **Outbound voice replies and translation** — inbound voice notes now work (Saaras v4), but Bulbul TTS replies, read-aloud totals and Mayura translation/transliteration are not wired yet; replies are text-only.
3. **Photo orders** — wiring Sarvam Vision to extract handwritten lists and confirm them (photos/other non-audio media currently get a friendly unsupported reply).
4. **Structured substitutions** — M2 marks unavailable items on the bill and excludes them from the total, but an old → new substitute flow is not built. Order completion (delivered), payment recording and udhaar approval/khata persistence are now built (section 12).
5. **Khata reminders and reporting** — khata entries, approval, balance queries and repayments now work; voice reminders, balances list/history and shopkeeper khata summaries are not built.
6. **Samvaad voice call fallback** (stretch) — not started.
7. **Evaluation harness** — dataset starters, plan and checked-in pure/service tests exist (`pnpm test`); an LLM evaluation runner and recorded metrics are not built.
8. **Demo video** — recorded at `public/demo.mp4` and embedded directly below the hero (committed `2302cd4`), but not live yet because Vercel is not deploying new commits.
9. **Copy refresh** — check the landing CTA copy once deployment works ("demo video and live link are on the way" may be stale).
10. **Open user questions** — clarify delivery-time semantics ("free for some time") and whether to keep the real `SHOPKEEPER_PHONE` value in `.env.example`.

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
- Supabase migrations `0001_init_schema.sql` and `0002_pricing_draft.sql` are **applied** (tables and `orders.pricing_draft` verified). `supabase/migrations/0003_checkout_details.sql` (customer address/payment defaults, order delivery address/time), `0004_reliability.sql` (conversation locks + rate-limit index) and `0005_order_completion.sql` (delivered/payment/udhaar fields, khata idempotency indexes, `hi-Latn-IN` defaults, webhook PII cleanup) are **not yet applied**; apply all three once in order in the Supabase SQL editor before live testing — otherwise inserts/updates referencing the new columns fail, the lock RPCs are missing and order completion queries error.

## Commands and checks

```bash
pnpm install
pnpm dev          # local dev server
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit
pnpm test         # checked-in pure + mocked-service tests (no network/credentials)
pnpm build        # production build (cacheComponents enabled)
pnpm start        # serve production build
```

Last verified 27 Dec 2026 (approved audit fixes batch, local):

- `pnpm typecheck` — passed.
- `pnpm lint` — 0 errors; 4 warnings in `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` (untracked tooling file, not part of the app, pre-existing baseline).
- `pnpm test` — **23 tests passed** (`tests/pure.test.mjs` 13 tests + `tests/service.test.mjs` parent with 9 service subtests). Covers privacy/redaction/allowlisted audit payload, inbound parser caps, timeout wrapper, WhatsApp chunk splitting + surrogate safety, order refs/commands/khata intent/new-order intent/item guards/merge, stored language split (`hi-Latn-IN` vs `hi-IN`), clarification localisation/caps, all new reply builders in 4 languages, schema truncation, khata math, and service scenarios for delivery/payment idempotency, udhaar approval/rejection/khata/payment, COD/UPI switch khata cleanup, add-to-confirmed-order merge/cap/explicit new order, item guards/localised model questions, stored language persistence, limits/name sanitisation/khata-intent edge cases, and command guards.
- `pnpm build` — passed; routes generated: `/`, `/_not-found`, `/api/health`, `/api/webhooks/twilio`, `/apple-icon.png`, `/icon.svg`, `/manifest.webmanifest`, `/opengraph-image.png`, `/robots.txt`, `/sitemap.xml`.
- Temp harness regressions: pure assertions (`m2-tests.mjs`): **67 passed**; mocked checkout suite (`m4-checkout-test.mjs`): **15 scenarios passed** (updated for add-to-confirmed-order and explicit new order); mocked stability suite (`m4-stability-test.mjs`): **15 scenarios passed** (updated FIFO/partial-address tests to use explicit "naya order").
- Real-Sarvam live LLM harness (temp, mocked DB/Twilio, real 105B extraction via local `.env`): last run for checkout extraction — 2-turn order confirmed on turn 2 with address/COD/time; single-message full checkout confirmed; "pay later" → `udhaar`; delivery time phrase captured. Not rerun after the stability/audit-fix guards.
- Older `m2-service-test.mjs` (31 scenarios) predates auto-confirm and is obsolete; not part of current verification.
- Live webhook/E2E: `0001` + `0002` applied; shopkeeper reply path verified via Twilio Sandbox earlier. Customer-side live E2E still blocked on (a) applying `0003` + `0004` + `0005`, (b) a second phone joining the Twilio Sandbox, (c) deploying the new commits (Vercel Git connection issue).
- Earlier live checks (deploy `b55dcfa`): `/api/health` `200`, invalid Twilio signature `401`; `2302cd4` is pushed but not deployed (`/demo.mp4` 404, old HTML served).

## Working conventions and gotchas

- **Ask before commit, push or deploy** unless explicit permission has already been given for that action.
- **Never commit secrets** or `.env` / `.env.local`; rotate any key that is exposed. Keep `SUPABASE_SECRET_KEY`, `SARVAM_API_KEY` and Twilio credentials server-side only.
- **README stays professional and public-facing**; keep internal planning/checklists out of it and update it only for real product/deployment changes.
- **Next.js 16.5.3 differs from older versions** — read the bundled docs under `node_modules/next/dist/docs/` before writing routes or metadata code.
  - `cacheComponents` is enabled: do not use `export const dynamic = "force-dynamic"`. Use `await connection()` in routes that need request-time rendering (see `api/health`).
  - File-based metadata (`opengraph-image.png`, `icon.svg`, etc.) supplies images automatically; leave `openGraph.images` / `twitter.images` unset in layout metadata so they inherit.
  - The webhook uses `after()` from `next/server` (after the empty TwiML response) for slow processing; `export const maxDuration = 60` gives the LLM reply time to finish. Call `after()` before returning.
- **Database writes use the server-only Supabase admin client** (`createSupabaseAdminClient` via `SUPABASE_SECRET_KEY`), never a browser client. PostgREST has no multi-statement transaction, so draft item replacement uses insert-new → update-order → delete-old with compensating cleanups; keep that pattern when adding writes.
- **Do not apply/re-run a migration blindly once applied**; as of 27 Dec 2026 `0001_init_schema.sql` and `0002_pricing_draft.sql` are applied, and `0003_checkout_details.sql`, `0004_reliability.sql` and `0005_order_completion.sql` are the pending migrations (run all three once in order in the Supabase SQL editor). New schema changes go in a new migration.
- **Checked-in tests** live in `tests/` and run with `pnpm test`; `tests/loader.mjs` resolves `@/` + `.ts` and swaps DB/Twilio/Sarvam/STT for the stubs in `tests/stubs/`. Keep new service behaviour covered there rather than only in temp harnesses. Temp harnesses under `C:\Users\Dream Computer\AppData\Local\Temp\opencode\` are scratch only.
- **Checkout/repeat-order invariants**: a customer message with new items starts a new order even while older orders are `confirmed`/`accepted`; only `draft` and `priced` orders lock the conversation to that order. An order is auto-confirmed when items are clear and both a delivery address and payment mode are known (stated now or saved on `customers`); missing details are asked together in one reply. Delivery time is optional and displayed as ASAP when unset. Payment modes are `cash` (COD), `upi` (pay now/before) and `udhaar` (pay later/khata); cards are unsupported and vague timing words must not map to a mode. Customer defaults are saved only on confirmation or an address/payment-only first message. "Same as last time" rebuilds the latest accepted/delivered order without an extraction call and resets delivery time to ASAP.
- **Reliability invariants (stability batch)**: messages are rate-limited to 15/min per phone before locking (fail-open if counting fails), then serialised per normalized phone by `withConversationLock` (90s TTL, 25s wait). Drafts expire after 60 minutes and confirmed/priced orders after 24 hours. Confirmed orders are priced FIFO unless the shopkeeper includes a valid `#REF`; customer/shop messages carry short refs derived from order ids. Confirmed/priced/accepted orders can be cancelled or have address/payment/time edited; priced edits keep the existing total and notify the shopkeeper. Vague addresses fall back to saved defaults, partial flat/house corrections merge, cards are rejected, invalid delivery times are clarified and block auto-confirm. Customer order notifications must stay truthful when the shopkeeper send fails.
- **Pricing invariants (Milestone 2 + FIFO update)**: the shopkeeper must state the final total — the model never computes or invents it. Item prices are per ordered unit; unavailable items are excluded from the subtotal; an unstated delivery charge is derived deterministically as `total − subtotal`; arithmetic mismatches block the bill and ask the shopkeeper. Partial replies live in `orders.pricing_draft` and are cleared on pricing/reopen/cancel. Pricing replies work from text or voice-note transcripts. A shopkeeper reply without `#REF` targets the oldest `confirmed` order; unknown refs do not call the pricing model.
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
   ├─ db/                                client, types, shops, customers, orders, locks, webhook-events
   ├─ orders/                            types, state, khata, schemas, pricing,
   │                                     voice, guards, conversation, service
   ├─ sarvam/                            client, stt, llm, translate, tts, vision
   ├─ supabase/                          admin + browser clients
   └─ twilio/                            client, media download, inbound parser, verify
supabase/migrations/0001_init_schema.sql
supabase/migrations/0002_pricing_draft.sql
supabase/migrations/0003_checkout_details.sql
supabase/migrations/0004_reliability.sql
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
| `4cc034a` | docs: record Milestone 3 commit — committed and pushed to `origin/main` |
| `2302cd4` | feat: add landing problem section, demo video below hero, and README update — committed and pushed to `origin/main`; ⚠️ not yet deployed by Vercel |

Working tree state: last commit `2302cd4` (landing problem section, demo video below hero with `public/demo.mp4`, README update) is pushed. Uncommitted work in progress: checkout details + repeat ordering and the reliability/stability batch — modified `src/lib/db/{customers,index,orders,types,webhook-events}.ts`, new `src/lib/db/locks.ts`, modified `src/lib/orders/{conversation,schemas,service,types}.ts`, new `src/lib/orders/guards.ts`, modified `src/lib/sarvam/llm.ts`, new `supabase/migrations/0003_checkout_details.sql` and `0004_reliability.sql`, plus README/PROGRESS updates. Generated `AGENTS.md` remains untracked and must not be committed. Ask before commits, pushes or deploys.

## How to resume

1. Read `README.md` (product, architecture, data model, roadmap) and this file.
2. **Before live testing the new flows**: apply `supabase/migrations/0003_checkout_details.sql` then `0004_reliability.sql` in the Supabase SQL editor/CLI (`0001` and `0002` are already applied). Local `.env` (ignored) already has Supabase, Sarvam and Twilio values; `TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886` (Sandbox sender), `SHOPKEEPER_PHONE=whatsapp:+918975555385`. Only the shopkeeper phone has joined the Sandbox so far — join from a second customer phone (send `join <code>` to `+14155238886` on WhatsApp) to test the customer side live.
3. **Fix Vercel deployment**: live site is serving old cached HTML and `/demo.mp4` is 404 even though `2302cd4` is pushed to GitHub; repo has no webhooks and commit has no Vercel deployment/status. Reconnect the Vercel project to `SaiBende/SarvDukaan` (`main`) or trigger a redeploy in the Vercel Dashboard, then verify `/demo.mp4` and the video section. Until then, new commits will not go live.
4. Review and commit the checkout/repeat-order flow + reliability batch + migrations `0003`/`0004` + README/PROGRESS (ask user first; exclude untracked `AGENTS.md`, never commit `.env`). Local checks already pass (`pnpm typecheck`, `pnpm lint`, `pnpm build`, 67 pure assertions, 14 checkout scenarios, 15 stability scenarios); rerun them after any further edits.
5. Live test paths once deployed with `0003` + `0004` applied:
   - New customer, 2-message order: "Bhaiya 2 kilo atta aur ek Parle-G" → bot shows items and asks address + payment (+ optional delivery time) in one reply → send "Flat 302, Green Residency, Kothrud, Pune 411038. COD. 7 baje tak." → order auto-confirms, customer gets confirmation with `#REF` and details, shopkeeper gets order with address/payment/time.
   - One-message order with full details → immediate confirmation.
   - Repeat order: while the previous order is `accepted` or `confirmed`, send just "1 litre doodh bhej do" → new order auto-confirms using saved address/payment, delivery time ASAP.
   - Two quick split messages from the same phone ("2 kg atta aur 1 Parle-G" then "Flat 302..., COD") → one confirmed order, not duplicates.
   - Two confirmed orders pending: shopkeeper gets pending `#REF` list; a plain pricing reply prices the oldest; `#REF2 ...` targets the second order.
   - After auto-confirm: send "status", "cancel karo", "address change karo: ...", "payment UPI kar do" or "delivery time 8 pm kar do" → handled locally/updated and shopkeeper notified; priced-order edits keep the existing total.
   - Card ("card se pay karunga") or vague address ("ghar bhejna" with no saved address) or impossible delivery time ("kabhi nahi") → localised clarification; nothing invalid stored.
   - After an accepted/delivered order, send "same as last time" → new confirmed order rebuilt from the last order without re-typing items; delivery time ASAP.
   - Shopkeeper replies with availability/prices/total → customer bill includes `#REF`, address/payment/time; accept/reject/cancel as before.
   - Voice note with items + address + COD → confirms from the transcript.
6. Open clarifications for the user: what "time to deliver too free for some time etc." means (per-order delivery-time preference vs shop-level free-delivery time window), and whether to keep the real-looking `SHOPKEEPER_PHONE` in `.env.example`.
7. Next implementation focus: fix deploy + live test; then deferred stability-audit items (#10 delivered/payment recording, #11 udhaar/khata, #13 LLM clarifying language, #14 message length/limits, #17 Hindi/Hinglish language distinction, #19 item ambiguity/absurd quantity, #20 add-to-confirmed-order flow, #21–#24 reliability/PII/tests-in-repo); then M4 outbound voice replies (Bulbul v4 Flash, OGG/Opus), read-aloud total and Mayura translation/transliteration; then M5 photo orders (Sarvam Vision), khata persistence/reminders, structured substitutions, evals.
