interface IllustrationProps {
  className?: string;
}

/** Feature art: a phone scanning a handwritten shopping list. */
export function ListPhotoIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-labelledby="photo-art-title"
      className={className}
    >
      <title id="photo-art-title">
        A phone scanning a handwritten grocery list on a notepad
      </title>

      <circle cx="198" cy="142" r="112" fill="#D8ECE1" />
      <circle cx="326" cy="68" r="44" fill="#F8D58F" opacity="0.7" />
      <circle cx="62" cy="232" r="30" fill="#F9C97D" opacity="0.7" />

      {/* Notepad */}
      <g transform="rotate(-6 168 142)">
        <rect x="92" y="54" width="152" height="186" rx="14" fill="#123F33" opacity="0.12" />
        <rect
          x="84"
          y="46"
          width="152"
          height="186"
          rx="14"
          fill="#FFF9EC"
          stroke="#123F33"
          strokeWidth="4"
        />
        <rect x="104" y="38" width="10" height="20" rx="5" fill="#C85B2C" stroke="#123F33" strokeWidth="3" />
        <rect x="136" y="38" width="10" height="20" rx="5" fill="#C85B2C" stroke="#123F33" strokeWidth="3" />
        <rect x="168" y="38" width="10" height="20" rx="5" fill="#C85B2C" stroke="#123F33" strokeWidth="3" />
        <rect x="200" y="38" width="10" height="20" rx="5" fill="#C85B2C" stroke="#123F33" strokeWidth="3" />

        <rect x="106" y="82" width="72" height="12" rx="6" fill="#F3A83B" />
        <circle cx="112" cy="120" r="4.5" fill="#1F8A76" />
        <rect x="126" y="115" width="84" height="10" rx="5" fill="#D9C09A" />
        <circle cx="112" cy="146" r="4.5" fill="#1F8A76" />
        <rect x="126" y="141" width="64" height="10" rx="5" fill="#D9C09A" />
        <circle cx="112" cy="172" r="4.5" fill="#1F8A76" />
        <rect x="126" y="167" width="76" height="10" rx="5" fill="#D9C09A" />
        <circle cx="112" cy="198" r="4.5" fill="#C85B2C" />
        <rect x="126" y="193" width="48" height="10" rx="5" fill="#E8CDA6" />
      </g>

      {/* Scan corner brackets */}
      <g
        fill="none"
        stroke="#C85B2C"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M84 100V82h18" />
        <path d="M222 82h20v18" />
        <path d="M84 194v20h20" />
        <path d="M242 194v20h-20" />
      </g>

      {/* Phone taking the photo */}
      <g transform="rotate(8 308 150)">
        <rect x="274" y="80" width="96" height="170" rx="22" fill="#123F33" opacity="0.12" />
        <rect x="268" y="74" width="96" height="170" rx="22" fill="#123F33" />
        <rect x="276" y="82" width="80" height="154" rx="14" fill="#FFF9EC" />
        <rect x="290" y="92" width="52" height="96" rx="10" fill="#F5ECD8" />
        <rect x="300" y="106" width="32" height="7" rx="3.5" fill="#F3A83B" />
        <rect x="300" y="120" width="24" height="6" rx="3" fill="#D9C09A" />
        <rect x="300" y="133" width="28" height="6" rx="3" fill="#D9C09A" />
        <rect x="300" y="146" width="18" height="6" rx="3" fill="#D9C09A" />
        <rect x="300" y="162" width="28" height="14" rx="7" fill="#1F8A76" />
        <path
          d="M300 100v-4M332 100v-4M300 180v4M332 180v4"
          stroke="#C85B2C"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="316" cy="212" r="11" fill="#F3A83B" stroke="#FFF9EC" strokeWidth="3" />
        <circle cx="288" cy="212" r="4" fill="#D9C09A" />
      </g>

      {/* Oil bottle */}
      <rect x="60" y="176" width="22" height="12" rx="4" fill="#123F33" />
      <rect x="64" y="187" width="14" height="14" rx="4" fill="#E9B949" stroke="#123F33" strokeWidth="3.5" />
      <rect
        x="48"
        y="200"
        width="42"
        height="64"
        rx="11"
        fill="#E9B949"
        stroke="#123F33"
        strokeWidth="4"
      />
      <rect x="55" y="219" width="28" height="26" rx="5" fill="#FFF9EC" />
      <circle cx="69" cy="232" r="5.5" fill="#2F8F6B" />

      {/* Tomato */}
      <circle cx="346" cy="220" r="19" fill="#D9572F" stroke="#123F33" strokeWidth="4" />
      <path
        d="M346 204l3 7 8-2-6 6 5 6-8-3-3 8-2-8-8 2 6-6-6-6 9 2 2-6Z"
        fill="#2F8F6B"
        stroke="#123F33"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Leaf sprig and sparkles */}
      <path
        d="M78 84c-2-16-12-26-26-26 2 14 12 24 26 26ZM84 92c12-2 20-10 22-22-12 1-20 9-22 22Z"
        fill="#3F9475"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M270 40l2.5 6.5L279 49l-6.5 2.5L270 58l-2.5-6.5L261 49l6.5-2.5L270 40Z"
        fill="#F3A83B"
      />
      <path
        d="M354 132l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z"
        fill="#C85B2C"
        opacity="0.85"
      />
      <circle cx="34" cy="108" r="4" fill="#2F8F6B" opacity="0.8" />
    </svg>
  );
}
