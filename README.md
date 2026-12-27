# SarvDukaan

**Bolo, aur order ho gaya.** (Just say it, and your order is placed.)

A WhatsApp ordering assistant for neighbourhood kirana shops, built with Sarvam AI for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) (Dec 25–30, 2026). Track: Open Initiative.

> **Status:** in development. Milestone 1 (WhatsApp text ordering), Milestone 2 (shopkeeper pricing and total confirmation) and Milestone 3 (customer and shopkeeper voice-note orders with Saaras v4) are implemented in the codebase, along with checkout details (delivery address, payment preference and delivery time), one-message repeat/reorder, and operational safety guards (expiry, per-phone message locking, rate limiting, order references and post-confirmation edits). Live WhatsApp end-to-end verification and the remaining voice/photo flows are still in progress. Features below are the plan until they are ticked in the roadmap.

## Problem statement

**For customers**

- Quick-commerce apps such as Blinkit, Swiggy Instamart and Zepto add delivery, handling, packaging, small-cart and surge charges, so a small everyday grocery run can end up costing much more than expected.
- Minimum-order values push people to add items they do not need, and dark-store catalogues replace the neighbourhood kirana shop they already know and trust.
- Many people — especially family members more comfortable in Hindi or Marathi — find it easier to say what they need than to search and tap through an English-first app.
- The final total can creep up with charges that were not clear when the order started.

**For kirana shops**

- Dark stores compete for the shop's own neighbourhood orders.
- Most shops have no simple way to take and manage orders online without another app, commission or delivery fleet.
- Phone and chat orders are easy to mishear or forget, and there is no transparent way to share availability, prices and the full total before packing.
- Udhaar (credit) is hard to track and can lead to disputes.

**How SarvDukaan responds**

- Customers keep ordering from their local kirana shop on WhatsApp. The shopkeeper sets the item prices and any delivery charge, and the customer confirms the full total before packing — with no hidden platform fees or minimum-order rules added by SarvDukaan.
- Neither side needs a new app, and the shop keeps its own customer relationship instead of handing it to a dark store.

## Solution

The shop is already the store. SarvDukaan helps it take orders where customers already are, on WhatsApp, and deliver with its own helper from its own stock.

- No new app to install, for the customer or the shopkeeper
- Order by voice note, text or photo of a list
- Hindi and Marathi, including mixed English
- Delivery address, payment preference (COD, UPI or udhaar) and delivery time captured in the same short chat
- Repeat orders in a single message using the saved address and payment preference
- The shopkeeper's own item prices and delivery charge, shown as a full total before confirming
- No extra platform fees or minimum-order rules added by SarvDukaan

### Why it stands apart

- **Zero-install on both sides.** Customers already live on WhatsApp, and shopkeepers already take orders on calls and chat. SarvDukaan adds structure, not another app.
- **Voice-first, code-mixed by default.** "Bhaiya, dedh kilo atta aur ek Parle-G" is a first-class order, not an edge case. Both sides get replies in their own language and script, and the shopkeeper can reply by voice note.
- **Short checkout, full transparency.** One or two WhatsApp messages capture the items, delivery address, payment preference and delivery time; the bot asks for everything missing in a single reply and confirms the order as soon as it is complete. The customer still confirms the itemised full total from the shopkeeper before packing. The shopkeeper sets the shop's own prices and delivery charge; no surprise platform fees or minimum-order rules are added. Substitutions are shown as a clear old → new list; nothing is silently assumed.
- **Built for real kirana operations.** Loose quantities, items running out, substitutions and udhaar are part of the flow, not afterthoughts.
- **Keeps neighbourhood orders local.** Customers order from their familiar kirana shop on its own WhatsApp number instead of being pushed onto a dark-store catalogue.
- **Udhaar with a memory.** Every credit and repayment is an entry, so the khata shows a running balance — and reminders can go out as a friendly voice note in the customer's language.

## How it works

