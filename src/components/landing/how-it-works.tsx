import {
  MessageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  TagIcon,
} from "@/components/icons";

const steps = [
  {
    number: "01",
    title: "Send the order",
    description:
      "The customer sends a voice note, text or photo of a shopping list on WhatsApp — in Hindi, Marathi, English or a mix.",
    icon: MessageIcon,
    tint: "bg-saffron-200 text-forest-800",
  },
  {
    number: "02",
    title: "Confirm the items",
    description:
      "SarvDukaan turns it into an item list and asks one short question if anything is unclear. No silent guesses.",
    icon: ReceiptIcon,
    tint: "bg-forest-100 text-forest-700",
  },
  {
    number: "03",
    title: "Shopkeeper prices it",
    description:
      "The shop marks what is available and enters the total, including any delivery charge. Out-of-stock items get a clear swap.",
    icon: TagIcon,
    tint: "bg-clay-100 text-clay-600",
  },
  {
    number: "04",
    title: "Confirm and deliver",
    description:
      "The customer confirms the full total. The order is delivered and payment — cash, UPI or udhaar — is recorded in the khata.",
    icon: ShieldCheckIcon,
    tint: "bg-saffron-200 text-forest-800",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 border-y border-forest-900/10 bg-cream-50"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">
            How it works
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-900 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            Four steps from &ldquo;bhej do&rdquo; to delivered.
          </h2>
          <p className="mt-4 text-base leading-7 text-forest-900/70">
            Every order is confirmed twice — once for the items, once for the
            full total — before the shopkeeper packs anything.
          </p>
        </div>

        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <li
              key={step.number}
              className="group flex h-full flex-col rounded-3xl border border-forest-900/10 bg-white p-6 shadow-[0_18px_45px_-34px_rgba(10,42,33,0.5)] transition duration-300 hover:-translate-y-1 hover:border-saffron-400/70 hover:shadow-[0_26px_52px_-32px_rgba(10,42,33,0.45)]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={[
                    "flex h-12 w-12 items-center justify-center rounded-2xl",
                    step.tint,
                  ].join(" ")}
                >
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold tracking-[0.18em] text-forest-900/35">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-forest-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-forest-900/70">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
