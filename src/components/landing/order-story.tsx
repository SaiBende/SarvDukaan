import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import {
  ArrowRightIcon,
  CheckIcon,
  MicIcon,
  PlayIcon,
  ReceiptIcon,
  SparklesIcon,
  SwapIcon,
} from "@/components/icons";

const waveHeights = [8, 13, 19, 11, 24, 16, 9, 21, 14, 18, 8, 15, 10, 20, 12];

const points = [
  {
    title: "Understands how people order",
    description:
      "“Dedh kilo”, “paav”, “do packet”, brand names and mixed scripts are part of the flow — not exceptions.",
    icon: MicIcon,
    tint: "bg-saffron-200 text-forest-800",
  },
  {
    title: "Asks before assuming",
    description:
      "Unclear quantity? One short question. Item out of stock? A clear swap, shown as old → new, then confirmed again.",
    icon: SwapIcon,
    tint: "bg-forest-100 text-forest-700",
  },
  {
    title: "Total pehle, packing baad mein",
    description:
      "The full total, including delivery, is read out and confirmed before the order is accepted.",
    icon: ReceiptIcon,
    tint: "bg-clay-100 text-clay-600",
  },
];

interface MessageProps {
  tag?: string;
  children: ReactNode;
}

function OutgoingMessage({ tag, children }: MessageProps) {
  return (
    <div className="flex flex-col items-end gap-1.5">
      {tag ? (
        <p className="flex items-center gap-1 pr-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-forest-900/45">
          <SparklesIcon className="h-3 w-3 text-saffron-600" />
          {tag}
        </p>
      ) : null}
      {children}
    </div>
  );
}

function IncomingMessage({ tag, children }: MessageProps) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      {tag ? (
        <p className="flex items-center gap-1 pl-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-forest-900/45">
          <SparklesIcon className="h-3 w-3 text-saffron-600" />
          {tag}
        </p>
      ) : null}
      {children}
    </div>
  );
}

const outgoingBubble =
  "max-w-[90%] rounded-[1.35rem] rounded-br-md bg-forest-700 px-3.5 py-3 text-sm leading-6 text-cream-50 shadow-sm";
const incomingBubble =
  "max-w-[92%] rounded-[1.35rem] rounded-bl-md border border-forest-900/10 bg-white px-3.5 py-3 text-sm leading-6 text-forest-900 shadow-sm";

function ChatPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[430px]">
      <div
        aria-hidden="true"
        className="absolute -inset-5 -z-10 rotate-2 rounded-[3rem] bg-gradient-to-br from-saffron-300/80 via-cream-100 to-forest-200/80"
      />
      <div className="relative rounded-[2.7rem] border border-forest-900/20 bg-forest-900 p-2.5 shadow-[0_44px_90px_-42px_rgba(10,42,33,0.7)]">
        <div className="overflow-hidden rounded-[2.15rem] bg-[#F6F0E3]">
          {/* Chat header */}
          <div className="flex items-center gap-3 bg-forest-800 px-4 py-3.5 text-cream-50">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-50 p-1.5">
              <LogoMark className="h-full w-full" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight">SarvDukaan</p>
              <p className="text-[11px] text-cream-50/65">
                WhatsApp order · online
              </p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-cream-50/10 px-2.5 py-1 text-[10px] font-medium text-cream-50/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              live
            </span>
          </div>

          {/* Messages */}
          <div className="space-y-4 px-3.5 py-4 sm:px-4">
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-900/40">
              Today · 10:42
            </p>

            <OutgoingMessage tag="Saaras v4 · voice note to text">
              <div className={outgoingBubble}>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-50 text-forest-800">
                    <PlayIcon className="h-3.5 w-3.5 translate-x-px" />
                  </span>
                  <div
                    aria-hidden="true"
                    className="flex flex-1 items-center justify-between"
                  >
                    {waveHeights.map((height, index) => (
                      <span
                        key={index}
                        className="w-[3px] rounded-full bg-cream-50/80"
                        style={{ height: `${height}px` }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[11px] text-cream-50/75">
                    0:07
                  </span>
                </div>
                <p className="mt-3 border-l-2 border-saffron-400/80 pl-2.5 text-[13px] leading-5 text-cream-50/85">
                  &ldquo;Bhaiya, dedh kilo atta, ek Parle-G aur ek litre tel
                  bhej do.&rdquo;
                </p>
                <p className="mt-1.5 text-right text-[10px] text-cream-50/55">
                  10:42
                </p>
              </div>
            </OutgoingMessage>

            <IncomingMessage tag="Sarvam 105B · structured order">
              <div className={incomingBubble}>
                <p className="font-medium">
                  Namaste! Aapka order samajh aa gaya.
                </p>
                <ul className="mt-2 divide-y divide-forest-900/10 text-[13px]">
                  <li className="flex items-center justify-between gap-4 py-1.5">
                    <span>Atta</span>
                    <span className="font-semibold">1.5 kg</span>
                  </li>
                  <li className="flex items-center justify-between gap-4 py-1.5">
                    <span>Parle-G</span>
                    <span className="font-semibold">1 packet</span>
                  </li>
                  <li className="flex items-center justify-between gap-4 py-1.5">
                    <span>Tel</span>
                    <span className="font-semibold">1 litre</span>
                  </li>
                </ul>
                <p className="mt-2.5 rounded-xl bg-cream-100 px-3 py-2 text-[12px] text-forest-900/75">
                  Sab sahi hai? Confirm kar dein.
                </p>
                <p className="mt-1.5 text-right text-[10px] text-forest-900/40">
                  10:42
                </p>
              </div>
            </IncomingMessage>

            <OutgoingMessage>
              <div className={outgoingBubble}>
                Haan, sahi hai ✓
                <p className="mt-1 text-right text-[10px] text-cream-50/55">
                  10:43
                </p>
              </div>
            </OutgoingMessage>

            <IncomingMessage tag="Prices from the shop · full total">
              <div className={incomingBubble}>
                <p>
                  Shop se update: teeno items available hain. Delivery ke saath
                  total:
                </p>
                <div className="mt-2.5 rounded-2xl border border-forest-900/10 bg-cream-50 p-3 text-[12.5px]">
                  <dl className="space-y-1.5">
                    <div className="flex justify-between gap-3">
                      <dt className="text-forest-900/70">
                        Atta <span className="text-forest-900/45">· 1.5 kg</span>
                      </dt>
                      <dd className="font-medium">₹75</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-forest-900/70">
                        Parle-G{" "}
                        <span className="text-forest-900/45">· 1 packet</span>
                      </dt>
                      <dd className="font-medium">₹10</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-forest-900/70">
                        Tel <span className="text-forest-900/45">· 1 litre</span>
                      </dt>
                      <dd className="font-medium">₹140</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-forest-900/70">Delivery</dt>
                      <dd className="font-medium">₹20</dd>
                    </div>
                  </dl>
                  <div className="mt-2.5 flex items-center justify-between border-t border-dashed border-forest-900/20 pt-2.5">
                    <span className="font-semibold">Full total</span>
                    <span className="font-display text-lg font-semibold leading-none text-forest-900">
                      ₹245
                    </span>
                  </div>
                </div>
                <p className="mt-2">Confirm karein?</p>
                <p className="mt-1.5 text-right text-[10px] text-forest-900/40">
                  10:45
                </p>
              </div>
            </IncomingMessage>

            <OutgoingMessage>
              <div className={outgoingBubble}>
                Confirm ✓
                <p className="mt-1 text-right text-[10px] text-cream-50/55">
                  10:46
                </p>
              </div>
            </OutgoingMessage>

            <IncomingMessage tag="Order accepted · receipt saved">
              <div className={incomingBubble}>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-500 text-cream-50">
                    <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.6} />
                  </span>
                  <div>
                    <p className="font-medium">Order confirm ho gaya!</p>
                    <p className="mt-1 text-[12.5px] text-forest-900/70">
                      Packing shuru. Payment: cash on delivery. Dhanyavaad!
                    </p>
                  </div>
                </div>
                <p className="mt-1.5 text-right text-[10px] text-forest-900/40">
                  10:46
                </p>
              </div>
            </IncomingMessage>
          </div>

          {/* Decorative message bar */}
          <div
            aria-hidden="true"
            className="flex items-center gap-2 border-t border-forest-900/10 bg-cream-50/80 px-4 py-3"
          >
            <div className="h-9 flex-1 rounded-full border border-forest-900/10 bg-white px-4 py-2.5 text-[11px] text-forest-900/35">
              Message
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-700 text-cream-50">
              <MicIcon className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrderStory() {
  return (
    <section
      id="in-action"
      className="relative scroll-mt-24 overflow-hidden border-b border-forest-900/10 bg-cream-200/70"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 opacity-60"
      >
        <div className="absolute -left-24 top-20 h-80 w-80 rounded-full bg-saffron-200/60 blur-3xl" />
        <div className="absolute -right-24 bottom-10 h-96 w-96 rounded-full bg-forest-100/80 blur-3xl" />
      </div>

      <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-6 py-20 sm:py-28 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">
            See it in action
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-900 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            From &ldquo;Bhaiya, bhej do&rdquo; to a confirmed order.
          </h2>
          <p className="mt-4 text-base leading-7 text-forest-900/70">
            Here is how one Hinglish voice note moves through SarvDukaan —
            understood, checked, priced and confirmed before anything is
            packed.
          </p>

          <ul className="mt-9 space-y-5">
            {points.map((point) => (
              <li key={point.title} className="flex gap-4">
                <span
                  className={[
                    "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm",
                    point.tint,
                  ].join(" ")}
                >
                  <point.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-forest-900">
                    {point.title}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-forest-900/70">
                    {point.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-9 flex items-start gap-2 text-xs leading-5 text-forest-900/55">
            <ArrowRightIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Illustrative conversation with sample prices. Text replies switch to
            the sender&apos;s language and script with Mayura; voice replies use
            Bulbul v4 Flash.
          </p>
        </div>

        <ChatPreview />
      </div>
    </section>
  );
}
