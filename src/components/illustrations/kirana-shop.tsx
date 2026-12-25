interface IllustrationProps {
  className?: string;
}

/**
 * Hero illustration: a neighbourhood kirana shop with a striped awning,
 * stocked shelves, a shopkeeper taking an order and a customer sending a
 * voice note. Hand-drawn in SVG so it stays crisp at any size.
 */
export function KiranaShopIllustration({ className }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 640 720"
      role="img"
      aria-labelledby="kirana-title kirana-desc"
      className={className}
    >
      <title id="kirana-title">A neighbourhood kirana shop</title>
      <desc id="kirana-desc">
        Illustration of a kirana shop with a striped saffron and cream awning,
        shelves of groceries and a shopkeeper holding a phone while a customer
        sends a voice note nearby.
      </desc>

      <defs>
        <linearGradient id="ks-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF7E6" />
          <stop offset="1" stopColor="#FBE8C9" />
        </linearGradient>
        <clipPath id="ks-interior">
          <rect x="174" y="226" width="324" height="270" rx="18" />
        </clipPath>
      </defs>

      {/* Backdrop */}
      <rect width="640" height="720" fill="url(#ks-sky)" />
      <circle cx="540" cy="104" r="118" fill="#F8D58F" opacity="0.6" />
      <circle cx="540" cy="104" r="86" fill="#F3B84B" opacity="0.42" />
      <circle cx="44" cy="612" r="122" fill="#DCEBDD" opacity="0.85" />

      {/* Dotted texture */}
      <g fill="#E2B46A" opacity="0.75">
        <circle cx="42" cy="58" r="3" />
        <circle cx="64" cy="58" r="3" />
        <circle cx="86" cy="58" r="3" />
        <circle cx="42" cy="80" r="3" />
        <circle cx="64" cy="80" r="3" />
        <circle cx="86" cy="80" r="3" />
        <circle cx="42" cy="102" r="3" />
        <circle cx="64" cy="102" r="3" />
      </g>
      <g fill="#E2B46A" opacity="0.55">
        <circle cx="574" cy="476" r="3" />
        <circle cx="596" cy="476" r="3" />
        <circle cx="618" cy="476" r="3" />
        <circle cx="574" cy="498" r="3" />
        <circle cx="596" cy="498" r="3" />
        <circle cx="618" cy="498" r="3" />
      </g>

      {/* Ground */}
      <ellipse cx="320" cy="634" rx="294" ry="40" fill="#E9D3AC" />
      <ellipse cx="320" cy="642" rx="232" ry="26" fill="#DFC497" opacity="0.8" />

      {/* Shop building */}
      <rect
        x="150"
        y="150"
        width="372"
        height="436"
        rx="30"
        fill="#FFF9EC"
        stroke="#123F33"
        strokeWidth="6"
      />

      {/* Shop interior */}
      <rect x="174" y="226" width="324" height="270" rx="18" fill="#164B3B" />
      <g clipPath="url(#ks-interior)">
        <rect x="174" y="226" width="324" height="26" fill="#0E3A2D" opacity="0.55" />
        <rect x="196" y="252" width="92" height="244" fill="#1B5847" opacity="0.45" />
        <rect x="388" y="252" width="110" height="244" fill="#1B5847" opacity="0.35" />

        {/* Shelf 1 */}
        <rect x="174" y="304" width="324" height="10" fill="#D99A5B" />
        <rect x="174" y="314" width="324" height="6" fill="#0E3A2D" opacity="0.45" />

        {/* Jar */}
        <rect
          x="192"
          y="254"
          width="40"
          height="50"
          rx="10"
          fill="#FFF1D2"
          stroke="#F6D79E"
          strokeWidth="2.5"
        />
        <rect x="197" y="246" width="30" height="11" rx="4" fill="#F3A83B" />
        <circle cx="204" cy="288" r="5" fill="#C97B3D" />
        <circle cx="218" cy="284" r="5" fill="#C97B3D" />
        <circle cx="211" cy="272" r="5" fill="#C97B3D" />

        {/* Biscuit packet */}
        <rect x="244" y="250" width="40" height="54" rx="7" fill="#F3A83B" />
        <rect x="244" y="268" width="40" height="14" fill="#FFF9EC" />
        <circle cx="264" cy="275" r="4" fill="#C85B2C" />

        {/* Oil bottle */}
        <rect x="305" y="234" width="12" height="16" rx="4" fill="#E9B949" />
        <rect x="303" y="228" width="16" height="9" rx="3" fill="#123F33" />
        <rect x="296" y="246" width="30" height="58" rx="10" fill="#E9B949" />
        <rect x="301" y="266" width="20" height="24" rx="4" fill="#FFF9EC" />
        <circle cx="311" cy="278" r="5" fill="#2F8F6B" />

        {/* Tins */}
        <rect x="338" y="274" width="46" height="30" rx="6" fill="#2F8F6B" />
        <rect x="338" y="284" width="46" height="8" fill="#FFF9EC" opacity="0.85" />
        <rect x="342" y="250" width="38" height="24" rx="6" fill="#C85B2C" />
        <rect x="342" y="258" width="38" height="7" fill="#FFE4AC" />

        {/* Cream packet */}
        <rect
          x="398"
          y="252"
          width="38"
          height="52"
          rx="7"
          fill="#FFF1D2"
          stroke="#E3C08B"
          strokeWidth="2.5"
        />
        <rect x="398" y="268" width="38" height="14" fill="#C85B2C" />

        {/* Green-lidded jar */}
        <rect
          x="448"
          y="258"
          width="34"
          height="46"
          rx="9"
          fill="#FFF1D2"
          stroke="#F6D79E"
          strokeWidth="2.5"
        />
        <rect x="453" y="250" width="24" height="10" rx="4" fill="#2F8F6B" />
        <circle cx="459" cy="286" r="4.5" fill="#C97B3D" />
        <circle cx="470" cy="281" r="4.5" fill="#C97B3D" />
        <circle cx="464" cy="270" r="4.5" fill="#C97B3D" />

        {/* Shelf 2 */}
        <rect x="174" y="380" width="324" height="10" fill="#D99A5B" />
        <rect x="174" y="390" width="324" height="6" fill="#0E3A2D" opacity="0.45" />

        {/* Atta sack */}
        <path
          d="M208 329l-6-14h30l-6 14Z"
          fill="#EFD8AE"
          stroke="#D3B27E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M207 324h30" stroke="#C85B2C" strokeWidth="4" strokeLinecap="round" />
        <rect
          x="190"
          y="328"
          width="64"
          height="52"
          rx="16"
          fill="#F7E7C8"
          stroke="#D3B27E"
          strokeWidth="3"
        />
        <path
          d="M222 366c-9-5-11-15-8-23 9 3 13 13 8 23Z"
          fill="#2F8F6B"
        />
        <path d="M221 366v-18" stroke="#1E6B52" strokeWidth="2.5" strokeLinecap="round" />

        {/* Boxes */}
        <rect x="268" y="344" width="46" height="36" rx="6" fill="#2F8F6B" />
        <rect x="276" y="354" width="30" height="14" rx="4" fill="#FFF9EC" />
        <rect x="274" y="320" width="34" height="24" rx="5" fill="#F3A83B" />
        <rect x="274" y="329" width="34" height="6" fill="#FFF9EC" />

        {/* Biscuit jar */}
        <rect
          x="328"
          y="332"
          width="34"
          height="48"
          rx="10"
          fill="#FFF1D2"
          stroke="#F6D79E"
          strokeWidth="2.5"
        />
        <rect x="333" y="324" width="24" height="10" rx="4" fill="#C85B2C" />
        <circle cx="339" cy="364" r="5" fill="#C97B3D" />
        <circle cx="352" cy="358" r="5" fill="#C97B3D" />
        <circle cx="345" cy="346" r="5" fill="#C97B3D" />

        {/* Packets */}
        <rect x="378" y="334" width="36" height="46" rx="7" fill="#F3A83B" />
        <rect x="378" y="348" width="36" height="12" fill="#FFF9EC" />
        <rect x="422" y="340" width="34" height="40" rx="7" fill="#C85B2C" />
        <rect x="422" y="352" width="34" height="10" fill="#FFF9EC" opacity="0.9" />
        <rect
          x="462"
          y="340"
          width="30"
          height="40"
          rx="8"
          fill="#FFF1D2"
          stroke="#F6D79E"
          strokeWidth="2.5"
        />
        <rect x="466" y="333" width="22" height="9" rx="4" fill="#2F8F6B" />

        {/* Shelf 3 */}
        <rect x="174" y="452" width="324" height="10" fill="#D99A5B" />
        <rect x="174" y="462" width="324" height="6" fill="#0E3A2D" opacity="0.45" />
        <rect
          x="200"
          y="412"
          width="44"
          height="40"
          rx="6"
          fill="#F6D7A4"
          stroke="#D9B680"
          strokeWidth="3"
        />
        <rect x="200" y="424" width="44" height="9" fill="#C85B2C" opacity="0.85" />
        <rect x="258" y="404" width="24" height="48" rx="8" fill="#E9B949" />
        <rect x="262" y="397" width="16" height="9" rx="3" fill="#123F33" />
        <rect x="296" y="414" width="32" height="38" rx="6" fill="#C85B2C" />
        <rect x="296" y="426" width="32" height="9" fill="#FFE4AC" />
        <rect
          x="342"
          y="416"
          width="32"
          height="36"
          rx="8"
          fill="#FFF1D2"
          stroke="#F6D79E"
          strokeWidth="2.5"
        />
        <rect x="388" y="412" width="36" height="40" rx="6" fill="#2F8F6B" />
        <rect x="388" y="424" width="36" height="9" fill="#FFF9EC" opacity="0.9" />
        <rect x="438" y="422" width="40" height="30" rx="5" fill="#F3A83B" />
        <rect x="438" y="432" width="40" height="7" fill="#FFF9EC" opacity="0.9" />
      </g>

      {/* Awning */}
      <rect x="140" y="206" width="392" height="24" fill="#123F33" opacity="0.12" />
      <rect x="110" y="110" width="444" height="14" rx="7" fill="#123F33" />
      <g stroke="#123F33" strokeWidth="4" strokeLinejoin="round">
        <path d="M116 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#F3A83B" />
        <path d="M188 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#FFF9EC" />
        <path d="M260 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#F3A83B" />
        <path d="M332 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#FFF9EC" />
        <path d="M404 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#F3A83B" />
        <path d="M476 118h72v68a36 36 0 0 1-72 0v-68Z" fill="#FFF9EC" />
      </g>

      {/* Shopkeeper behind the counter */}
      <path
        d="M388 480c0-42 16-68 42-68s42 26 42 68Z"
        fill="#FFF6E4"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M418 432l6-20M442 432l-6-20"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M410 432h40l7 48h-54l7-48Z"
        fill="#2F8F6B"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect x="420" y="446" width="22" height="14" rx="4" fill="#FFF9EC" opacity="0.28" />
      <rect x="421" y="394" width="18" height="20" rx="8" fill="#B97A50" />
      <circle cx="430" cy="368" r="30" fill="#B97A50" stroke="#123F33" strokeWidth="4" />
      <path
        d="M401 364c0-19 13-32 29-32s29 13 29 32c-7-7-17-12-29-12s-22 5-29 12Z"
        fill="#2B1B12"
      />
      <circle cx="419" cy="372" r="3" fill="#2B1B12" />
      <circle cx="441" cy="372" r="3" fill="#2B1B12" />
      <path
        d="M414 363q5-3 10-1M436 362q5-2 10 1"
        stroke="#2B1B12"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M420 382c3-4 7-4 10 0 3-4 7-4 10 0"
        stroke="#2B1B12"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M424 389q6 4 12 0"
        stroke="#2B1B12"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Shopkeeper's arm and phone */}
      <rect
        x="456"
        y="434"
        width="58"
        height="24"
        rx="12"
        fill="#FFF6E4"
        stroke="#123F33"
        strokeWidth="4"
        transform="rotate(-26 485 446)"
      />
      <g transform="rotate(6 512 390)">
        <rect
          x="496"
          y="362"
          width="34"
          height="56"
          rx="8"
          fill="#0A2A21"
          stroke="#F3A83B"
          strokeWidth="2.5"
        />
        <rect x="501" y="368" width="24" height="44" rx="4" fill="#FFF9EC" />
        <rect x="504" y="380" width="18" height="14" rx="6" fill="#1F8A76" />
        <path
          d="M510 386h1.5M514 384v4"
          stroke="#FFF9EC"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <circle cx="512" cy="424" r="11" fill="#B97A50" stroke="#123F33" strokeWidth="4" />

      {/* Counter */}
      <rect
        x="140"
        y="468"
        width="394"
        height="26"
        rx="13"
        fill="#E5AC64"
        stroke="#123F33"
        strokeWidth="5"
      />
      <path
        d="M162 494h350v92c0 12-9 20-21 20H183c-12 0-21-8-21-20v-92Z"
        fill="#123F33"
        stroke="#123F33"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <rect
        x="178"
        y="510"
        width="318"
        height="74"
        rx="14"
        fill="none"
        stroke="#F3A83B"
        strokeOpacity="0.5"
        strokeWidth="3"
      />
      <path
        d="M337 530l12 16-12 16-12-16Z"
        fill="none"
        stroke="#F3A83B"
        strokeOpacity="0.85"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M196 546h112M366 546h112"
        stroke="#FFF9EC"
        strokeOpacity="0.28"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Weighing scale on the counter */}
      <rect x="194" y="458" width="56" height="12" rx="5" fill="#123F33" />
      <rect x="216" y="444" width="12" height="18" rx="4" fill="#123F33" />
      <circle cx="222" cy="428" r="18" fill="#FFF9EC" stroke="#123F33" strokeWidth="4" />
      <path d="M222 428l8-9" stroke="#C85B2C" strokeWidth="3" strokeLinecap="round" />
      <circle cx="222" cy="428" r="2.8" fill="#123F33" />

      {/* Bag of groceries on the counter */}
      <path
        d="M476 430c-14-16-10-30 2-28 2 12 4 20 6 28Z"
        fill="#2F8F6B"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M488 430c2-20 14-28 22-22-4 10-10 18-16 22Z"
        fill="#3F9475"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="481" cy="428" r="10" fill="#D9572F" stroke="#123F33" strokeWidth="3.5" />
      <path
        d="M481 420l3 4 4-3M481 420l-4 3-3-4"
        stroke="#2F8F6B"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M466 430h44l7 40h-58l7-40Z"
        fill="#E8C48E"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect x="478" y="446" width="24" height="14" rx="3" fill="#FFF9EC" opacity="0.85" />

      {/* Customer */}
      <ellipse cx="116" cy="632" rx="78" ry="14" fill="#C9AD7F" opacity="0.55" />
      <path
        d="M70 492v116"
        stroke="#123F33"
        strokeWidth="19"
        strokeLinecap="round"
      />
      <path
        d="M70 492v110"
        stroke="#B97A50"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <circle cx="70" cy="558" r="8.5" fill="#B97A50" stroke="#123F33" strokeWidth="3.5" />

      <path
        d="M90 482c8-14 42-14 50 0l32 126c-26 18-90 18-116 0l34-126Z"
        fill="#1F8A76"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M60 600c28 18 84 18 112 0"
        fill="none"
        stroke="#F3A83B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="#FFE4AC" opacity="0.85">
        <circle cx="90" cy="584" r="3" />
        <circle cx="112" cy="594" r="3" />
        <circle cx="134" cy="586" r="3" />
        <circle cx="102" cy="570" r="2.5" />
        <circle cx="126" cy="568" r="2.5" />
      </g>

      {/* Saree pallu */}
      <path
        d="M128 474l20 10-50 90-22-14 52-86Z"
        fill="#F3A83B"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M139 485 87 570"
        stroke="#FFE4AC"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Hair bun, neck and head */}
      <circle cx="88" cy="414" r="14" fill="#2B1B12" />
      <rect x="109" y="446" width="15" height="18" rx="7" fill="#B97A50" />
      <circle cx="117" cy="426" r="28" fill="#B97A50" stroke="#123F33" strokeWidth="4" />
      <path
        d="M89 426c0-21 12-35 28-35s28 14 28 35c-7-8-16-14-28-14s-21 6-28 14Z"
        fill="#2B1B12"
      />
      <circle cx="107" cy="430" r="2.8" fill="#2B1B12" />
      <circle cx="127" cy="430" r="2.8" fill="#2B1B12" />
      <path
        d="M102 421q5-3 10-1M122 420q5-2 10 1"
        stroke="#2B1B12"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="117" cy="415" r="2.6" fill="#C85B2C" />
      <path
        d="M107 442q10 8 20 0"
        stroke="#2B1B12"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="92" cy="438" r="4.5" fill="#F3C14B" stroke="#123F33" strokeWidth="2" />

      {/* Customer's arm, phone and voice waves */}
      <path
        d="M140 492c18 10 22-6 13-30"
        fill="none"
        stroke="#123F33"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <path
        d="M140 492c18 10 22-6 13-30"
        fill="none"
        stroke="#B97A50"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <g transform="rotate(10 153 428)">
        <rect
          x="140"
          y="404"
          width="27"
          height="48"
          rx="6"
          fill="#0A2A21"
          stroke="#F3A83B"
          strokeWidth="2.5"
        />
        <rect x="144" y="410" width="19" height="36" rx="4" fill="#FFF9EC" />
        <rect x="146" y="418" width="15" height="13" rx="5" fill="#1F8A76" />
        <path
          d="M150 424h1.5M153 422v4.5M156 423v2.5"
          stroke="#FFF9EC"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
      <circle cx="152" cy="460" r="8.5" fill="#B97A50" stroke="#123F33" strokeWidth="3.5" />
      <path
        d="M178 392c10 10 12 28 4 42"
        fill="none"
        stroke="#C85B2C"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M188 382c16 14 19 40 5 60"
        fill="none"
        stroke="#F3A83B"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Voice note bubble */}
      <path
        d="M140 346l24 30-46-28Z"
        fill="#FFF9EC"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect
        x="30"
        y="286"
        width="156"
        height="64"
        rx="24"
        fill="#FFF9EC"
        stroke="#123F33"
        strokeWidth="4"
      />
      <circle cx="62" cy="318" r="18" fill="#1F8A76" stroke="#123F33" strokeWidth="3" />
      <rect x="59" y="307" width="6" height="11" rx="3" fill="#FFF9EC" />
      <path
        d="M56 317a6 6 0 0 0 12 0M62 323v4"
        fill="none"
        stroke="#FFF9EC"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M94 310v16M104 304v28M114 298v40M124 307v22M134 302v32M144 311v14"
        fill="none"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M124 307v22M144 311v14"
        fill="none"
        stroke="#E08A16"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Checklist card */}
      <g transform="rotate(-4 536 290)">
        <rect x="467" y="243" width="148" height="108" rx="22" fill="#123F33" opacity="0.12" />
        <rect
          x="462"
          y="236"
          width="148"
          height="108"
          rx="22"
          fill="#FFF9EC"
          stroke="#123F33"
          strokeWidth="4"
        />
        <g stroke="#123F33" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="484" cy="264" r="8" fill="#D8ECE1" />
          <path d="m480.5 264 2.5 2.5 4.5-5" fill="none" />
          <circle cx="484" cy="290" r="8" fill="#D8ECE1" />
          <path d="m480.5 290 2.5 2.5 4.5-5" fill="none" />
          <circle cx="484" cy="316" r="8" fill="#FDE3B8" />
          <path d="m480.5 316 2.5 2.5 4.5-5" fill="none" />
        </g>
        <rect x="500" y="259" width="68" height="10" rx="5" fill="#E5C799" />
        <rect x="500" y="285" width="52" height="10" rx="5" fill="#E5C799" />
        <rect x="500" y="311" width="60" height="10" rx="5" fill="#F3A83B" />
      </g>

      {/* Jute bag with greens in the foreground */}
      <ellipse cx="566" cy="648" rx="58" ry="10" fill="#C9AD7F" opacity="0.5" />
      <path
        d="M548 600c-16-18-12-36 2-34 3 14 5 24 8 34Z"
        fill="#2F8F6B"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M566 600c4-24 18-34 26-26-5 12-12 22-18 26Z"
        fill="#3F9475"
        stroke="#123F33"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M536 600h70l-9 44h-52l-9-44Z"
        fill="#D9A767"
        stroke="#123F33"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M546 610h50M544 620h54M542 630h58"
        stroke="#B57F43"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Sparkles */}
      <path
        d="M64 192l4.5 11.5L80 208l-11.5 4.5L64 224l-4.5-11.5L48 208l11.5-4.5L64 192Z"
        fill="#F3A83B"
      />
      <path
        d="M590 344l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z"
        fill="#C85B2C"
        opacity="0.9"
      />
      <path
        d="M44 344l2.5 6.5L53 353l-6.5 2.5L44 362l-2.5-6.5L35 353l6.5-2.5L44 344Z"
        fill="#2F8F6B"
        opacity="0.85"
      />
    </svg>
  );
}
