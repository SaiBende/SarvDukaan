const highlights = [
  "No app to install",
  "Hindi, Marathi & English",
  "Full total before confirming",
];

export function Hero() {
  return (
    <section className="mx-auto w-full max-w-5xl px-6 pt-16 pb-14 sm:pt-24 sm:pb-20">
      <div className="max-w-3xl">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-amber-700">
          WhatsApp ordering for kirana shops
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-stone-900 sm:text-6xl">
          Bolo, aur order ho gaya.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-stone-600">
          SarvDukaan helps neighbourhood shops take orders on WhatsApp — by voice
          note, text or a photo of a shopping list — and confirm the full total
          before anything is packed.
        </p>
        <ul className="mt-8 flex flex-wrap gap-2.5">
          {highlights.map((highlight) => (
            <li
              key={highlight}
              className="rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm text-stone-700 shadow-sm"
            >
              {highlight}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