1. The customer sends an order by text or voice note, for example: "Bhaiya, 2 kilo atta, ek Parle-G aur ek litre tel. Ghar 12 MG Road, Pune — COD, 7 baje tak."
2. SarvDukaan extracts the items, delivery address, payment preference (COD/cash, UPI/pay now or udhaar/pay later) and delivery time (ASAP if not stated). Anything unclear or missing is asked in one combined reply, for example "2 atta — kaunsa unit? + delivery address + payment?".
3. As soon as the items and required checkout details are complete, the order is confirmed and sent to the shopkeeper automatically — a typical order takes 1–2 customer messages. The customer's address and payment preference are saved for next time.
4. The shopkeeper gets the items, delivery address, payment preference and delivery time, and replies by text or voice note with availability, prices and the total, including any delivery charge.
5. The customer sees an itemised bill (with payment and delivery details), then confirms the total, rejects it (so the shopkeeper can re-enter it) or cancels.
6. The shop delivers and payment (cash, UPI or udhaar) is handled. A customer can place another order at any time, even while an earlier order is awaiting the shopkeeper or out for delivery.

## Handling real-world cases

Kirana orders are messy. SarvDukaan handles the common surprises explicitly instead of guessing:

| Situation | What happens |
|---|---|
| Item or quantity is unclear | The bot asks one short clarifying question in the same reply as any missing checkout details |
| Delivery address or payment is missing | The bot asks for the address and payment choice (COD / UPI / Udhaar) together in one message; a delivery time can be added and defaults to ASAP |
| Address is vague or partial | "Home", "ghar" or "same address" uses the saved address when one exists, otherwise asks for the full address; a partial correction like "Flat 4B" merges with the saved full address |
| Payment is a card | Cards are not supported; the bot asks the customer to choose COD, UPI or Udhaar and never stores a card (or an unclear timing word like "later") as cash or udhaar |
| Delivery time is unclear or impossible | The bot asks for a valid time (for example "30 minutes", "7 pm" or "tomorrow morning") instead of storing nonsense; leaving it out means ASAP |
| Customer orders again | Saved address and payment let a repeat customer order in one message; a new order can start even while an earlier order is in progress |
| Customer says "same as last time" | A new order is rebuilt from the latest accepted/delivered order with saved/last address and payment, and delivery time reset to ASAP |
| Customer sends two quick messages | Messages from one phone are serialised, so split item and checkout messages merge into one order instead of racing into duplicates |
| Customer abandons a draft | Drafts expire after 60 minutes, so the next message starts a fresh order instead of reviving stale items |
| Order sits unanswered | Confirmed or priced orders expire after 24 hours; the shopkeeper is never asked to price an old order |
| Several orders wait for the shopkeeper | Each order gets a short `#REF`; without a ref the oldest order is priced first (FIFO), and a shopkeeper reply can target `#REF` |
| Item is out of stock | The shopkeeper marks it unavailable and excludes it from the total; the customer sees the revised bill before accepting (substitution flow planned) |
| Customer changes their mind | The customer can cancel or edit a draft, cancel after seeing the bill, or query status, edit address/payment/time and cancel an order even after it was auto-confirmed; a priced bill can also be updated with new delivery details |
| Total looks wrong | The customer rejects the total and the shopkeeper re-enters it |
| Shopkeeper notification fails | The customer is told the order is saved but the shopkeeper notification did not go through, instead of being falsely told it was sent |
| Someone floods the bot | More than 15 messages per minute from one phone are skipped before any model call; simple greetings and thanks are answered without a model call |
| Customer wants udhaar | The shopkeeper marks the order as udhaar; an entry is added to the khata with a running balance |
| Customer sends a photo | Sarvam Vision extracts the list; the customer confirms it like any other order |
| Customer or shopkeeper sends a voice note | Saaras v4 transcribes it in codemix mode with automatic language detection, then it follows the same order or pricing flow |
| Voice note is empty, unclear or too long to transcribe | The sender gets a short retry prompt in their language and their order is left unchanged |
| Speech or extraction is unsure | The bot re-asks or hands the order to the shopkeeper — it never silently guesses |
| Shopkeeper replies by voice | Saaras transcribes it; 105B extracts availability, total and delivery charge for the customer to confirm |
| Shopkeeper does not respond | Confirmed or priced orders expire after 24 hours so stale orders are not priced later; the customer can ask `status` any time. Stretch: a Samvaad voice agent calls the shopkeeper in Hindi/Marathi to read the order and capture availability/total |
| Twilio retries a webhook | Duplicate deliveries are ignored using the Twilio `MessageSid`, so one message never creates two orders |

