interface IllustrationProps {
  className?: string;
}

/** Feature art: a voice note on a phone, surrounded by kirana staples. */
export function VoiceNoteIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-labelledby="voice-art-title"
      className={className}
    >
      <title id="voice-art-title">
        A phone playing a voice note, surrounded by groceries
      </title>

      <circle cx="204" cy="142" r="112" fill="#FCE3B4" />
      <circle cx="326" cy="58" r="34" fill="#F4B24A" opacity="0.55" />
      <circle cx="62" cy="238" r="26" fill="#D8ECE1" opacity="0.9" />

      {/* Sound waves */}
      <path
        d="M132 104c-9-11-9-24 0-35M122 113c-14-16-14-38 0-54"
        fill="none"
        stroke="#C85B2C"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M274 150c10 8 11 23 2 33M284 140c16 13 18 37 3 53"
        fill="none"
        stroke="#CF7F0F"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Phone */}
      <g transform="rotate(-7 200 140)">
        <rect x="154" y="42" width="112" height="204" rx="26" fill="#123F33" opacity="0.12" />
        <rect x="148" y="36" width="112" height="204" rx="26" fill="#123F33" />
        <rect x="156" y="44" width="96" height="188" rx="18" fill="#FFF9EC" />
        <rect x="190" y="52" width="28" height="6" rx="3" fill="#123F33" opacity="0.25" />

        {/* Chat header */}
        <circle cx="171" cy="76" r="7" fill="#1F8A76" />
        <rect x="183" y="70" width="36" height="5" rx="2.5" fill="#D9C09A" />
        <rect x="183" y="79" width="24" height="4" rx="2" fill="#E8D7BA" />

        {/* Voice message */}
        <path d="M166 112l-1 16 11-10Z" fill="#1F8A76" />
        <rect x="166" y="98" width="72" height="58" rx="16" fill="#1F8A76" />
        <circle cx="183" cy="127" r="10" fill="#FFF9EC" />
        <path d="M180 122.5v9l8-4.5Z" fill="#1F8A76" />
        <path
          d="M199 121v12M205 116v22M211 119v16M217 114v26M223 122v10"
          fill="none"
          stroke="#FFF9EC"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Reply */}
        <rect x="174" y="166" width="62" height="28" rx="12" fill="#F3A83B" />
        <rect x="184" y="176" width="34" height="8" rx="4" fill="#FFF9EC" />
        <circle cx="224" cy="180" r="3" fill="#FFF9EC" />

        {/* Input bar */}
        <rect x="166" y="204" width="76" height="16" rx="8" fill="#F5ECD8" />
        <circle cx="231" cy="212" r="5" fill="#1F8A76" />
      </g>

      {/* Atta sack */}
      <path
        d="M66 72l-5-12h28l-5 12Z"
        fill="#EFD8AE"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M65 69h24" stroke="#C85B2C" strokeWidth="3.5" strokeLinecap="round" />
      <path
        d="M54 78c6-6 38-6 44 0v42c0 8-6 13-14 13H68c-8 0-14-5-14-13V78Z"
        fill="#F7E7C8"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M78 114c-8-5-10-14-7-21 8 3 11 12 7 21Z" fill="#2F8F6B" />
      <path d="M77 114v-16" stroke="#1E6B52" strokeWidth="2.5" strokeLinecap="round" />

      {/* Tomato */}
      <circle cx="80" cy="208" r="20" fill="#D9572F" stroke="#123F33" strokeWidth="4" />
      <path
        d="M80 191l3 8 8-2-6 6 5 6-8-3-4 8-2-8-8 2 6-6-6-6 9 2 3-7Z"
        fill="#2F8F6B"
        stroke="#123F33"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M70 201a11 11 0 0 1 8-5"
        fill="none"
        stroke="#F3A26E"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Oil bottle */}
      <rect x="308" y="148" width="24" height="13" rx="4" fill="#123F33" />
      <rect x="312" y="160" width="16" height="18" rx="4" fill="#E9B949" stroke="#123F33" strokeWidth="4" />
      <rect
        x="298"
        y="176"
        width="44"
        height="76"
        rx="12"
        fill="#E9B949"
        stroke="#123F33"
        strokeWidth="4"
      />
      <rect x="305" y="200" width="30" height="30" rx="6" fill="#FFF9EC" />
      <circle cx="320" cy="215" r="6" fill="#2F8F6B" />

      {/* Leaf sprig */}
      <path
        d="M330 108c2-22 18-36 36-34-4 18-18 30-36 34ZM324 116c-2-16-12-26-26-26 2 14 12 24 26 26Z"
        fill="#3F9475"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Sparkles */}
      <path
        d="M120 62l2.5 6.5L129 71l-6.5 2.5L120 80l-2.5-6.5L111 71l6.5-2.5L120 62Z"
        fill="#F3A83B"
      />
      <circle cx="360" cy="226" r="4" fill="#C85B2C" opacity="0.8" />
      <circle cx="36" cy="152" r="4" fill="#2F8F6B" opacity="0.8" />
    </svg>
  );
}
