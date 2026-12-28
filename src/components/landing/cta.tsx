import {
  ArrowUpRightIcon,
  CheckIcon,
  GitHubIcon,
} from "@/components/icons";
import { GITHUB_URL } from "@/lib/site";

const checks = [
  { label: "Items confirmed", detail: "Voice · Photo · Text" },
  { label: "Total confirmed", detail: "No hidden charges" },
  { label: "Payment recorded", detail: "Cash · UPI · Udhaar" },
];

export function Cta() {
  return (
    <section className="bg-cream-100">
      <div className="mx-auto w-full max-w-6xl px-6 py-20 sm:py-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-saffron-300 via-saffron-400 to-saffron-300 px-6 py-12 shadow-[0_36px_80px_-46px_rgba(10,42,33,0.6)] sm:px-12 sm:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[28px] border-cream-50/20" />
            <div className="absolute -bottom-24 -left-12 h-64 w-64 rounded-full border-[28px] border-forest-900/10" />
            <div className="absolute inset-0 bg-dot-grid opacity-25" />
          </div>

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-900/65">
                Follow the build
              </p>
              <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-forest-900 sm:text-5xl">
                Bolo, aur order ho gaya.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-7 text-forest-900/75">
                SarvDukaan is a working WhatsApp ordering assistant built for
                the Sarvam Year-End Hackathon — voice notes, photo lists,
                shopkeeper totals, substitutions and udhaar khata, all in the
                customer&apos;s language. Watch the 15-second demo, try the live
                WhatsApp flow, or explore the code, architecture and evaluation
                set on GitHub.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_34px_-16px_rgba(10,42,33,0.9)] transition-colors hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900 focus-visible:ring-offset-2 focus-visible:ring-offset-saffron-400"
                >
                  <GitHubIcon className="h-4 w-4" />
                  Explore the code on GitHub
                  <ArrowUpRightIcon className="h-4 w-4 opacity-80" />
                </a>
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-full border border-forest-900/25 bg-cream-50/40 px-5 py-3 text-sm font-semibold text-forest-900 transition-colors hover:bg-cream-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900 focus-visible:ring-offset-2 focus-visible:ring-offset-saffron-400"
                >
                  Watch the 15-second demo
                </a>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-sm lg:justify-self-end">
              <div className="rotate-2 rounded-[1.75rem] border border-forest-900/10 bg-cream-50 p-5 shadow-[0_24px_50px_-24px_rgba(10,42,33,0.45)]">
                <div className="flex items-center gap-2 border-b border-forest-900/10 pb-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-100 text-forest-700">
                    <CheckIcon className="h-4 w-4" strokeWidth={2.4} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-forest-900">
                      Every order, checked twice
                    </p>
                    <p className="text-[11px] text-forest-900/55">
                      Before the shopkeeper packs
                    </p>
                  </div>
                </div>
                <ul className="mt-4 space-y-3">
                  {checks.map((check) => (
                    <li
                      key={check.label}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="flex items-center gap-2.5 font-medium text-forest-900">
                        <span className="h-2 w-2 rounded-full bg-forest-500" />
                        {check.label}
                      </span>
                      <span className="text-right text-[11px] text-forest-900/55">
                        {check.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