## Sarvam AI usage

SarvDukaan is built around Sarvam's Indic speech and language stack. The core order flow only works because Sarvam handles code-mixed Indian languages natively.

| Step in the order | Sarvam product | What it does |
|---|---|---|
| Voice note in | **Saaras v4** (`saaras:v4`) | Transcribes with auto language detection (`language_code: "unknown"`). Twilio voice notes arrive as OGG/Opus and go straight to Saaras with no transcoding. Uses **codemix** mode for Hinglish and Marathi-English orders. |
| Understand and decide | **Sarvam 105B** (`sarvam-105b-conversations`) | Runs the order as a conversation: tool calls for the order state machine (`add_item`, `ask_clarify`, `set_qty`, `propose_substitute`, `confirm_total`, `record_udhaar`), resolves Indian units ("dedh kilo", "paav", "ek dozen", "do packet") and checks the arithmetic between item prices and total. |
| Language switching | **Mayura** (translate, transliterate, language detect) | Converts the order into the shopkeeper's language, transliterates Roman Hinglish ↔ Devanagari and localises reply templates. Item names and numbers stay in structured fields and are never translated. |
| Photo of a list | **Sarvam Vision** | Reads handwritten lists and mixed-script notes into structured items. Stretch: read an MRP label or bill photo for a price sanity check. |
| Voice out | **Bulbul v4 Flash** (`bulbul:v4-flash`) | Speaks the order summary to the shopkeeper in their language, reads the total aloud before confirmation and sends udhaar reminders. Voice-note replies are converted to OGG/Opus so WhatsApp shows a real voice bubble. |
| Call fallback (stretch) | **Sarvam Voice Agents (Samvaad)** | If the shopkeeper does not reply on WhatsApp within ~10 minutes, an AI voice agent calls in Hindi/Marathi, reads the order and captures availability/total by speech. |

### Implementation guidelines

- **Never let the model invent prices.** The shopkeeper sets availability and the total; 105B only parses, checks and asks.
- **Keep item names and numbers out of translation.** Only translate instructions and reply text, so the bill in the customer's language always matches the bill in the shopkeeper's language.
- **Auto language per message.** Reply in the sender's detected language and script; store customer and shopkeeper language as preferences, not hard limits.
- **Voice notes stay ephemeral.** Inbound audio is downloaded from Twilio only to transcribe it, sent to Saaras in memory, and never stored in the database. Empty or failed transcriptions get a localised retry prompt instead of touching order state.
- **Latency and cost.** Call Vision only for images, Bulbul only when a voice reply adds value, and keep voice notes under 30 seconds (the synchronous STT limit).

## Tech stack

| Layer | Choice |
|---|---|
| App and webhook | Next.js, TypeScript |
| AI SDK | `sarvamai` |
| Sarvam models | Saaras v4 (speech to text), Sarvam 105B (chat + tools), Mayura (translate/transliterate), Bulbul v4 Flash (text to speech), Sarvam Vision (documents); optional Samvaad (voice agents) |
| Messaging | Twilio WhatsApp Sandbox |
| Database | PostgreSQL (Supabase) |
| File storage | Supabase Storage |
| Hosting | Vercel (`https://sarvdukaan.saibende.in`) |

## Architecture

```mermaid
flowchart LR
  C[Customer] <--> W[Twilio WhatsApp]
  S[Shopkeeper] <--> W
  W <--> API[Next.js webhook]
  API --> STT[Saaras v4]
  API --> VIS[Sarvam Vision]
  STT --> LLM[Sarvam 105B]
  VIS --> LLM
  API --> LLM
  LLM --> OM[Order manager]
  OM <--> DB[(PostgreSQL)]
  OM --> TR[Mayura]
  TR --> TTS[Bulbul v4 Flash]
  TTS --> API
  API -. no reply from shopkeeper .-> VA[Samvaad voice agent]
```

