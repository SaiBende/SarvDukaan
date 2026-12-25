const steps = [
  {
    title: "Send the order",
    description:
      "The customer sends a voice note, text or a photo of their list on WhatsApp.",
  },
  {
    title: "Confirm the items",
    description:
      "SarvDukaan turns it into an item list and asks about anything unclear.",
  },
  {
    title: "Shopkeeper prices it",
    description:
      "The shop marks what is available and enters the total, including any delivery charge.",
  },
  {
    title: "Confirm and deliver",
    description:
      "The customer confirms the full total. The order is delivered and payment — cash, UPI or udhaar — is recorded.",
  },
];

export function HowItWorks() {
  return (
    <section className="border-y border-stone-200/80 bg-white/60">
      <div className="mx-auto w-full max-w-5xl px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
          How it works
        </h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <span className="text-sm font-semibold text-amber-700">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 text-base font-semibold text-stone-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-stone-600">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
