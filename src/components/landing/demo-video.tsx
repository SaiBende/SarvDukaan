import fs from "node:fs";
import path from "node:path";
import { PlayIcon } from "@/components/icons";

function getDemoVideoSrc(): string | null {
  const externalUrl = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL?.trim();
  if (externalUrl) return externalUrl;

  const localVideo = path.join(process.cwd(), "public", "demo.mp4");
  return fs.existsSync(localVideo) ? "/demo.mp4" : null;
}

export function DemoVideo() {
  const videoSrc = getDemoVideoSrc();

  return (
    <section
      id="demo"
      className="scroll-mt-24 border-y border-forest-900/10 bg-cream-50"
    >
      <div className="mx-auto w-full max-w-5xl px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">
            Watch it work
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-900 sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            One order, every channel — from first message to paid khata.
          </h2>
          <p className="mt-4 text-base leading-7 text-forest-900/70">
            A full walkthrough: text, voice note and photo-list orders → Sarvam 105B
            extraction → shopkeeper pricing, substitutions and read-aloud bill →
            udhaar approval, khata history, summary and voice reminders.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-3xl">
          <div className="overflow-hidden rounded-[2rem] border border-forest-900/10 bg-forest-900 p-2 shadow-[0_36px_80px_-42px_rgba(10,42,33,0.65)]">
            {videoSrc ? (
              <video
                className="aspect-video w-full rounded-[1.5rem] bg-black object-contain"
                controls
                playsInline
                preload="metadata"
              >
                <source src={videoSrc} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-[1.5rem] bg-gradient-to-br from-forest-800 to-forest-900 px-6 text-center text-cream-50">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-saffron-400 text-forest-900 shadow-lg">
                  <PlayIcon className="h-5 w-5 translate-x-px" />
                </span>
                <p className="font-display text-2xl font-semibold">
                  Demo video
                </p>
                <p className="max-w-md text-sm leading-6 text-cream-50/65">
                  The walkthrough recording is unavailable right now. Try the
                  live WhatsApp ordering flow at sarvdukaan.saibende.in.
                </p>
              </div>
            )}
          </div>
          <p className="mt-4 text-center text-xs leading-5 text-forest-900/55">
            Built with Sarvam Saaras v4, Sarvam 105B, Mayura, Bulbul v4 Flash and
            Sarvam Vision. Voiceover and in-chat audio are generated with Bulbul v4
            Flash. Live ordering runs on WhatsApp at sarvdukaan.saibende.in.
          </p>
        </div>
      </div>
    </section>
  );
}