### Order flow

```mermaid
sequenceDiagram
  participant C as Customer (WhatsApp)
  participant API as SarvDukaan
  participant S as Shopkeeper (WhatsApp)
  C->>API: Voice note / text / photo
  API->>API: Saaras v4 / Vision → 105B → items + address + payment + delivery time
  API->>C: Items + all missing details or questions in one reply
  C->>API: Missing details (if any)
  API->>S: Confirmed order with address, payment and delivery time
  S->>API: Availability + total (voice or text)
  API->>C: Final bill + full total + payment/delivery details
  C->>API: Confirms total
  API->>S: Order accepted with delivery details
  S->>API: Marked delivered (planned) — payment (cash / UPI / udhaar)
  API->>C: Receipt + khata balance (planned)
```

### Engineering notes

- The webhook verifies Twilio's signature, records the event and replies to Twilio quickly. Slow steps (speech-to-text, LLM, vision, translate, TTS) run asynchronously and the reply is sent through the Twilio API. This avoids webhook timeouts and duplicate retries.
- Every incoming message is deduplicated on Twilio's `MessageSid`, so a retried webhook never creates a second order or a second khata entry. Burst messages from one phone are additionally serialised by a per-phone lease (`conversation_locks` + `acquire_conversation_lock` / `release_conversation_lock`), so split messages are processed one after another and cannot both create an order.
- Order extraction captures items, delivery address, payment preference (`cash` = COD, `upi` = pay now, `udhaar` = pay later) and delivery time in one 105B call. Clarifying questions for a draft are stored on the order (`orders.pending_questions`); missing checkout details are derived from the draft fields. A draft is forwarded to the shopkeeper as soon as the item list is clear and both an address and a payment preference are known (or were saved from an earlier order) — no separate "confirm items" turn is required. The customer's address and payment preference are saved back to `customers` only when an order is confirmed (or an address/payment-only first message is received), so abandoned drafts never overwrite defaults; each order keeps its own `delivery_address`, `payment_mode` and `delivery_time` snapshot. Short confirm/cancel replies are treated as language-neutral so they do not flip the customer's stored language. For voice notes, the Saaras language code also disambiguates Roman code-mixed speech (for example Marathi-English versus Hinglish) while Devanagari script remains the strongest signal.
- Checkout safety is enforced deterministically around the model: payment normalisation maps only explicit COD/UPI/udhaar phrases and rejects cards and vague timing words; a card mention in the message overrides a model misclassification; vague addresses fall back to the saved address and partial flat/house corrections merge with it; delivery times are validated and unclear/impossible ones trigger a localised clarification question.
- A customer can have more than one order at a time: only an open `draft` or a bill awaiting confirmation (`priced`) holds the next message in that conversation. While an earlier order is `confirmed` or `accepted`, a message containing new items starts a new order; `status`, `cancel` and checkout edits (address/payment/time) work on those confirmed/accepted orders too, and checkout edits on a priced order update the bill in place. A reorder message ("same as last time") rebuilds the latest accepted/delivered order without an extraction call.
- Stale state is cleaned opportunistically before reads: drafts older than 60 minutes and confirmed/priced orders older than 24 hours become `expired`. Each order has a short `#REF` based on its id; the shopkeeper sees pending refs, prices the oldest confirmed order by default, and can target a specific order by including its `#REF`.
- Cost and abuse guards: more than 15 inbound messages per minute from one phone are skipped before any model call, and pure greetings/thanks are answered from local templates without calling Sarvam.
- Outbound notifications are truthful: if sending the new-order message to the shopkeeper fails, the customer confirmation still succeeds but says the notification could not be delivered and that the order is saved, rather than claiming it was sent.
- Inbound voice notes from both customers and shopkeepers are detected by their `audio/*` media type, downloaded from Twilio with Basic auth, and transcribed with Saaras v4 (`mode: "codemix"`, automatic language detection). The transcript then enters the same order, pricing and language-preference flows as typed text. Empty, failed or over-30-second transcriptions get a short localised retry prompt without changing any order state; photos and other non-audio attachments still receive a friendly unsupported reply.
- For pricing, the shopkeeper must state the final total; the model never computes or invents it. Item prices are per ordered unit, unavailable items are shown on the bill and excluded from the item subtotal, and an unstated delivery charge is derived deterministically from `total − item subtotal` so the full breakdown is always shown. If the stated prices and total do not add up, the bill is held and the shopkeeper is asked to correct the total. A partial pricing reply (for example, prices now and total later) is saved in `orders.pricing_draft` until the order is complete.
- Item extraction and pricing parsing use strict JSON schemas and validation; low-confidence or invalid output triggers a clarifying question or a single retry instead of a guess (API/network errors are not retried).
- Mayura translates only outbound message text; the canonical order stays in structured JSON, so translation can never change item names or numbers.
- Bulbul replies are converted to OGG/Opus before sending so WhatsApp shows a native voice-note bubble; voice notes longer than 30 seconds use the batch STT endpoint.
- Sarvam API errors are retried with exponential backoff on 429/5xx only; 4xx errors (invalid request, auth, exhausted credits) are surfaced immediately instead of being retried.

