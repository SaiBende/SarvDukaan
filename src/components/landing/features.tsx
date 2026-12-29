import { KhataIllustration } from "@/components/illustrations/khata";
import { ListPhotoIllustration } from "@/components/illustrations/list-photo";
import { VoiceNoteIllustration } from "@/components/illustrations/voice-note";
import {
  BookOpenIcon,
  MessageIcon,
  ReceiptIcon,
  SwapIcon,
} from "@/components/icons";

const illustratedFeatures = [
  {
    tag: "Voice-first",
    title: "Code-mixed is the default, not an edge case",
    description:
      "“Bhaiya, dedh kilo atta aur ek Parle-G” is a first-class order. Saaras v4 hears Hindi, Marathi, English and Hinglish — in Devanagari, Roman or mixed script.",
    illustration: VoiceNoteIllustration,
  },
  {
    tag: "Photos welcome",
    title: "Send a photo of your list",
    description:
      "A handwritten list from the kitchen or a quick snap of a note: Sarvam Vision reads it into items the customer confirms like any other order.",
    illustration: ListPhotoIllustration,
  },
  {
    tag: "Udhaar, remembered",
    title: "A khata with a memory",
    description:
      "Every credit and repayment is an entry with a running balance. Customers can check their balance or recent history any time, and the shopkeeper can see who owes what and send voice reminders with a single command.",
    illustration: KhataIllustration,
  },
];

const compactFeatures = [
  {
    title: "No surprise charges",
    description:
      "The shopkeeper's own item prices and delivery charge are shown in a full total and confirmed before packing — no hidden platform fees or minimum-order rules added by SarvDukaan.",
    icon: ReceiptIcon,
    tint: "bg-saffron-200 text-forest-800",
  },
  {
    title: "Substitutes, not silence",
    description:
      "Out of stock? The shopkeeper marks it unavailable and proposes a replacement. The customer sees a clear old → new list on the bill and confirms the total again.",
    icon: SwapIcon,
    tint: "bg-forest-100 text-forest-700",
  },
  {
    title: "Zero install, both sides",
    description:
      "Customers already live on WhatsApp and shopkeepers already take orders on chat. SarvDukaan adds structure, not another app.",
    icon: MessageIcon,
    tint: "bg-clay-100 text-clay-600",
  },
];

export function Features() {
  return (
    <section id="why" className="relative scroll-mt-24 bg-cream-100">
      <div className="mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">
            <BookOpenIcon className="h-4 w-4" />
            Why SarvDukaan
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-900 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            Built for the way kirana orders really happen.
          </h2>
          <p className="mt-4 text-base leading-7 text-forest-900/70">
            Loose quantities, mixed languages, missing items and udhaar are not
            afterthoughts — and neither is keeping everyday orders at the
            neighbourhood shop instead of a dark store.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {illustratedFeatures.map((feature) => {
            const Illustration = feature.illustration;
            return (
              <article
                key={feature.title}
                className="group flex flex-col overflow-hidden rounded-[2rem] border border-forest-900/10 bg-cream-50 p-3 shadow-[0_22px_50px_-36px_rgba(10,42,33,0.5)] transition duration-300 hover:-translate-y-1 hover:border-saffron-400/70 hover:shadow-[0_30px_60px_-34px_rgba(10,42,33,0.45)]"
              >
                <div className="overflow-hidden rounded-[1.5rem] bg-cream-100">
                  <Illustration className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]" />
                </div>
                <div className="flex flex-1 flex-col px-4 pb-4 pt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-clay-600">
                    {feature.tag}
                  </p>
                  <h3 className="mt-2 font-display text-[1.35rem] font-semibold leading-snug tracking-tight text-forest-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-forest-900/70">
                    {feature.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {compactFeatures.map((feature) => (
            <article
              key={feature.title}
              className="group flex flex-col rounded-[2rem] border border-forest-900/10 bg-white p-6 shadow-[0_20px_46px_-36px_rgba(10,42,33,0.45)] transition duration-300 hover:-translate-y-1 hover:border-saffron-400/70"
            >
              <span
                className={[
                  "flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm",
                  feature.tint,
                ].join(" ")}
              >
                <feature.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-forest-900">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-forest-900/70">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
