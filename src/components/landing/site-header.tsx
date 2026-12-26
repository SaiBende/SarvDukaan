import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ArrowUpRightIcon, GitHubIcon } from "@/components/icons";
import { GITHUB_URL } from "@/lib/site";

const navItems = [
  { href: "#demo", label: "Demo" },
  { href: "#problem", label: "Problem" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#why", label: "Why SarvDukaan" },
  { href: "#sarvam", label: "Sarvam AI" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-forest-900/10 bg-cream-100/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
        <Link
          href="/"
          aria-label="SarvDukaan home"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-4 focus-visible:ring-offset-cream-100"
        >
          <Logo />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-sm font-medium text-forest-900/70 lg:flex"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md py-1 transition-colors hover:text-forest-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-forest-700 px-4 py-2 text-sm font-semibold text-cream-50 shadow-sm transition-colors hover:bg-forest-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-100"
        >
          <GitHubIcon className="h-4 w-4" />
          <span className="hidden sm:inline">View on GitHub</span>
          <span className="sm:hidden">GitHub</span>
          <ArrowUpRightIcon className="h-3.5 w-3.5 opacity-80" />
        </a>
      </div>
    </header>
  );
}