## Data model

| Table | Main fields |
|---|---|
| shops | id, name, phone, language, delivery_charge |
| customers | id, shop_id, phone, name, language, address, preferred_payment_mode, created_at |
| orders | id, shop_id, customer_id, status, delivery_charge, total, payment_mode, delivery_address, delivery_time, pending_questions, pricing_draft, created_at, updated_at |
| order_items | id, order_id, name, quantity, unit, unit_price, available, note, position |
| khata_entries | id, customer_id, order_id, amount, type, note, created_at |
| webhook_events | id, message_sid (unique), from_phone, payload, processed_at |
| conversation_locks | phone (primary key), locked_until, updated_at — short-lived per-phone processing lease |

Order status: `draft → confirmed → priced → accepted → delivered` (or `cancelled` / `expired` from any active state). A priced order whose total the customer rejects returns to `confirmed` so the shopkeeper can re-enter pricing.

- `draft`: order is being collected (items, address, payment preference and delivery time).
- `confirmed`: items and required checkout details are complete and the order is with the shopkeeper for availability and pricing.
- `priced`: shopkeeper entered availability, prices and the total; waiting for the customer to confirm or reject the bill.
- `accepted`: customer confirmed the total.
- `delivered`: order handed over; cash / UPI / udhaar recorded (marking delivered is planned).
- `cancelled` / `expired`: dropped by the customer, the shopkeeper or a timeout.

`orders.pending_questions` stores the clarifying questions the bot is still waiting on for item details and unresolved checkout clarifications, and `order_items.position` keeps the customer's item order. `orders.delivery_address`, `orders.payment_mode` and `orders.delivery_time` record how the customer wants that order delivered (delivery time defaults to ASAP when not stated). `orders.pricing_draft` stores a partial shopkeeper pricing reply (availability, item prices, delivery charge or total so far) while follow-up details are pending; it is cleared once the order is priced. `customers.address` and `customers.preferred_payment_mode` save the latest address and payment preference for repeat orders; they are updated only on confirmation or an address/payment-only first message. Short order references are derived from the order id, not stored separately. `conversation_locks` holds per-phone leases with RLS enabled and execute-only RPC access for the server role. Voice notes and photos are not stored in the database; only the resulting transcript enters the normal order fields.

Khata balance for a customer = sum of `udhaar` entries − sum of `payment` entries. `khata_entries.type` is either `udhaar` (credit given) or `payment` (money returned), so partial repayments are tracked accurately.

`shops` and `shop_id` exist from day one so the single-shop MVP can grow to many shops without a painful migration.

## Environment variables

Keep these in `.env.local` and never commit them.

```
SARVAM_API_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_NUMBER=
SHOPKEEPER_PHONE=
SHOP_NAME=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
NEXT_PUBLIC_SITE_URL=https://sarvdukaan.saibende.in
NEXT_PUBLIC_DEMO_VIDEO_URL=
```

