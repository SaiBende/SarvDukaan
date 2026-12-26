import {
  CheckIcon,
  MessageIcon,
  ReceiptIcon,
  TagIcon,
} from "@/components/icons";

const audiences = [
  {
    tag: "For customers",
    title: "A small grocery run shouldn't come with a bigger bill.",
    points: [
      "Delivery, handling, packaging and surge fees can pile onto everyday orders — and minimum-order rules push people to buy more than they actually need.",
      "Dark-store apps replace the neighbourhood kirana shop they already trust, often with English-first interfaces that are hard for family members to use.",
      "The final total can creep up with charges that were not clear when the order started.",
    ],
  },
  {
    tag: "For kirana shopkeepers",
    title: "Regulars drift to dark stores while the counter stays offline.",
    points: [
      "Quick-commerce apps compete directly for the shop's own daily orders.",
      "Phone and WhatsApp orders are easy to mishear, forget or argue over, with no simple way to share availability, prices and delivery clearly.",
      "Another app, commission or delivery fleet is out of reach for most neighbourhood shops.",
    ],
  },
];

const answers = [
  {
    title: "Zero install on both sides",
    description:
      "Customers order on WhatsApp, and the shopkeeper uses the shop's own number — no new app and no lost customer relationship.",
    icon: MessageIcon,
  },
  {
    title: "The shop's prices, confirmed first",
    description:
      "Item prices and any delivery charge are set by the shopkeeper and shown in a full total the customer confirms before packing — with no hidden platform fees or minimum-order rules added by SarvDukaan.",
    icon: ReceiptIcon,
  },
  {
    title: "Clear before confirming",
    description:
      "Unclear quantities get one short question, and out-of-stock items are marked clearly on the bill instead of being silently guessed.",
    icon: TagIcon,
  },
];

export function Problem() {
  return (
    <section
      id="problem"
      className="relative scroll-mt-24 overflow-hidden bg-forest-900 text-cream-50"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-dot-grid-light opacity-40" />
        <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-forest-500/25 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-saffron-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron-400">
            The problem
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-cream-50 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            Quick delivery is convenient. Its extra charges are not.
          </h2>
          <p className="mt-4 text-base leading-7 text-cream-50/70">
            Customers want their neighbourhood shop&apos;s prices and a clear
            total — not surprise fees or minimum-order rules. Kirana owners want
            to keep their regulars without buying into another dark-store app.
          </p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          {audiences.map((audience) => (
            <article
              key={audience.tag}
              className="flex flex-col rounded-[1.75rem] border border-cream-50/10 bg-cream-50/[0.045] p-6 backdrop-blur-sm sm:p-7"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-400/90">
                {audience.tag}
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold leading-snug tracking-tight text-cream-50">
                {audience.title}
              </h3>
              <ul className="mt-5 space-y-3.5">
                {audience.points.map((point) => (
                  <li key={point} className="flex gap-3 text-sm leading-6 text-cream-50/70">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-saffron-400/15 text-saffron-300">
                      <CheckIcon className="h-3 w-3" strokeWidth={2.6} />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[2rem] border border-cream-50/10 bg-forest-800/70 p-6 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-50/45">
            How SarvDukaan answers it
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {answers.map((answer) => (
              <div key={answer.title} className="flex gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-saffron-400/15 text-saffron-300 ring-1 ring-inset ring-saffron-400/25">
                  <answer.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-cream-50">
                    {answer.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-cream-50/65">
                    {answer.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
