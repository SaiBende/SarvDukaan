import {
  LanguagesIcon,
  MicIcon,
  PhoneIcon,
  ScanTextIcon,
  SparklesIcon,
  VolumeIcon,
} from "@/components/icons";

const products = [
  {
    name: "Saaras v4",
    modelId: "saaras:v4",
    role: "Speech to text",
    description:
      "Transcribes Hindi, Marathi and English voice notes with auto language detection and a code-mix mode for Hinglish.",
    icon: MicIcon,
  },
  {
    name: "Sarvam 105B",
    modelId: "sarvam-105b-conversations",
    role: "Conversation & extraction",
    description:
      "Turns messages into a structured order, resolves Indian quantities like “dedh kilo” or “paav” and guides confirmation with tool calls.",
    icon: SparklesIcon,
  },
  {
    name: "Mayura",
    modelId: "mayura:v1",
    role: "Translation & transliteration",
    description:
      "Translates and transliterates outbound replies so each side reads the order in their own language and script. Item names and numbers stay untouched.",
    icon: LanguagesIcon,
  },
  {
    name: "Bulbul v4 Flash",
    modelId: "bulbul:v4-flash",
    role: "Text to speech",
    description:
      "Speaks order summaries, confirmations and read-aloud totals in the recipient's language. OGG/Opus output lands on WhatsApp as a native voice-note bubble.",
    icon: VolumeIcon,
  },
  {
    name: "Sarvam Vision",
    modelId: "Document AI",
    role: "Document understanding",
    description:
      "Reads handwritten shopping lists and photos of notes into structured items, ready for the customer to confirm.",
    icon: ScanTextIcon,
  },
  {
    name: "Samvaad",
    modelId: "optional fallback",
    role: "Voice-agent calls",
    description:
      "If the shopkeeper does not reply on WhatsApp, an AI voice agent can call in Hindi or Marathi, read the order and capture availability and total.",
    icon: PhoneIcon,
  },
];

export function SarvamStack() {
  return (
    <section
      id="sarvam"
      className="relative scroll-mt-24 overflow-hidden bg-forest-900 text-cream-50"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-dot-grid-light opacity-40" />
        <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-forest-500/25 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-saffron-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
        <div className="max-w-3xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-saffron-400">
            <SparklesIcon className="h-4 w-4" />
            Built with Sarvam AI
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-cream-50 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            Every step of the order, in the customer&apos;s own language.
          </h2>
          <p className="mt-4 text-base leading-7 text-cream-50/70">
            From a spoken Hinglish voice note to a confirmed total in the
            shopkeeper&apos;s language, the core flow runs on Sarvam&apos;s
            Indic speech and language models.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <article
              key={product.name}
              className="group flex flex-col rounded-[1.75rem] border border-cream-50/10 bg-cream-50/[0.045] p-6 backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-saffron-400/45 hover:bg-cream-50/[0.075]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-400/15 text-saffron-300 ring-1 ring-inset ring-saffron-400/25">
                  <product.icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-[10.5px] text-cream-50/50">
                  {product.modelId}
                </span>
              </div>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-400/90">
                {product.role}
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-cream-50">
                {product.name}
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-cream-50/70">
                {product.description}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-cream-50/10 bg-forest-800/70 px-5 py-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-50/45">
              Order pipeline
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-[11px] text-cream-50/75">
              <span className="text-saffron-300">
                voice / text / photo
              </span>
              <span className="text-cream-50/30">→</span>
              Saaras v4 · Sarvam Vision
              <span className="text-cream-50/30">→</span>
              Sarvam 105B
              <span className="text-cream-50/30">→</span>
              Mayura
              <span className="text-cream-50/30">→</span>
              Bulbul v4 Flash
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
