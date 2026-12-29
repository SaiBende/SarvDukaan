# SarvDukaan

**Bolo, aur order ho gaya.**  
WhatsApp ordering for neighbourhood kirana shops.

Built with Sarvam AI for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) (Dec 25–30, 2026) · Track: Open Initiative.

- Live app: **https://sarvdukaan.saibende.in**
- Demo video: on the landing page (`#demo`) or [`public/demo.mp4`](./public/demo.mp4)
- Repo: **https://github.com/SaiBende/SarvDukaan**

## What it is

Neighbourhood kirana shops take orders on WhatsApp already. SarvDukaan gives that chat a proper order flow: customers send text, a voice note, or a photo of a handwritten list; the shopkeeper sets prices and the final total; the customer confirms the bill before packing; and udhaar is tracked in a khata instead of a notebook.

No new app for customers or shopkeepers, no platform commission, and no minimum-order rules added by SarvDukaan.

**Why it helps**

- Customers can order in Hinglish, Hindi, Marathi or English, by text, voice or photo — no catalogue to browse.
- Shopkeepers see a clean order with address, payment preference and delivery time, and set every price and the final total themselves.
- Out-of-stock items can be replaced with a clear old → new substitution and the customer confirms the new total.
- Udhaar approvals, repayments, customer history, shop-wide summary and voice reminders live in one khata.
- The bot never invents prices. Deterministic guards catch vague items, impossible quantities, bad addresses/times and card payments before an order is confirmed.

## What it can do

| Area | What works |
|---|---|
| WhatsApp orders | Text, voice note (Saaras v4) and photo of a handwritten list (Sarvam Vision) |
| Checkout | Items, quantities/units, delivery address, payment preference (COD/UPI/udhaar) and optional delivery time; asks for everything missing in one reply and auto-confirms when complete |
| Languages | Hinglish, Hindi, Marathi and English; Devanagari Hindi (`hi-IN`) and Roman Hinglish (`hi-Latn-IN`) are stored separately |
| Shopkeeper pricing | Availability, prices, delivery charge and final total; partial replies saved; total mismatches held for correction |
| Substitutions | Unavailable item + proposed replacement shown old → new on bill and read aloud |
| Voice replies | Bulbul v4 Flash OGG/Opus voice notes for confirmations, new-order summaries, bills and khata reminders; falls back to text on failure |
| Orders after confirming | Add items while awaiting pricing (same items merge, max 25 lines), reorder with "same as last time", edit address/payment/time, check status, cancel |
| Udhaar & khata | Shopkeeper approves/rejects udhaar before delivery; approved udhaar posts to khata; customer balance + latest 8 history entries; shopkeeper summary (up to 20 accounts); voice reminders in capped batches of 5 |
| Safety & limits | Signature-verified Twilio webhook, MessageSid dedupe, per-phone lock, 15 messages/min rate limit, 60 min draft / 24 h order expiry, 25-item cap, 2000-char text cap, 10 MB streamed media cap, timeouts, PII-scrubbed audit payload |

## How an order works

1. **Customer sends an order** on WhatsApp: text, voice note or photo list.
   - Voice notes are transcribed with Saaras v4 (`codemix`, auto language).
   - Photos are read with Sarvam Vision.
2. **Sarvam 105B extracts the order**: items, quantities/units, delivery address, payment preference and delivery time. Unclear or missing details become one localised reply (model questions are translated with Mayura when needed).
3. **Order auto-confirms** once items, address and payment are complete. The customer gets a confirmation; the shopkeeper gets the order (with a Bulbul voice summary) and a short `#REF`.
4. **Shopkeeper replies with a price**: e.g. `Sab hai, total 170`, or mentions an out-of-stock item and a substitute. 105B extracts availability, prices, delivery charge and total; SarvDukaan checks the arithmetic and never invents prices.
5. **Customer gets an itemised bill** (old → new substitution if any) and a Bulbul voice note that reads the total aloud. The customer replies `haan` to accept, `galat` / `nahi` to reject for re-pricing, or `cancel`.
6. **Completion & khata**: shopkeeper sends `delivered #REF`, `paid #REF`, `approve #REF` or `reject #REF`. Approved udhaar adds to the customer's khata; `paid` records repayment. Customers can ask for `mera khata kitna hai` or `mera khata history`; the shopkeeper can send `khata summary` or `remind khata all`.

## Sarvam AI models used

