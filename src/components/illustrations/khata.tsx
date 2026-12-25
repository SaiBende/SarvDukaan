interface IllustrationProps {
  className?: string;
}

/** Feature art: an open khata ledger with a voice reminder and coins. */
export function KhataIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-labelledby="khata-art-title"
      className={className}
    >
      <title id="khata-art-title">
        An open khata ledger with a pencil, coins and a voice reminder
      </title>

      <circle cx="198" cy="142" r="112" fill="#FBE3D3" />
      <circle cx="326" cy="64" r="36" fill="#F8D58F" opacity="0.8" />
      <circle cx="58" cy="222" r="30" fill="#D8ECE1" opacity="0.85" />

      {/* Voice reminder bubble */}
      <path
        d="M258 102l-4 24 24-20Z"
        fill="#1F8A76"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect
        x="226"
        y="38"
        width="116"
        height="68"
        rx="22"
        fill="#1F8A76"
        stroke="#123F33"
        strokeWidth="4"
      />
      <path
        d="M248 64v16M260 57v30M272 52v40M284 59v26M296 55v34M308 62v20M320 66v12"
        fill="none"
        stroke="#FFF9EC"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Ledger */}
      <ellipse cx="198" cy="242" rx="142" ry="12" fill="#123F33" opacity="0.12" />
      <path
        d="M48 146c42-12 90-8 152 12 62-20 110-24 152-12v96c-42-12-90-8-152 12-62-20-110-24-152-12v-96Z"
        fill="#1F8A76"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M60 153c38-9 78-6 134 12v76c-56-18-96-21-134-12v-76Z"
        fill="#FFF9EC"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M340 153c-38-9-78-6-134 12v76c56-18 96-21 134-12v-76Z"
        fill="#FFF9EC"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M198 165v78" stroke="#123F33" strokeWidth="4" strokeLinecap="round" />

      {/* Ruled entries */}
      <g fill="none" stroke="#D9C09A" strokeWidth="3.5" strokeLinecap="round">
        <path d="M78 178c26-5 52-4 92 6" />
        <path d="M78 197c26-5 52-4 92 6" />
        <path d="M78 216c26-5 44-4 68 3" />
        <path d="M228 184c34-9 62-11 94-8" />
        <path d="M228 203c34-9 52-10 76-9" />
        <path d="M228 222c24-6 42-8 58-8" />
      </g>
      <circle cx="316" cy="200" r="9" fill="#2F8F6B" />
      <path
        d="m311.5 200 3 3 5.5-6"
        fill="none"
        stroke="#FFF9EC"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bookmark */}
      <path
        d="M190 163h16v34l-8-7-8 7Z"
        fill="#C85B2C"
        stroke="#123F33"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Pencil */}
      <g transform="rotate(-20 238 190)">
        <rect x="190" y="174" width="14" height="18" rx="4" fill="#D9572F" stroke="#123F33" strokeWidth="4" />
        <rect
          x="202"
          y="174"
          width="86"
          height="18"
          rx="3"
          fill="#F3A83B"
          stroke="#123F33"
          strokeWidth="4"
        />
        <path
          d="M288 174l24 9-24 9Z"
          fill="#F7E7C8"
          stroke="#123F33"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M308 181.5l4 1.5-4 1.5Z" fill="#123F33" />
        <path d="M210 183h66" stroke="#FFE4AC" strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* Coins */}
      <ellipse cx="78" cy="246" rx="24" ry="8" fill="#F3C14B" stroke="#123F33" strokeWidth="4" />
      <ellipse cx="78" cy="237" rx="24" ry="8" fill="#F6D06A" stroke="#123F33" strokeWidth="4" />
      <ellipse cx="78" cy="228" rx="24" ry="8" fill="#F3C14B" stroke="#123F33" strokeWidth="4" />
      <ellipse cx="78" cy="228" rx="13" ry="4" fill="none" stroke="#D9A521" strokeWidth="2.5" />

      <circle cx="352" cy="240" r="15" fill="#F3C14B" stroke="#123F33" strokeWidth="4" />
      <circle cx="352" cy="240" r="7" fill="none" stroke="#D9A521" strokeWidth="2.5" />

      {/* Leaf sprig and sparkles */}
      <path
        d="M60 124c-2-18-13-30-30-30 3 16 14 27 30 30ZM68 134c14-2 24-12 26-26-14 2-24 12-26 26Z"
        fill="#3F9475"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M340 122l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5 2.5-6.5Z"
        fill="#F3A83B"
      />
      <circle cx="34" cy="168" r="4" fill="#C85B2C" opacity="0.8" />
    </svg>
  );
}
