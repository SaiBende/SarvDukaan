import { KiranaShopIllustration } from "@/components/illustrations/kirana-shop";
import {
  ArrowRightIcon,
  CheckIcon,
  MessageIcon,
  PlayIcon,
  SparklesIcon,
} from "@/components/icons";

const highlights = [
  "No app to install",
  "Hindi, Marathi & English",
  "No extra platform fees or minimum order",
  "Full total confirmed before packing",
];

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Warm backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 top-8 h-96 w-96 rounded-full bg-saffron-200/55 blur-3xl" />
        <div className="absolute -right-28 top-1/3 h-[28rem] w-[28rem] rounded-full bg-forest-100/80 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-80 bg-dot-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pb-20 pt-12 sm:pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pb-28 lg:pt-20">
        <div className="relative z-10 max-w-xl">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-forest-900/10 bg-cream-50/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest-700 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-forest-500 ring-4 ring-forest-500/15" />
            WhatsApp ordering for kirana shops
          </p>

          <h1 className="mt-6 font-display text-[2.9rem] font-semibold leading-[0.98] tracking-tight text-forest-900 sm:text-6xl lg:text-[4.2rem]">
            Bolo, aur{" "}
            <span className="relative inline-block text-clay-600">
              order
              <svg
                aria-hidden="true"
                viewBox="0 0 160 14"
                preserveAspectRatio="none"
                fill="none"
                className="absolute -bottom-1.5 left-0 h-3 w-full text-saffron-400"
              >
                <path
                  d="M4 9c34-6 84-8 152-4"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            ho gaya.
          </h1>

          <p className="mt-6 max-w-lg text-base leading-7 text-forest-900/70 sm:text-lg sm:leading-8">
            Order from your neighbourhood kirana shop on WhatsApp — no new app,
            no dark-store fees or minimum-order rules. SarvDukaan turns a voice
            note, message or photo of a shopping list into a confirmed order in
            Hindi, Marathi or English, with the shopkeeper&apos;s own prices
            and full total agreed before anything is packed.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#how-it-works"
              className="group inline-flex items-center gap-2 rounded-full bg-forest-700 px-5 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_34px_-16px_rgba(18,68,53,0.85)] transition-colors hover:bg-forest-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-100"
            >
              See how it works
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
            <a
              href="#demo"
              className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-cream-50/80 px-5 py-3 text-sm font-semibold text-forest-800 transition-colors hover:border-forest-900/30 hover:bg-cream-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-100"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-saffron-200 text-forest-800">
                <PlayIcon className="h-3 w-3 translate-x-px" />
              </span>
              Watch the 15-second demo
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-sm text-forest-900/75">
            {highlights.map((highlight) => (
              <li key={highlight} className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest-100 text-forest-700">
                  <CheckIcon className="h-3 w-3" strokeWidth={2.6} />
                </span>
                {highlight}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[500px] lg:max-w-none">
          <div
            aria-hidden="true"
            className="absolute -inset-3 rotate-2 rounded-[2.75rem] bg-gradient-to-br from-saffron-300/80 via-cream-200 to-forest-200/80"
          />
          <div className="relative overflow-hidden rounded-[2.5rem] border border-forest-900/10 bg-cream-50 shadow-[0_36px_80px_-40px_rgba(10,42,33,0.55)]">
            <KiranaShopIllustration className="h-auto w-full" />
          </div>

          <div className="animate-float-soft absolute -bottom-5 left-5 hidden items-center gap-2.5 rounded-2xl border border-forest-900/10 bg-cream-50/95 px-4 py-2.5 shadow-lg backdrop-blur sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-saffron-200 text-forest-800">
              <MessageIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-forest-900">
                Total pehle, packing baad mein
              </p>
              <p className="text-[11px] text-forest-900/60">
                Full total confirmed every time
              </p>
            </div>
          </div>

          <div className="animate-float-soft-delayed absolute -top-4 right-4 hidden items-center gap-2 rounded-full border border-forest-900/10 bg-cream-50/95 px-3.5 py-2 text-xs font-semibold text-forest-900 shadow-lg backdrop-blur sm:flex">
            <SparklesIcon className="h-4 w-4 text-saffron-500" />
            Built with Sarvam AI
          </div>
        </div>
      </div>
    </section>
  );
}