- `SHOP_NAME` is optional (default `SarvDukaan Kirana`) and names the shop record created on first contact.
- `NEXT_PUBLIC_SITE_URL` sets the canonical origin used for metadata, Open Graph, `robots.txt` and `sitemap.xml`. It defaults to `https://sarvdukaan.saibende.in`, so it only needs overriding for preview deployments or another domain.
- `NEXT_PUBLIC_DEMO_VIDEO_URL` is optional. Leave it unset to use `public/demo.mp4` on the landing page; set it to a direct HTTPS MP4 URL to play the demo video from external storage instead.
- `NEXT_PUBLIC_*` values are browser-safe. Everything else (`SARVAM_API_KEY`, Twilio credentials, `SUPABASE_SECRET_KEY`) is server-side only and must never reach the client or be committed.
- `.env*` files belong in `.gitignore`. If a secret key is ever exposed, rotate it in the provider dashboard.

## Project structure

```text
sarvdukaan/
├─ src/
│  ├─ app/                             # Next.js App Router: pages + API routes
│  │  ├─ api/
│  │  │  ├─ health/route.ts            # GET  /api/health
│  │  │  └─ webhooks/twilio/route.ts   # POST /api/webhooks/twilio
│  │  ├─ apple-icon.png                # 180×180 touch icon
│  │  ├─ globals.css                   # Tailwind theme tokens and utilities
│  │  ├─ icon.svg                      # Favicon (shop awning + chat bubble)
│  │  ├─ layout.tsx                    # Fonts + shared metadata
│  │  ├─ manifest.ts                   # Web app manifest
│  │  ├─ opengraph-image.png           # 1200×630 social share card
│  │  ├─ opengraph-image.alt.txt       # Alt text for the share card
│  │  ├─ page.tsx                      # Landing page
│  │  ├─ robots.ts                     # /robots.txt
│  │  └─ sitemap.ts                    # /sitemap.xml
│  ├─ components/
│  │  ├─ brand/logo.tsx                # Logo mark + wordmark
│  │  ├─ illustrations/                # Hand-coded SVG art (shop, voice, photo, khata)
│  │  ├─ icons.tsx                     # Shared stroke icon set
│  │  └─ landing/                      # Header, hero, problem, demo video, how it works,
│  │                                   # order story, features, Sarvam stack, CTA, footer
│  └─ lib/
│     ├─ env.ts                        # Server-side environment accessors
│     ├─ phone.ts                      # WhatsApp phone normalisation
│     ├─ site.ts                       # Site URL, title, description, links
│     ├─ db/                           # Supabase repositories (shops, customers, orders, webhook events)
│     ├─ orders/                       # Order types, state machine, khata, schemas, replies, voice helpers, service
│     ├─ sarvam/                       # Sarvam AI client + model wrappers
│     │  ├─ stt.ts                     # Saaras v4 — speech to text
│     │  ├─ llm.ts                     # Sarvam 105B — extraction + conversation
│     │  ├─ translate.ts               # Mayura — translate, transliterate, detect
│     │  ├─ tts.ts                     # Bulbul v4 Flash — text to speech
│     │  └─ vision.ts                  # Sarvam Vision — document and list parsing
│     ├─ supabase/                     # Admin (server) and public (browser) clients
│     └─ twilio/                       # Messaging, media download, signature check
├─ supabase/
│  └─ migrations/
│     ├─ 0001_init_schema.sql          # Tables, indexes, RLS enabled
│     ├─ 0002_pricing_draft.sql        # Partial shopkeeper pricing reply column
│     ├─ 0003_checkout_details.sql     # Saved address/payment + order delivery details
│     └─ 0004_reliability.sql          # Per-phone conversation lock + webhook rate-limit index
├─ evals/                              # Evaluation dataset + metric definitions
├─ public/
│  └─ demo.mp4                         # Optional landing-page demo recording (see Deployment)
└─ .env.example                        # Environment variable template (no secrets)
```

## Getting started

Prerequisites: Node.js 22+, pnpm 10+.

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create the local environment file from the template and fill in your credentials:

   ```bash
   cp .env.example .env.local
   ```

   Never commit `.env` or `.env.local`.

