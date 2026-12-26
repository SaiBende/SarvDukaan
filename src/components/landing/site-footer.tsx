import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ArrowUpRightIcon, GitHubIcon } from "@/components/icons";
import { AUTHOR_URL, GITHUB_URL, SITE_URL } from "@/lib/site";

const exploreLinks = [
  { href: "#demo", label: "Demo video" },
  { href: "#problem", label: "The problem" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#in-action", label: "See it in action" },
  { href: "#why", label: "Why SarvDukaan" },
  { href: "#sarvam", label: "Built with Sarvam AI" },
];

const projectLinks = [
  { href: GITHUB_URL, label: "GitHub repository" },
  { href: `${GITHUB_URL}#readme`, label: "Project README" },
  { href: `${GITHUB_URL}/tree/main/evals`, label: "Evaluation set" },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-forest-900 text-cream-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-forest-500/20 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-6xl px-6 py-12 sm:py-14">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-sm">
            <Link
              href="/"
              aria-label="SarvDukaan home"
              className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-4 focus-visible:ring-offset-forest-900"
            >
              <Logo tone="dark" />
            </Link>
            <p className="mt-4 text-sm leading-6 text-cream-50/65">
              WhatsApp ordering for neighbourhood kirana shops. Bolo, aur order
              ho gaya.
            </p>
            <a
              href={SITE_URL}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-cream-50/15 bg-cream-50/5 px-3 py-1.5 text-xs text-cream-50/70 transition-colors hover:border-cream-50/30 hover:text-cream-50"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-saffron-400" />
              sarvdukaan.saibende.in
            </a>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-50/40">
                Explore
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-cream-50/75">
                {exploreLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="transition-colors hover:text-cream-50"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-50/40">
                Project
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-cream-50/75">
                {projectLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-cream-50"
                    >
                      {link.label}
                      <ArrowUpRightIcon className="h-3 w-3 shrink-0 opacity-60" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-50/40">
                Author
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-cream-50/75">
                <li>
                  <a
                    href={AUTHOR_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-cream-50"
                  >
                    <GitHubIcon className="h-4 w-4" />
                    SaiBende
                  </a>
                </li>
                <li className="text-cream-50/55">Built with Sarvam AI</li>
                <li className="text-cream-50/55">
                  Sarvam Year-End Hackathon 2026
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-cream-50/10 pt-6 text-xs text-cream-50/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SarvDukaan. Built for neighbourhood kirana shops.</p>
          <p className="font-mono text-[11px]">sarvdukaan.saibende.in</p>
        </div>
      </div>
    </footer>
  );
}
