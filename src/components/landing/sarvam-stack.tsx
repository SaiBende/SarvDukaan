const products = [
  {
    name: "Saaras v4",
    role: "Speech to text",
    detail: "Transcribes code-mixed Hindi, Marathi and English voice notes.",
  },
  {
    name: "Sarvam 105B",
    role: "Conversation & extraction",
    detail:
      "Turns messages into structured items, resolves quantities and guides the order flow.",
  },
  {
    name: "Mayura",
    role: "Translation & transliteration",
    detail: "Shows the order in the shopkeeper's language and script.",
  },
  {
    name: "Bulbul v4 Flash",
    role: "Text to speech",
    detail: "Speaks summaries, totals and udhaar reminders in Indian languages.",
  },
  {
    name: "Sarvam Vision",
    role: "Document understanding",
    detail: "Reads handwritten shopping lists and photos.",
  },
];

export function SarvamStack() {
  return (
    <section className="mx-auto w-full max-w-5xl px-6 py-16">
      <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
        Built with Sarvam AI
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
        Every step of the order — from a spoken voice note to a confirmed total
        in the shopkeeper&apos;s language — runs on Sarvam&apos;s Indic speech and
        language models.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <div
            key={product.name}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
              {product.role}
            </p>
            <h3 className="mt-1.5 text-base font-semibold text-stone-900">
              {product.name}
            </h3>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              {product.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