3. Apply the database migrations in order — `supabase/migrations/0001_init_schema.sql`, `0002_pricing_draft.sql`, `0003_checkout_details.sql`, then `0004_reliability.sql` — to your Supabase project (SQL editor or Supabase CLI).

4. Start the development server:

   ```bash
   pnpm dev
   ```

5. For local WhatsApp testing, expose the app through a public tunnel (for example ngrok) and set the Twilio WhatsApp Sandbox "When a message comes in" URL to:

   ```text
   https://<public-host>/api/webhooks/twilio
   ```

Endpoints:

- `GET /api/health` — service health check
- `POST /api/webhooks/twilio` — Twilio WhatsApp webhook (verified with `X-Twilio-Signature`)

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm build`.

## Deployment

The app deploys to Vercel with the custom domain `https://sarvdukaan.saibende.in`.

1. Import the repository in Vercel and set the environment variables listed in `.env.example` (at minimum the ones the webhook and database need).
2. Attach `sarvdukaan.saibende.in` to the Vercel project and configure the DNS records Vercel provides.
3. Point the Twilio WhatsApp Sandbox inbound URL to `https://sarvdukaan.saibende.in/api/webhooks/twilio`.

`NEXT_PUBLIC_SITE_URL` (used for canonical links, Open Graph, `robots.txt` and `sitemap.xml`) defaults to `https://sarvdukaan.saibende.in`. Set it only on preview deployments or alternative domains.

### Landing page demo video

The landing page has a "Watch it work" section directly below the hero (`#demo`, `src/components/landing/demo-video.tsx`) that plays a 15-second demo walkthrough when a video is configured. To add your recording:

1. Drop the clip at `public/demo.mp4` (MP4, ideally H.264/AAC, around 15 seconds, under ~5 MB), commit and push so Vercel rebuilds and deploys — the video appears automatically.
2. Or set `NEXT_PUBLIC_DEMO_VIDEO_URL` to a direct HTTPS MP4 URL in Vercel and redeploy. (YouTube/Drive share links are web pages, not direct MP4s; use a direct MP4 URL or add an embed component instead.)
3. Until a video is present, the section shows a friendly "Demo video coming soon" placeholder. Prefer a real screen recording of the flow; with `cacheComponents` static generation, adding the file or env var requires a fresh build/redeploy.

## Privacy and safety

- Each customer can see only their own orders and udhaar.
- Each shopkeeper can see only their own shop's orders and khata.
- Incoming webhook requests are verified with Twilio's signature.
- An order is forwarded to the shopkeeper only when its item list and checkout details (address + payment preference) are complete, and the customer always confirms the itemised full total before it is accepted for delivery.
- Only the data needed for orders is stored. Voice notes are downloaded only for transcription and are not stored in the database; photos are not processed yet.
- Row Level Security (RLS) is enabled in Supabase, and the secret key is used only from server-side code.

## Testing and demo

Test checklist:

- Hinglish text order, Devanagari text order, Marathi voice note, and a photo of a handwritten list
- Tricky quantities: "dedh kilo", "do packet", "250 gram", "ek dozen", mixed units
- An unclear item → clarifying question → customer confirms
- An unavailable item → substitute or removal → revised total → customer confirms
- Customer rejects the total → shopkeeper re-enters it
- Shopkeeper replies by voice note → availability and total are parsed correctly
- Empty, unclear or overlong voice note → friendly retry prompt and order left unchanged
- Udhaar recorded, khata balance shown, partial repayment recorded
- Duplicate webhook delivery → still one order and one khata entry
- Two quick split messages from one phone → merged into one order, not duplicates
- Shopkeeper replies in Hindi/Marathi; customer receives replies in their own language and script
- Vague address / partial flat correction / card payment / impossible delivery time → bot clarifies or safely falls back
- Two confirmed orders pending → shopkeeper prices oldest first, or targets a specific `#REF`
- "same as last time" → new order from the last accepted order without re-typing items
- Cancel / edit address or payment / check status after an order was auto-confirmed
- Draft left for over an hour, or confirmed/priced order left for over a day → expired cleanly

