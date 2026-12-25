interface LogoMarkProps {
  className?: string;
}

/** The SarvDukaan mark: a shop awning over a chat bubble. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="48" height="48" rx="13" fill="#124435" />
      <rect
        x="0.75"
        y="0.75"
        width="46.5"
        height="46.5"
        rx="12.25"
        fill="none"
        stroke="#FFF8EA"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />
      {/* Scalloped awning */}
      <path d="M9 10h7.5v9a3.75 3.75 0 0 1-7.5 0v-9Z" fill="#FFF8EA" />
      <path d="M16.5 10H24v9a3.75 3.75 0 0 1-7.5 0v-9Z" fill="#F3A83B" />
      <path d="M24 10h7.5v9a3.75 3.75 0 0 1-7.5 0v-9Z" fill="#FFF8EA" />
      <path d="M31.5 10H39v9a3.75 3.75 0 0 1-7.5 0v-9Z" fill="#F3A83B" />
      {/* Chat bubble */}
      <rect x="12.5" y="25.5" width="23" height="13.5" rx="5.5" fill="#FFF8EA" />
      <path d="M16.8 38.2 14.2 43.4 22.2 38.8Z" fill="#FFF8EA" />
      <circle cx="19.4" cy="32.2" r="1.7" fill="#124435" />
      <circle cx="24" cy="32.2" r="1.7" fill="#124435" />
      <circle cx="28.6" cy="32.2" r="1.7" fill="#124435" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  tone?: "light" | "dark";
  markClassName?: string;
}

/** Mark plus wordmark, used in the header, footer and share card. */
export function Logo({
  className,
  tone = "light",
  markClassName = "h-9 w-9",
}: LogoProps) {
  return (
    <span className={["inline-flex items-center gap-2.5", className ?? ""].join(" ")}>
      <LogoMark className={markClassName} />
      <span
        className={[
          "font-display text-[1.45rem] font-semibold leading-none tracking-tight",
          tone === "dark" ? "text-cream-50" : "text-forest-900",
        ].join(" ")}
      >
        SarvDukaan
      </span>
    </span>
  );
}
