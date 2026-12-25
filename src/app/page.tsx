import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { SarvamStack } from "@/components/landing/sarvam-stack";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-stone-200/80">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-sm font-semibold tracking-tight text-stone-900">
            SarvDukaan
          </span>
          <span className="rounded-full border border-amber-300/70 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
            In development
          </span>
        </div>
      </header>

      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <SarvamStack />
      </main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-6 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between">
          <span>WhatsApp ordering for neighbourhood kirana shops.</span>
          <span>Built with Sarvam AI.</span>
        </div>
      </footer>
    </div>
  );
}