| Model / product | Used for |
|---|---|
| **Saaras v4** (`saaras:v4`) | Voice-note transcription for customers and shopkeepers (`mode: "codemix"`, auto language detection) |
| **Sarvam 105B** (`sarvam-105b-conversations`) | Strict-JSON order extraction and shopkeeper pricing extraction; models only parse — prices and totals come from the shopkeeper |
| **Mayura** | Batched translation of model-generated clarifying questions into the customer/shopkeeper language; optional Hinglish → Devanagari transliteration before TTS via `VOICE_TRANSLITERATION_ENABLED=true` |
| **Sarvam Vision** | Reads handwritten shopping lists and shopkeeper price-note photos into text for the same extraction pipeline |
| **Bulbul v4 Flash** (`bulbul:v4-flash`) | OGG/Opus voice replies and khata reminders; also used for the narrator and in-chat audio in the demo video |
| **Samvaad** (voice agents) | Planned stretch: call a shopkeeper who doesn't reply. Not built yet. |

## Try it on WhatsApp (judges & testers)

### Quick look

- Open **https://sarvdukaan.saibende.in** for the overview and the full feature demo video (`#demo`).
- Run the checked-in tests locally with no API keys:
  ```bash
  pnpm install
  pnpm test
  pnpm eval:offline
  ```

### Test live on WhatsApp (customer side)

**Need the Twilio Sandbox join code?** Email **bendesai5703@gmail.com** and you'll get it ASAP.

1. Send the `join <code>` message to the Twilio Sandbox number from your WhatsApp: **+1 415 523 8886**. (You can also find the code in Twilio Console → **Messaging → Try it out → Send a WhatsApp message**.)
2. Send an order to the same number:
   ```text
   2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD
   ```
   You can also send a voice note or a photo of a handwritten list. Add an address or payment preference if the bot asks for it.
3. The bot replies in the chat and confirms the order once items, address and payment are complete.

**Good to know about the live demo**

- The app decides who the shopkeeper is from the server's `SHOPKEEPER_PHONE`. On the live deployment, judges can try the customer flow from their own phone; the shopkeeper inbox is the owner's configured number. For the full two-sided flow (pricing → bill → accept → `delivered`/`paid`/`approve`), either watch the demo video or run locally with two WhatsApp numbers (see below).
- The latest voice, substitution, khata-summary and reminder features need migrations `0006` and `0007` applied to the Supabase project and the latest build deployed. If those are not applied yet, those features either fall back to text or fail; basic text ordering/pricing still works.
- Twilio Sandbox limits: every tester has to join, opt-in expires after 3 days of inactivity, and free-form replies work only inside the 24-hour session window.

## Run locally (developers)

### Prerequisites

- Node.js 22+ and pnpm 10+
- Your own **Sarvam AI** API key with credits
- A **Twilio** account with WhatsApp Sandbox (or a WhatsApp sender)
- A **Supabase** project
- A public HTTPS tunnel for local Twilio webhooks, e.g. `ngrok` or `cloudflared`
- Two WhatsApp numbers for full two-sided testing: one set as `SHOPKEEPER_PHONE`, one as the customer. Both must join the same Twilio Sandbox.

### 1. Install and configure

```bash
git clone https://github.com/SaiBende/SarvDukaan.git
cd SarvDukaan
pnpm install
cp .env.example .env.local
```

Fill in `.env.local` with your own keys (never commit it):

```env
SARVAM_API_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
SHOPKEEPER_PHONE=whatsapp:+91XXXXXXXXXX
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

Optional variables are listed in `.env.example` and the table below.

### 2. Apply Supabase migrations

Run the SQL files in `supabase/migrations/` in order in the Supabase SQL editor or CLI:

```text
0001_init_schema.sql
0002_pricing_draft.sql
0003_checkout_details.sql
0004_reliability.sql
0005_order_completion.sql
0006_m4_media_and_substitutions.sql
0007_khata_reminders.sql
```

`0006` adds `order_items.substitute` and creates the private `sarvdukaan-media` Storage bucket for voice replies. `0007` adds `customers.last_khata_reminder_at` and the khata history index.

### 3. Run and connect Twilio

```bash
pnpm dev
```

In a second terminal, expose localhost:

```bash
ngrok http 3000
# or: cloudflared tunnel --url http://localhost:3000
```

In Twilio Console → **Messaging → Try it out → WhatsApp Sandbox**, set **“When a message comes in”** to:

```text
https://<your-public-tunnel-host>/api/webhooks/twilio
```

Method: `POST`. Twilio signs requests with `TWILIO_AUTH_TOKEN`, so the value in `.env.local` must match your Twilio account. Join the Sandbox from both WhatsApp numbers (`join <code>` to the Sandbox number).

### 4. Try the full flow

**Customer phone** (not `SHOPKEEPER_PHONE`):

```text
2 kg atta aur 1 Parle-G, 12 MG Road Pune, COD
```

Or send a voice note / photo of a handwritten list. The order confirms and the shopkeeper gets a message with a `#REF`.

