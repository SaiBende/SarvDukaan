# SarvDukaan

**Bolo, aur order ho gaya.** (Just say it, and your order is placed.)

A WhatsApp ordering assistant for neighbourhood kirana shops, built with Sarvam AI for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) (Dec 25–30, 2026). Track: Open Initiative.

> **Status:** Milestones 1–5 are implemented in the codebase: WhatsApp text, voice-note and photo-list orders; shopkeeper pricing and total confirmation; Bulbul v4 Flash voice replies with read-aloud totals; Mayura translation/transliteration; Sarvam Vision photo reading; substitutions shown old → new; checkout details (delivery address, payment preference and delivery time), one-message repeat/reorder, add-to-confirmed-order handling, shopkeeper delivery/payment recording, udhaar approval with khata balance, customer khata history, shopkeeper khata summary and voice reminders; reliability/privacy guards; and a runnable evaluation runner with metrics. Checked-in pure and mocked-service tests cover these flows. Migrations `0001`–`0005` are applied; apply `0006_m4_media_and_substitutions.sql` (substitutions column and private voice-reply storage bucket) and `0007_khata_reminders.sql` (last-reminder timestamp and khata history index) before using those M4/M5 features live.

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
- **Udhaar with a memory.** Every credit and repayment is an entry, so the khata shows a running balance and recent history. The shopkeeper can see who owes what at a glance and send friendly Bulbul voice reminders for pending udhaar, individually or in a small batch.

## How it works

1. The customer sends an order by text, voice note or a photo of a handwritten list, for example: "Bhaiya, 2 kilo atta, ek Parle-G aur ek litre tel. Ghar 12 MG Road, Pune — COD, 7 baje tak."
2. SarvDukaan extracts the items, delivery address, payment preference (COD/cash, UPI/pay now or udhaar/pay later) and delivery time (ASAP if not stated). Voice notes are transcribed with Saaras v4 and photo lists are read with Sarvam Vision before the same extraction step. Anything unclear or missing is asked in one combined reply, for example "2 atta — kaunsa unit? + delivery address + payment?".
3. As soon as the items and required checkout details are complete, the order is confirmed and sent to the shopkeeper automatically — a typical order takes 1–2 customer messages. The customer's address and payment preference are saved for next time. The shopkeeper also gets a Bulbul voice-note summary of the new order in their language.
4. The shopkeeper gets the items, delivery address, payment preference and delivery time, and replies by text, voice note or photo with availability, prices and the total, including any delivery charge.
5. The customer sees an itemised bill (with payment and delivery details), hears the total read aloud as an OGG/Opus voice note, then confirms the total, rejects it (so the shopkeeper can re-enter it) or cancels. If an item is unavailable and the shopkeeper proposed a replacement, the bill shows a clear old → new substitution list that the customer confirms with the total.
6. The shopkeeper marks the order delivered and records the payment (`delivered #REF`, `paid #REF`). For udhaar orders, the shopkeeper approves or rejects the credit before delivery (`approve #REF` / `reject #REF`); approved udhaar is added to the customer's khata and a later repayment clears the balance. A customer can ask for their khata balance or recent history (`mera khata history`), the shopkeeper can view the shop's khata summary and send voice reminders (`remind khata all` or `remind khata <phone suffix>`), add more items while a confirmed order has not been priced yet, or place another order at any time, even while an earlier order is awaiting the shopkeeper or out for delivery.

## Handling real-world cases

Kirana orders are messy. SarvDukaan handles the common surprises explicitly instead of guessing:

| Situation | What happens |
|---|---|
| Item or quantity is unclear | The bot asks one short clarifying question in the same reply as any missing checkout details; model questions in another language or script are replaced with a localised question |
| Item name is vague or quantity is implausible | Vague names ("saman", "kuch") and absurd quantities (for example 200 kg atta) block confirmation and get a localised clarification instead |
| Delivery address or payment is missing | The bot asks for the address and payment choice (COD / UPI / Udhaar) together in one message; a delivery time can be added and defaults to ASAP |
| Address is vague or partial | "Home", "ghar" or "same address" uses the saved address when one exists, otherwise asks for the full address; a partial correction like "Flat 4B" merges with the saved full address |
| Payment is a card | Cards are not supported; the bot asks the customer to choose COD, UPI or Udhaar and never stores a card (or an unclear timing word like "later") as cash or udhaar |
| Delivery time is unclear or impossible | The bot asks for a valid time (for example "30 minutes", "7 pm" or "tomorrow morning") instead of storing nonsense; leaving it out means ASAP |
| Customer orders again | Saved address and payment let a repeat customer order in one message; a new order can start even while an earlier order is in progress |
| Customer adds items while an order awaits pricing | New item messages add to that confirmed order (matching items sum quantities, capped at 25 lines); saying "new order" or messaging after the order is accepted starts a separate order |
| Customer says "same as last time" | A new order is rebuilt from the latest accepted/delivered order with saved/last address and payment, and delivery time reset to ASAP |
| Customer sends two quick messages | Messages from one phone are serialised, so split item and checkout messages merge into one order instead of racing into duplicates |
| Customer abandons a draft | Drafts expire after 60 minutes, so the next message starts a fresh order instead of reviving stale items |
| Order sits unanswered | Confirmed or priced orders expire after 24 hours; the shopkeeper is never asked to price an old order |
| Several orders wait for the shopkeeper | Each order gets a short `#REF`; without a ref the oldest order is priced first (FIFO), and a shopkeeper reply can target `#REF` |
| Item is out of stock | The shopkeeper marks it unavailable and excludes it from the total; if they propose a substitute, the revised bill shows a clear old → new list and the customer confirms the full total (including substitutions) before accepting |
| Customer changes their mind | The customer can cancel or edit a draft, cancel after seeing the bill, or query status, edit address/payment/time and cancel an order even after it was auto-confirmed; a priced bill can also be updated with new delivery details |
| Total looks wrong | The customer rejects the total and the shopkeeper re-enters it |
| Shopkeeper notification fails | The customer is told the order is saved but the shopkeeper notification did not go through, instead of being falsely told it was sent |
| Someone floods the bot | More than 15 messages per minute from one phone are skipped before any model call; simple greetings and thanks are answered without a model call |
| Customer wants udhaar | The udhaar order waits for the shopkeeper's approval; approved udhaar adds an entry to the khata, rejected udhaar asks the customer to choose COD or UPI, and `delivered`/`paid` commands record completion and repayment |
| Customer asks for khata balance | A message like "mera khata kitna hai" gets the running balance (udhaar minus repayments), even while a draft is open, without calling the model; "mera khata history" adds the latest 8 entries newest first |
| Shopkeeper wants a khata report | "khata summary" (or "kitna udhaar baaki hai") lists customers with outstanding balances, total pending udhaar, the last reminder date and a reminder hint — computed locally, no model call |
| Shopkeeper sends khata reminders | "remind khata all" or "remind khata <phone suffix>" sends each customer a voice reminder in their stored language with a text fallback; batches are capped at 5 per command, remaining customers (including failed sends) are reported, unknown or ambiguous suffixes get a clear reply, and one failed send never stops the rest |
| Shopkeeper sends a long reply | Long outbound messages are split into ordered WhatsApp-sized chunks; inbound text, media and model calls have hard caps and timeouts |
| Customer sends a photo | Sarvam Vision reads the list in reading order and feeds the text into the same extraction step; a clear caption (for example address and payment) is combined with the list. Mixed attachments use the first image; unreadable photos get a localised retry prompt |
| Customer or shopkeeper sends a voice note | Saaras v4 transcribes it in codemix mode with automatic language detection, then it follows the same order or pricing flow |
| Customer wants to hear the reply or total | Order confirmations, shopkeeper new-order messages and bills include a Bulbul v4 Flash OGG/Opus voice note in the recipient's language; bills read the total and any substitutions aloud, and TTS/storage failures fall back to text |
| More than 25 items are sent | Extraction returns up to 50 items so the bot can reply with a friendly localised 25-item limit message instead of a generic technical error |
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
| Language switching | **Mayura** (translate, transliterate, language detect) | Translates model-generated clarifying questions into the customer's language and script in one batched call per message when they arrive in another language. Optional transliteration of Roman Hinglish replies to Devanagari before speech is opt-in via `VOICE_TRANSLITERATION_ENABLED=true`. Reply templates are localised in four languages; item names and numbers stay in structured fields and are never translated. |
| Photo of a list | **Sarvam Vision** | Reads handwritten lists and mixed-script notes from WhatsApp photos (and shopkeeper price-note photos) into text blocks that feed the normal order and pricing extraction. Stretch: read an MRP label or bill photo for a price sanity check. |
| Voice out | **Bulbul v4 Flash** (`bulbul:v4-flash`) | Speaks order confirmations, new-order summaries to the shopkeeper, read-aloud bills (including totals and substitutions) and khata reminders in the recipient's language. OGG/Opus at 24 kHz so WhatsApp shows a real voice bubble; voice-note files are served through short-lived signed URLs from private Supabase Storage. |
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
  S->>API: Commands: delivered / paid / approve / reject (#REF)
  API->>C: Delivery, payment and khata balance updates
```

### Engineering notes

- The webhook verifies Twilio's signature, records the event and replies to Twilio quickly. Slow steps (speech-to-text, LLM, vision, translate, TTS) run asynchronously and the reply is sent through the Twilio API. This avoids webhook timeouts and duplicate retries.
- Every incoming message is deduplicated on Twilio's `MessageSid`, so a retried webhook never creates a second order or a second khata entry. Burst messages from one phone are additionally serialised by a per-phone lease (`conversation_locks` + `acquire_conversation_lock` / `release_conversation_lock`), so split messages are processed one after another and cannot both create an order.
- Order extraction captures items, delivery address, payment preference (`cash` = COD, `upi` = pay now, `udhaar` = pay later) and delivery time in one 105B call. Clarifying questions for a draft are stored on the order (`orders.pending_questions`); missing checkout details are derived from the draft fields. A draft is forwarded to the shopkeeper as soon as the item list is clear and both an address and a payment preference are known (or were saved from an earlier order) — no separate "confirm items" turn is required. The customer's address and payment preference are saved back to `customers` only when an order is confirmed (or an address/payment-only first message is received), so abandoned drafts never overwrite defaults; each order keeps its own `delivery_address`, `payment_mode` and `delivery_time` snapshot. Short confirm/cancel replies are treated as language-neutral so they do not flip the customer's stored language. For voice notes, the Saaras language code also disambiguates Roman code-mixed speech (for example Marathi-English versus Hinglish) while Devanagari script remains the strongest signal.
- Checkout safety is enforced deterministically around the model: payment normalisation maps explicit COD/UPI/udhaar phrases, ignores negated mentions (so "khata nahi, UPI" resolves to UPI), and rejects cards and vague timing words; a card mention in the message overrides a model misclassification; vague addresses fall back to the saved address and partial flat/house corrections merge with it; delivery times are validated against the same length limit stored by the schema and unclear/impossible ones trigger a localised clarification question.
- A customer can have more than one order at a time: only an open `draft` or a bill awaiting confirmation (`priced`) holds the next message in that conversation. While an order is `confirmed` and not yet priced, new item messages add to it (same-name/unit lines sum quantities, capped at 25 lines); an explicit "new order" message or items sent while the earlier order is `accepted` start another order. `status`, `cancel` and checkout edits (address/payment/time) work on confirmed/accepted orders too, and checkout edits on a priced order update the bill in place. A reorder message ("same as last time") rebuilds the latest accepted/delivered order without an extraction call.
- Language preferences distinguish Devanagari Hindi (`hi-IN`) from Roman Hinglish (`hi-Latn-IN`), alongside Marathi (`mr-IN`) and English (`en-IN`); replies follow the detected language and script and fall back to the stored preference on neutral replies.
- Stale state is cleaned opportunistically before reads: drafts older than 60 minutes and confirmed/priced orders older than 24 hours become `expired`. Each order has a short `#REF` based on its id; the shopkeeper sees pending refs, prices the oldest confirmed order by default, and can target a specific order by including its `#REF`.
- Order completion is command-driven and idempotent: `delivered #REF` marks an accepted order delivered, `paid #REF` records the payment (and clears the khata balance for an approved udhaar order), `approve #REF` posts the udhaar charge to `khata_entries` (one charge per order via a unique index), and `reject #REF` asks the customer to choose COD/UPI. An already-rejected udhaar order cannot be approved later, and a bare `khata`/`udhaar` reply after rejection repeats the COD/UPI prompt instead of being read as a balance query. Repeated commands acknowledge without duplicating khata entries or customer notifications, and switching an approved udhaar order to COD/UPI removes its khata charge.
- Deterministic item guards catch extraction mistakes before confirmation: vague item names and implausible quantities become localised clarifying questions, and model-generated clarifying questions in another language or script are replaced with a question in the customer's language. Replies and model fields are length-capped, inbound text is capped at 2000 characters, and oversized webhook bodies are rejected before processing.
- Cost and abuse guards: more than 15 inbound messages per minute from one phone are skipped before any model call, and pure greetings/thanks are answered from local templates without calling Sarvam. Twilio message-status callbacks and empty webhook calls are ignored with empty TwiML before any DB or model work. Model, speech-to-text and media-download calls are time-boxed; media downloads are streamed with a running byte cap (one abort timer covers fetch and body); outbound messages are split into ordered chunks within WhatsApp/Twilio length limits.
- Outbound notifications are truthful: if sending the new-order message to the shopkeeper fails, the customer confirmation still succeeds but says the notification could not be delivered and that the order is saved, rather than claiming it was sent.
- Inbound voice notes from both customers and shopkeepers are detected by their `audio/*` media type, downloaded from Twilio with Basic auth, and transcribed with Saaras v4 (`mode: "codemix"`, automatic language detection). The transcript then enters the same order, pricing and language-preference flows as typed text. Empty, failed, timed-out or over-30-second transcriptions get a short localised retry prompt without changing any order state.
- Photo attachments (`image/*`, excluding SVG) from customers or shopkeepers are downloaded in memory, parsed with Sarvam Vision (`extractDocumentText`, 30-second budget, blocks in reading order) and the extracted text is combined with any caption and passed into the same customer extraction or shopkeeper pricing flow. Vision failures and empty results get localised retry prompts without touching order state. Messages with only other media types (for example PDFs or video) get the friendly unsupported-media reply; when a message mixes an image with other files, the first image is processed.
- For pricing, the shopkeeper must state the final total; the model never computes or invents it. Item prices are per ordered unit, unavailable items are shown on the bill and excluded from the item subtotal, and an unstated delivery charge is derived deterministically from `total − item subtotal` on first pricing so the full breakdown is always shown. On a re-price after the customer rejects a total, the previously agreed delivery charge is preserved; if the new total does not match it, the bill is held for correction instead of silently deriving a different delivery charge. If the stated prices and total do not add up, the bill is held and the shopkeeper is asked to correct the total. A partial pricing reply (for example, prices now and total later) is saved in `orders.pricing_draft` until the order is complete.
- Substitutions are explicit structured pricing data (`substitute`) rather than free text in `note`: when the shopkeeper marks an item unavailable and mentions a replacement, the replacement is merged/carried forward per position, stored in `order_items.substitute` (migration 0006), shown on the bill as an old → new list with a confirm-or-reject note, and read aloud in the bill speech. Availability flips clear stale substitutes and notes; nothing is assumed for unavailable items.
- Item extraction and pricing parsing use strict JSON schemas and validation; low-confidence or invalid output triggers a clarifying question or a single retry instead of a guess (API/network errors are not retried). More than 25 extracted items raise a dedicated `OrderTooManyItemsError` that is never retried, and every customer extraction path replies with the friendly localised 25-item limit message.
- Mayura translates model-generated clarifying questions (customer and shopkeeper) into the recipient's language/script when they do not already match it, batching all mismatched questions into one translation call per message and falling back to a localised generic question if translation fails. For voice replies, optional Mayura transliteration of Roman Hinglish to Devanagari is controlled by `VOICE_TRANSLITERATION_ENABLED` (off by default to avoid an extra Sarvam call per Hinglish voice reply). The canonical order stays in structured JSON, so translation can never change item names or numbers.
- Voice replies use Bulbul v4 Flash (`bulbul:v4-flash`) with per-language profiles, output OGG/Opus at 24 kHz and are hosted in the private `sarvdukaan-media` Supabase Storage bucket via one-hour signed URLs (`SUPABASE_MEDIA_BUCKET` overrides the bucket). Packaged reply messages attach the voice note to the text reply; any TTS, transliteration or storage failure logs a sanitized warning and sends the text reply without media. Set `VOICE_REPLIES_ENABLED=false` to keep replies text-only. Voice reply speech is capped at 1,200 characters with surrogate-safe slicing (Bulbul accepts up to 2,500); inbound STT still uses the synchronous Saaras limit. If signing fails the uploaded object is removed, and old expired voice-reply objects are pruned best-effort on later uploads.
- Khata reporting and reminders are deterministic and local, with no LLM calls. A customer history query shows the balance plus the latest 8 entries newest first (backed by the `khata_entries (customer_id, created_at desc)` index from migration 0007). In the shopkeeper flow, reminder commands are parsed first, then the shopkeeper khata summary, then pending-order pricing; the summary uses dedicated patterns that ignore pricing replies mentioning `udhaar` and `total`. Reminder targets must be a single unambiguous phone suffix or `all`; numbers mixed with `all` or multiple numbers are ignored. The summary lists up to 20 customers with outstanding balances (largest first), the total pending amount and the last reminder date. Reminders are capped at 5 customers per command to stay inside the 60-second webhook budget, sent sequentially with per-target error isolation, voiced in each customer's stored language with silent text fallback, and `customers.last_khata_reminder_at` is updated only after a successful send. `remind khata all` picks customers who have never been reminded first, then the oldest reminders, so repeating the command reaches the remaining balances without re-sending to the previous batch; the remaining count includes failed sends, which stay eligible next time.
- A customer `status` question with no active order now looks up the customer's latest order in any status (for example a delivered order) and answers locally without calling the model; a draft also answers `status` locally.
- Sarvam API errors are retried with exponential backoff on 429/5xx only; 4xx errors (invalid request, auth, exhausted credits) are surfaced immediately instead of being retried.

## Data model

| Table | Main fields |
|---|---|
| shops | id, name, phone, language, delivery_charge |
| customers | id, shop_id, phone, name, language, address, preferred_payment_mode, last_khata_reminder_at, created_at |
| orders | id, shop_id, customer_id, status, delivery_charge, total, payment_mode, delivery_address, delivery_time, pending_questions, pricing_draft, delivered_at, payment_status, payment_recorded_at, udhaar_status, created_at, updated_at |
| order_items | id, order_id, name, quantity, unit, unit_price, available, note, substitute, position |
| khata_entries | id, customer_id, order_id, amount, type, note, created_at — unique order-linked `udhaar` and `payment` entries make retries idempotent |
| webhook_events | id, message_sid (unique), from_phone, payload (allowlisted Twilio metadata only), processed_at |
| conversation_locks | phone (primary key), locked_until, updated_at — short-lived per-phone processing lease |

Order status: `draft → confirmed → priced → accepted → delivered` (or `cancelled` / `expired` from any active state). A priced order whose total the customer rejects returns to `confirmed` so the shopkeeper can re-enter pricing.

- `draft`: order is being collected (items, address, payment preference and delivery time).
- `confirmed`: items and required checkout details are complete and the order is with the shopkeeper for availability and pricing.
- `priced`: shopkeeper entered availability, prices and the total; waiting for the customer to confirm or reject the bill.
- `accepted`: customer confirmed the total; no further pricing changes.
- `delivered`: order handed over; `delivered_at` records when it was marked delivered and `payment_status` (`pending`, `paid` or `udhaar`) records the payment outcome.
- `cancelled` / `expired`: dropped by the customer, the shopkeeper or a timeout.

`orders.pending_questions` stores the clarifying questions the bot is still waiting on for item details and unresolved checkout clarifications, and `order_items.position` keeps the customer's item order. `orders.delivery_address`, `orders.payment_mode` and `orders.delivery_time` record how the customer wants that order delivered (delivery time defaults to ASAP when not stated). `orders.pricing_draft` stores a partial shopkeeper pricing reply (availability, item prices, delivery charge or total so far) while follow-up details are pending; it is cleared once the order is priced. `orders.udhaar_status` (`pending`, `approved` or `rejected`, only for `payment_mode = 'udhaar'`) tracks credit approval before delivery, and `payment_recorded_at` records when payment or khata settlement was recorded. `customers.address` and `customers.preferred_payment_mode` save the latest address and payment preference for repeat orders; they are updated only on confirmation or an address/payment-only first message. `customers.language` and `shops.language` default to `hi-Latn-IN`, with `hi-IN` kept for Devanagari Hindi. `customers.last_khata_reminder_at` records when the shopkeeper last sent a khata reminder (migration 0007), and the `khata_entries (customer_id, created_at desc)` index from the same migration backs recent-history queries. Short order references are derived from the order id, not stored separately. `conversation_locks` holds per-phone leases with RLS enabled and execute-only RPC access for the server role. Inbound voice notes and photos are not stored in the database; only the resulting transcript or extracted list text enters the normal order fields. `order_items.substitute` stores a shopkeeper-proposed replacement for an unavailable item. Outbound voice replies are written to the private `sarvdukaan-media` Storage bucket (created by migration 0006) with random object paths and shared through short-lived signed URLs; they contain no phone numbers or message metadata in the path. `webhook_events.payload` stores only allowlisted Twilio metadata (message SID, type, segment/media counts and similar), never the message body, profile name, phone numbers or media URLs.

Khata balance for a customer = sum of `udhaar` entries − sum of `payment` entries. `khata_entries.type` is either `udhaar` (credit given) or `payment` (money returned), so partial repayments are tracked accurately. Approving an udhaar order posts the charge once (`khata_entries_order_udhaar_unique`), and recording payment against it posts the repayment once (`khata_entries_order_payment_unique`).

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
SUPABASE_MEDIA_BUCKET=sarvdukaan-media
VOICE_REPLIES_ENABLED=true
VOICE_TRANSLITERATION_ENABLED=false
NEXT_PUBLIC_SITE_URL=https://sarvdukaan.saibende.in
NEXT_PUBLIC_DEMO_VIDEO_URL=
```

- `SHOP_NAME` is optional (default `SarvDukaan Kirana`) and names the shop record created on first contact.
- `SUPABASE_MEDIA_BUCKET` is optional (default `sarvdukaan-media`) and names the private Storage bucket created by migration `0006` for short-lived Bulbul voice-reply files. Voice replies fall back to text if upload or signing fails.
- `VOICE_REPLIES_ENABLED` is optional (default `true`). Set it to `false` to disable Bulbul voice replies and send text only.
- `VOICE_TRANSLITERATION_ENABLED` is optional (default `false`). Set it to `true` to transliterate Roman Hinglish replies to Devanagari with Mayura before Bulbul TTS; leaving it off saves one Mayura call per Hinglish voice reply.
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
│     ├─ privacy.ts                    # Log redaction, webhook allowlist, safe text limits
│     ├─ async.ts                      # Timeout wrapper for model and media calls
│     ├─ db/                           # Supabase repositories (shops, customers, orders, khata, locks, webhook events)
│     ├─ orders/                       # Order types, state machine, khata, schemas, guards, replies, voice/photo helpers, service
│     │  ├─ localize.ts                # Mayura question localisation with localised fallback
│     │  ├─ photo.ts                   # Image content-type detection, filenames, Vision language hints
│     │  └─ voice-reply.ts             # Bulbul OGG/Opus voice replies + optional Hinglish transliteration + storage upload
│     ├─ sarvam/                       # Sarvam AI client + model wrappers
│     │  ├─ stt.ts                     # Saaras v4 — speech to text
│     │  ├─ llm.ts                     # Sarvam 105B — extraction + conversation
│     │  ├─ translate.ts               # Mayura — translate, transliterate, detect
│     │  ├─ tts.ts                     # Bulbul v4 Flash — text to speech
│     │  └─ vision.ts                  # Sarvam Vision — document and list parsing
│     ├─ supabase/                     # Admin (server), public (browser) clients, private media storage upload/signing
│     └─ twilio/                       # Messaging, chunking, media download, inbound parser, signature check
├─ supabase/
│  └─ migrations/
│     ├─ 0001_init_schema.sql          # Tables, indexes, RLS enabled
│     ├─ 0002_pricing_draft.sql        # Partial shopkeeper pricing reply column
│     ├─ 0003_checkout_details.sql     # Saved address/payment + order delivery details
│     ├─ 0004_reliability.sql          # Per-phone conversation lock + webhook rate-limit index
│     ├─ 0005_order_completion.sql     # Delivery/payment/udhaar fields, khata idempotency, language + PII cleanup
│     ├─ 0006_m4_media_and_substitutions.sql # order_items.substitute + private voice-reply Storage bucket
│     └─ 0007_khata_reminders.sql      # customers.last_khata_reminder_at + khata history index
├─ tests/                              # Checked-in pure + mocked-service tests (`pnpm test`)
├─ evals/                              # Evaluation dataset, metric definitions + runnable runner (`pnpm eval`)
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

3. Apply the database migrations in order — `supabase/migrations/0001_init_schema.sql`, `0002_pricing_draft.sql`, `0003_checkout_details.sql`, `0004_reliability.sql`, `0005_order_completion.sql`, `0006_m4_media_and_substitutions.sql`, then `0007_khata_reminders.sql` — to your Supabase project (SQL editor or Supabase CLI). Migration `0006` adds `order_items.substitute` and creates the private `sarvdukaan-media` Storage bucket used by voice replies and substitutions; migration `0007` adds `customers.last_khata_reminder_at` and the khata history index used by shopkeeper khata summaries and voice reminders.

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

The landing page has a "Watch it work" section directly below the hero (`#demo`, `src/components/landing/demo-video.tsx`) that plays a full-feature demo walkthrough (text, voice note and photo-list orders, pricing and substitutions, Bulbul voice bill, udhaar approval, khata history, summary and voice reminders) when a video is configured. The narrator voice, customer voice notes, read-aloud bill and khata reminder are generated with Bulbul v4 Flash. To add your recording:

1. Drop the clip at `public/demo.mp4` (MP4, ideally H.264/AAC, around 100 seconds, under ~10 MB), commit and push so Vercel rebuilds and deploys — the video appears automatically.
2. Or set `NEXT_PUBLIC_DEMO_VIDEO_URL` to a direct HTTPS MP4 URL in Vercel and redeploy. (YouTube/Drive share links are web pages, not direct MP4s; use a direct MP4 URL or add an embed component instead.)
3. Until a video is present, the section shows a friendly "Demo video" placeholder explaining that the recording is unavailable and pointing to the live WhatsApp flow. Prefer a real screen recording of the flow; with `cacheComponents` static generation, adding the file or env var requires a fresh build/redeploy.

## Privacy and safety

- Each customer can see only their own orders and udhaar.
- Each shopkeeper can see only their own shop's orders and khata.
- Incoming webhook requests are verified with Twilio's signature.
- An order is forwarded to the shopkeeper only when its item list and checkout details (address + payment preference) are complete, and the customer always confirms the itemised full total before it is accepted for delivery.
- Only the data needed for orders is stored. Inbound voice notes are downloaded only for transcription and are not stored in the database; inbound photos are downloaded in memory and sent to Sarvam Vision for reading, and the extracted list text enters the normal order fields. Outbound voice replies are uploaded to a private Supabase Storage bucket with random object paths and shared with Twilio through one-hour signed URLs; orphan uploads are removed if signing fails and old expired voice-reply objects are pruned best-effort on later uploads (a bucket lifecycle policy can complement this). Webhook audit rows and logs never contain message bodies, transcripts, extracted lists or media URLs.
- Webhook audit rows keep only allowlisted Twilio metadata; message bodies, profile names, phone numbers and media URLs are left out of the audit payload, and error logs redact phone numbers and email addresses. Profile names are sanitised before persistence/display.
- Inputs and upstream calls are bounded: webhook bodies (64 KB), inbound text (2000 characters), attachments (5 per message, 10 MB per download), model/STT/translation/TTS/Vision/storage calls (time-boxed: 35s LLM, 25s STT, 30s Vision, 15s Mayura/TTS, 10s storage), and outbound replies are chunked into ordered WhatsApp-sized messages.
- Row Level Security (RLS) is enabled in Supabase, and the secret key is used only from server-side code.

## Testing and demo

Run the checked-in test suite (pure helpers plus mocked-DB/Twilio/Sarvam service scenarios; no network or credentials needed):

```bash
pnpm test
```

Test checklist:

- Hinglish text order, Devanagari text order, Marathi voice note, and a photo of a handwritten list
- Tricky quantities: "dedh kilo", "do packet", "250 gram", "ek dozen", mixed units
- An unclear item → clarifying question → customer confirms (model questions in another language are translated with Mayura or replaced with a localised question)
- An unavailable item → shopkeeper proposes substitute → bill shows old → new list → customer confirms or rejects
- Customer rejects the total → shopkeeper re-enters it
- Shopkeeper replies by voice note or photo → availability and total are parsed correctly
- Empty, unclear or overlong voice note → friendly retry prompt and order left unchanged
- Unreadable photo or non-image attachment → friendly localised reply and order left unchanged
- Voice reply generated (Bulbul OGG/Opus, optional Mayura Hinglish transliteration via `VOICE_TRANSLITERATION_ENABLED=true`) → voice note attached to confirmation/order/bill; TTS failure degrades to text
- Bill voice note reads the total and substitutions aloud
- More than 25 items in one message → friendly 25-item limit reply (not a generic technical error)
- `status` after delivery → latest order status returned without calling the model
- Udhaar approved/rejected by the shopkeeper; approved udhaar adds to khata, balance query shows the amount, and a repayment clears it
- Customer khata history → balance plus the latest 8 entries newest first without calling the model
- Shopkeeper `khata summary` → outstanding balances, total pending udhaar and last reminder date, without calling the model
- Shopkeeper `remind khata all` / `remind khata <phone suffix>` → localised voice reminder per customer with text fallback, reminder timestamp recorded, batch capped at 5 with repeated `all` reaching the rest, failures isolated, unknown/ambiguous suffixes handled
- Shopkeeper `delivered #REF` and `paid #REF` commands update the order; repeated commands are idempotent
- Adding items to a confirmed order merges quantities and updates checkout; explicit "new order" starts a fresh order
- Vague item names or absurd quantities are clarified locally instead of confirmed; foreign-language model questions are localised
- Hinglish messages store `hi-Latn-IN` and Devanagari Hindi stores `hi-IN`; neutral replies keep the stored preference
- Duplicate webhook delivery → still one order and one khata entry
- Two quick split messages from one phone → merged into one order, not duplicates
- Shopkeeper replies in Hindi/Marathi; customer receives replies in their own language and script
- Vague address / partial flat correction / card payment / impossible delivery time → bot clarifies or safely falls back
- Two confirmed orders pending → shopkeeper prices oldest first, or targets a specific `#REF`
- "same as last time" → new order from the last accepted order without re-typing items
- Cancel / edit address or payment / check status after an order was auto-confirmed
- Draft left for over an hour, or confirmed/priced order left for over a day → expired cleanly

### Evaluation

Run the checked-in evaluation runner over the fixed dataset in `evals/` (Hindi, Marathi and Hinglish orders in Devanagari and Roman script, with loose units and code-mixed brand names):

```bash
# Validate the dataset without network calls
pnpm eval:offline

# Live evaluation against Sarvam 105B (requires SARVAM_API_KEY)
pnpm eval -- --file evals/orders.sample.jsonl --limit 10 --out evals-report.json
```

The live runner reports: extraction exact match (item name, normalised quantity and unit), item precision/recall/F1, clarification quality (unclear cases ask at least one question; clear cases do not), 105B extraction latency (average/p50/p95) with other stages left unmeasured in the text-only run, and safety (no invented items or prices; the extraction schema has no price fields). Transcript accuracy on a recorded voice subset and per-stage Mayura/TTS latency are documented as separate manual checks. Dataset format and metric definitions live in `evals/README.md`.

### Demo walkthrough

1. Customer sends a Hinglish voice note: "Bhaiya, dedh kilo atta, ek Parle-G aur ek litre tel." (or a photo of a handwritten list).
2. SarvDukaan transcribes/reads it, extracts the item list and auto-confirms if address and payment are known; otherwise it asks for everything missing in one reply.
3. Shopkeeper receives the order in their language with a Bulbul voice summary, marks one item unavailable with a substitute and replies with the total including delivery charge.
4. Customer sees the revised list with the old → new substitution and full total, hears it read aloud in a Bulbul voice note, and confirms.
5. Shopkeeper marks the order delivered on udhaar; customer receives a receipt, their khata balance and a voice reply.
6. Optional: a photo of a handwritten list, `mera khata history` from the customer, and a shopkeeper `khata summary` / `remind khata all` voice reminder for pending udhaar.

## Roadmap

- [x] WhatsApp text message in, reply out
- [x] Text order to item list (Sarvam 105B)
- [x] Clarifying questions for unclear items and quantities
- [x] Customer item confirmation and shopkeeper new-order notification
- [x] Delivery address, payment preference and delivery time with 1–2 message checkout and saved defaults
- [x] One-message repeat ordering and "same as last time" reorder
- [x] Duplicate webhook protection (idempotent `MessageSid`) and per-phone message serialisation
- [x] Order expiry, `#REF` / FIFO shopkeeping pricing, rate limiting, post-confirmation status/edit/cancel
- [x] Shopkeeper delivery/payment recording and udhaar approval with khata balance
- [x] Add-to-confirmed-order items, item guards, localised clarifications and checked-in tests
- [x] Shopkeeper text pricing and customer confirmation, rejection or cancellation of the full total
- [x] Unavailable item → substitute or remove, with re-confirmation (old → new substitution list on the bill)
- [x] Voice note orders (Saaras v4, codemix mode)
- [x] Mayura translation and transliteration for shopkeeper ↔ customer (clarification localisation + Hinglish speech transliteration)
- [x] Udhaar record with running balance
- [x] Photo list orders (Sarvam Vision)
- [x] Voice replies (Bulbul v4 Flash, OGG/Opus)
- [x] Shopkeeper voice-note replies
- [x] Read-aloud total before confirmation
- [x] Khata history, shopkeeper khata summary and voice reminders (Bulbul)
- [ ] Samvaad voice call fallback for unresponsive shopkeeper (stretch)
- [x] Sarvam evaluation set (20 seed orders) with metrics and runnable runner (`pnpm eval`)
- [ ] Record voice-transcript subset (Saaras codemix vs default)
- [ ] Test with a real shop
- [x] Live link at [sarvdukaan.saibende.in](https://sarvdukaan.saibende.in)
- [ ] Demo video on the landing page (local `public/demo.mp4` exists; production deployment needs verification)

## Limitations

- One shop only (the schema is ready for multiple)
- Prices are entered by the shopkeeper; there is no product and price catalogue yet
- Customer and shopkeeper voice-note inputs are supported (Saaras v4, codemix mode, automatic language detection), and replies include Bulbul OGG/Opus voice notes on confirmations, new-order notifications, bills and khata reminders. The Samvaad call fallback is a planned extension, not built yet
- Khata reminders are triggered manually by the shopkeeper with `remind khata all` or `remind khata <phone suffix>`; there is no scheduled/automatic reminder job. Batches send to at most 5 customers per command (repeat `remind khata all` for the rest), the summary lists up to 20 accounts, and migration `0007_khata_reminders.sql` must be applied for the summary and last-reminder timestamp to work live
- Photo orders use Sarvam Vision on image attachments (JPG/PNG/WebP, in-memory, 30-second budget); PDFs, video and other files get a friendly unsupported reply. Handwriting recognition can make mistakes, so the extracted list is shown for confirmation
- Substitutions are shopkeeper-proposed replacement names shown old → new on the bill; there is no catalogue to validate replacement products or prices, and the shopkeeper's stated total stays authoritative
- Voice replies need migration `0006` (private `sarvdukaan-media` bucket) and a short-lived signed URL; if TTS, transliteration or storage fails the reply falls back to text. Hinglish speech transliteration is opt-in via `VOICE_TRANSLITERATION_ENABLED=true`; by default Hinglish is spoken directly to save one Sarvam call per reply. Voice replies are only attached to selected messages (confirmations, shopkeeper new-order summaries and bills) to balance cost and latency
- No online payment gateway, maps or delivery fleet; card payments are not supported. Cash/UPI collection is recorded by the shopkeeper's `paid` command; SarvDukaan does not charge or verify UPI payments itself
- Operational limits: up to 25 items per order (extraction returns up to 50 so the bot can show a friendly limit message), 2000 characters per inbound text message, 5 attachments per message, 10 MB per media download, and replies chunked up to about four WhatsApp-sized messages (very long replies are truncated with an ellipsis)
- Rate limiting is a per-phone inbound message cap stored from recent webhook events, not a distributed quota service
- The Twilio Sandbox has trial limits: every tester must join it, opt-in expires after 3 days of inactivity, and free-form WhatsApp replies only work inside the 24-hour session window
- Synchronous Saaras calls are limited to about 30 seconds of audio; longer voice notes get a friendly retry prompt and would need batch STT (not implemented yet)
- Native WhatsApp voice-note bubbles require OGG/Opus; other audio formats arrive as regular audio attachments
- The checked-in evaluation dataset has 20 seed cases; growing it further (20–30 target with more code-mixed variety) and recording a voice transcript subset are still to do
- Speech and item extraction can make mistakes (accents, dialects, unusual brand names), so users confirm every order

## Future plans

Multiple shops, a shopkeeper dashboard, UPI payments, a product and price catalogue for faster billing, scheduled/automatic khata reminders, voice-agent call fallbacks for shops that prefer phone calls, and all 22 Indian languages plus English supported by Saaras.

## Author

[SaiBende](https://github.com/SaiBende)