### Evaluation

We evaluate Sarvam's performance on a fixed set of 20–30 realistic orders across Hindi, Marathi and Hinglish, in Devanagari and Roman script, with loose units and code-mixed brand names.

Metrics we record:

- Item and quantity extraction accuracy after unit normalisation
- Clarification rate, and how many orders need more than one question
- Saaras codemix vs default transcription on the same Hinglish/Marathi voice notes
- Response time per step (STT, 105B, Mayura, TTS)
- Substitution and total-confirmation correctness
- Duplicate webhook deliveries and idempotency

### Demo walkthrough

1. Customer sends a Hinglish voice note: "Bhaiya, dedh kilo atta, ek Parle-G aur ek litre tel."
2. SarvDukaan replies with the item list (in their language/script) and asks to confirm.
3. Shopkeeper receives the order in their language with a short voice summary, marks one item unavailable and replies with the total including delivery charge.
4. Customer sees the revised list and full total (and can hear it read aloud), and confirms.
5. Shopkeeper marks the order delivered on udhaar; customer receives a receipt and their khata balance.
6. Optional: a photo of a handwritten list and a Marathi voice reminder for the udhaar.

## Roadmap

- [x] WhatsApp text message in, reply out
- [x] Text order to item list (Sarvam 105B)
- [x] Clarifying questions for unclear items and quantities
- [x] Customer item confirmation and shopkeeper new-order notification
- [x] Delivery address, payment preference and delivery time with 1–2 message checkout and saved defaults
- [x] One-message repeat ordering and "same as last time" reorder
- [x] Duplicate webhook protection (idempotent `MessageSid`) and per-phone message serialisation
- [x] Order expiry, `#REF` / FIFO shopkeeping pricing, rate limiting, post-confirmation status/edit/cancel
- [x] Shopkeeper text pricing and customer confirmation, rejection or cancellation of the full total
- [ ] Unavailable item → substitute or remove, with re-confirmation
- [x] Voice note orders (Saaras v4, codemix mode)
- [ ] Mayura translation and transliteration for shopkeeper ↔ customer
- [ ] Udhaar record with running balance
- [ ] Photo list orders (Sarvam Vision)
- [ ] Voice replies (Bulbul v4 Flash, OGG/Opus)
- [x] Shopkeeper voice-note replies
- [ ] Read-aloud total before confirmation
- [ ] Khata voice reminders
- [ ] Samvaad voice call fallback for unresponsive shopkeeper (stretch)
- [ ] Sarvam evaluation set (20–30 orders) with metrics
- [ ] Test with a real shop
- [x] Live link at [sarvdukaan.saibende.in](https://sarvdukaan.saibende.in)
- [ ] Demo video on the landing page

## Limitations

- One shop only (the schema is ready for multiple)
- Prices are entered by the shopkeeper; there is no product and price catalogue yet
- Customer and shopkeeper voice-note inputs are supported (Saaras v4, codemix mode, automatic language detection); replies and bills are text-only for now
- Photo lists are not supported yet; images get a friendly unsupported reply
- No online payments, maps or delivery fleet; card payments are not supported, and payment preference (COD / UPI / Udhaar) is captured on the order without charging or marking it paid
- Rate limiting is a per-phone inbound message cap stored from recent webhook events, not a distributed quota service
- The Twilio Sandbox has trial limits: every tester must join it, opt-in expires after 3 days of inactivity, and free-form WhatsApp replies only work inside the 24-hour session window
- Synchronous Saaras calls are limited to about 30 seconds of audio; longer voice notes get a friendly retry prompt and would need batch STT (not implemented yet)
- Native WhatsApp voice-note bubbles require OGG/Opus; other audio formats arrive as regular audio attachments
- Speech and item extraction can make mistakes (accents, dialects, unusual brand names), so users confirm every order

## Future plans

Multiple shops, a shopkeeper dashboard, UPI payments, a product and price catalogue for faster billing, khata payment reminders, voice-agent call fallbacks for shops that prefer phone calls, and all 22 Indian languages plus English supported by Saaras.

## Author

[SaiBende](https://github.com/SaiBende)