**Shopkeeper phone** (`SHOPKEEPER_PHONE`):

- Pricing reply: `Sab hai, total 170` (or mention an unavailable item and substitute, e.g. `atta nahi hai, Britannia atta de sakte hain, Parle-G 30, delivery 20, total 50`)
- Customer replies `haan` to accept (or `galat` to reject and re-price).
- For udhaar orders: `approve #REF` or `reject #REF`
- Completion: `delivered #REF`, `paid #REF`
- Khata: `khata summary`, `remind khata all` (or `remind khata 3210`)

**Customer phone**:

- `mera khata kitna hai` — balance
- `mera khata history` — latest 8 entries newest first
- `status`, `cancel`, `same as last time`, or new items while an order awaits pricing

### 5. Run checks

```bash
pnpm test           # pure + mocked-service tests, no network or API keys needed
pnpm eval:offline   # validate the 20-case evaluation dataset offline
pnpm typecheck
pnpm lint
pnpm build
```

Live evaluation against Sarvam 105B (uses `SARVAM_API_KEY` and credits):

```bash
pnpm eval -- --limit 20 --out evals-report.json
```

### Troubleshooting

| Symptom | Check |
|---|---|
| Webhook returns `401 Invalid signature` | The public URL Twilio calls must match your tunnel URL exactly; `TWILIO_AUTH_TOKEN` must match the Twilio account; use `https://` in the Sandbox webhook URL |
| Webhook returns `500 Webhook persistence failed` | Supabase URL/secret key is wrong or migrations `0001`+ haven't been applied |
| Bot doesn't reply in WhatsApp | Check the Sandbox join is still active, the webhook URL is set correctly, and look at the `pnpm dev` logs |
| Shopkeeper messages treated as customer messages | `SHOPKEEPER_PHONE` must be the exact WhatsApp number sending them (normalised to `+91...`) |
| Voice replies or substitutions missing | Apply `0006_m4_media_and_substitutions.sql`; `VOICE_REPLIES_ENABLED` must not be `false` |
| Khata summary/reminders fail | Apply `0007_khata_reminders.sql` |
| Twilio error about 24-hour window | The Sandbox session expired; send `join <code>` again from the phone |

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `SARVAM_API_KEY` | Yes | Sarvam AI API key |
| `TWILIO_ACCOUNT_SID` | Yes | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Yes | Twilio auth token; also verifies webhook signatures |
| `TWILIO_WHATSAPP_NUMBER` | Yes | Sender, e.g. `whatsapp:+14155238886` for Sandbox |
| `SHOPKEEPER_PHONE` | Yes | Shopkeeper WhatsApp number (E.164, e.g. `whatsapp:+9199...`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No* | Supabase publishable key (browser-safe) |
| `SUPABASE_SECRET_KEY` | Yes | Supabase server secret; server-side only |
| `SHOP_NAME` | No | Shop display name; default `SarvDukaan Kirana` |
| `SUPABASE_MEDIA_BUCKET` | No | Private bucket for voice replies; default `sarvdukaan-media` |
| `VOICE_REPLIES_ENABLED` | No | Default `true`; set `false` for text-only replies |
| `VOICE_TRANSLITERATION_ENABLED` | No | Default `false`; `true` transliterates Roman Hinglish to Devanagari before TTS (extra Mayura call) |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical site URL; default `https://sarvdukaan.saibende.in` |
| `NEXT_PUBLIC_DEMO_VIDEO_URL` | No | Optional direct MP4 URL for the landing demo video |

\*Listed in `.env.example`; the server flow mainly needs the URL and secret key. Never commit `.env`, `.env.local`, keys or tokens. If a key is exposed, rotate it in the provider dashboard.

## Project structure

```text
sarvdukaan/
├─ src/
│  ├─ app/                             # Next.js App Router
│  │  ├─ api/health/route.ts           # GET  /api/health
│  │  ├─ api/webhooks/twilio/route.ts  # POST /api/webhooks/twilio
│  │  └─ page.tsx, layout.tsx, globals.css, icons, OG image, robots, sitemap, manifest
│  ├─ components/                      # brand, icons, illustrations, landing sections
│  └─ lib/
│     ├─ env.ts, phone.ts, privacy.ts, async.ts, site.ts
│     ├─ db/                           # Supabase repos: shops, customers, orders, khata, locks, webhook events
│     ├─ orders/                       # schemas, guards, pricing, khata, conversation, localize, voice, photo, service
│     ├─ sarvam/                       # client, stt, llm, translate, tts, vision
│     ├─ supabase/                     # admin/browser clients, storage upload + signed URLs
│     └─ twilio/                       # messaging, chunking, media download, inbound parser, signature verify
├─ supabase/migrations/                # 0001 … 0007 SQL migrations
├─ tests/                              # pure + mocked-service tests (`pnpm test`)
├─ evals/                              # 20-case evaluation dataset, metrics, runner (`pnpm eval`)
├─ public/demo.mp4                     # landing-page demo video
└─ .env.example                        # env template (no secrets)
```

## Data model

| Table | Main fields |
|---|---|
| `shops` | id, name, phone, language, delivery_charge |
| `customers` | id, shop_id, phone, name, language, address, preferred_payment_mode, last_khata_reminder_at |
| `orders` | id, shop_id, customer_id, status, delivery_charge, total, payment_mode, delivery_address, delivery_time, pending_questions, pricing_draft, delivered_at, payment_status, payment_recorded_at, udhaar_status |
| `order_items` | id, order_id, name, quantity, unit, unit_price, available, note, substitute, position |
| `khata_entries` | id, customer_id, order_id, amount, type (`udhaar`/`payment`), note, created_at — unique order-linked entries keep retries idempotent |
| `webhook_events` | id, message_sid (unique), from_phone, payload (allowlisted Twilio metadata only), processed_at |
| `conversation_locks` | phone, locked_until, updated_at — short per-phone processing lease |

Order status flow: `draft → confirmed → priced → accepted → delivered`, with `cancelled` / `expired` from active states. A rejected bill goes `priced → confirmed` for re-pricing.

Khata balance = sum of `udhaar` entries − sum of `payment` entries.

## Privacy, safety and limits

- Twilio webhook signatures are verified; duplicate `MessageSid` deliveries are ignored; messages from one phone are serialised with a per-phone lock.
- Webhook audit rows store only allowlisted Twilio metadata (never message bodies, profile names, phone numbers or media URLs). Error logs redact phone numbers and emails.
- Inbound media is downloaded only for transcription/vision in memory and not stored. Outbound voice objects use random paths, private bucket, one-hour signed URLs; orphans are removed on signing failure and old expired voice objects are pruned best-effort.
- More than 15 inbound messages/minute from one phone are skipped before any model call. Greetings/thanks are answered locally.
- Drafts expire after 60 minutes; confirmed/priced orders after 24 hours. Orders cap at 25 items; inbound text caps at 2000 chars; media caps at 5 attachments / 10 MB per download (streamed with running cap); outbound messages split into up to 4 ordered chunks.
- Upstream calls have timeouts; model output is validated with strict JSON schemas; prices and totals are never invented.
- One-shop MVP right now; the schema has `shop_id` so multiple shops can be added later.

## Deployment

Deployed on **Vercel** with the custom domain **https://sarvdukaan.saibende.in**.

1. Import the repo in Vercel, add the environment variables from `.env.example`/above.
2. Attach the domain and configure DNS as Vercel instructs.
3. Apply Supabase migrations `0001`–`0007`; set Twilio Sandbox inbound webhook to:
   ```text
   https://sarvdukaan.saibende.in/api/webhooks/twilio
   ```
4. Redeploy after changing `public/demo.mp4` or environment variables (landing page is statically generated).

`NEXT_PUBLIC_DEMO_VIDEO_URL` overrides the local `public/demo.mp4` if you want to host the video elsewhere.

## Known limitations

- Single shop; no product/price catalogue (shopkeeper enters prices each time).
- No online payment gateway, maps or delivery fleet; `paid` is a manual confirmation, not UPI verification.
- Samvaad voice-call fallback is not built yet.
- Khata reminders are manual commands (no scheduled reminders); batches are capped at 5 per command.
- Handwriting/voice extraction can make mistakes, so the customer reviews and confirms every order.
- Twilio Sandbox has trial limits (join per tester, 3-day opt-in expiry, 24-hour reply window). Synchronous Saaras voice notes are best under ~30 seconds.
- Latest features need migrations `0006`/`0007` and a fresh deploy; demo video and tests cover the full flow locally even before those are applied.

## Possible next steps

Multiple shops and a shopkeeper dashboard, UPI payment links, a price catalogue for faster billing, scheduled khata reminders, Samvaad call fallback for shopkeepers who prefer phone calls, and broader language coverage.

## Author

[SaiBende](https://github.com/SaiBende)
