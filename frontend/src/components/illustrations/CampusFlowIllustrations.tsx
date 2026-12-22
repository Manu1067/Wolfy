/**
 * Cohesive 2D animated vector illustration collection for the
 * 5-step WOLFY End-to-End Campus Flow section.
 *
 * Palette:
 *  - Orange:    #FC8019 / #FF9E44 / #E06B0A
 *  - Navy:      #17233D / #2B3D63
 *  - Off-white: #FFF9F3 / #FFF1E6
 *  - Green:     #0F8A5F / #D1FAE5
 *
 * All animations are pure GPU-friendly CSS transforms/opacity defined in index.css
 * and automatically respect prefers-reduced-motion.
 */

export function CampusOrderingIllustration() {
  return (
    <svg
      viewBox="0 0 280 170"
      className="h-full w-full"
      role="img"
      aria-label="College students using smartphones to order food"
    >
      {/* Soft sky & background shapes */}
      <rect width="280" height="170" fill="#FFF6EC" />
      <circle cx="52" cy="40" r="24" fill="#FFE6CC" />
      <circle cx="232" cy="48" r="28" fill="#E6F5EE" />
      <path d="M24 146 Q140 132 256 146 L256 170 L24 170 Z" fill="#FDEBD7" />
      <line x1="20" y1="144" x2="260" y2="144" stroke="#E8D6C3" strokeWidth="2" strokeLinecap="round" />

      {/* Subtle campus arch silhouette */}
      <path d="M188 144 V104 Q212 90 236 104 V144" fill="#FFFFFF" stroke="#E5D5C5" strokeWidth="1.75" />
      <rect x="203" y="114" width="18" height="30" rx="9" fill="#FFF1E6" />
      <line x1="194" y1="106" x2="230" y2="106" stroke="#E5D5C5" strokeWidth="1.5" />

      {/* Student 1 (left, orange hoodie) */}
      <g className="wf-bob">
        {/* Legs */}
        <rect x="74" y="114" width="9" height="29" rx="4.5" fill="#17233D" />
        <rect x="86" y="114" width="9" height="29" rx="4.5" fill="#17233D" />
        <ellipse cx="78" cy="144" rx="7" ry="3.2" fill="#2B3D63" />
        <ellipse cx="91" cy="144" rx="7" ry="3.2" fill="#2B3D63" />
        {/* Backpack */}
        <rect x="59" y="79" width="16" height="28" rx="6" fill="#17233D" />
        {/* Torso */}
        <rect x="69" y="76" width="32" height="40" rx="12" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
        <path d="M77 88 H93" stroke="#FFD6B0" strokeWidth="2" strokeLinecap="round" />
        {/* Arm holding phone */}
        <path d="M96 86 Q108 92 114 82" fill="none" stroke="#E06B0A" strokeWidth="7" strokeLinecap="round" />
        <path d="M96 86 Q108 92 114 82" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" opacity="0.25" />
        {/* Head */}
        <circle cx="85" cy="59" r="14" fill="#F3BE96" stroke="#17233D" strokeWidth="1.8" />
        <path d="M71 58 Q73 43 86 44 Q98 44 99 57 Q92 50 78 53 Z" fill="#17233D" />
        <circle cx="89" cy="59" r="1.4" fill="#17233D" />
        <path d="M87 65 Q90 67 93 64" fill="none" stroke="#17233D" strokeWidth="1.4" strokeLinecap="round" />
        {/* Phone tilting gently */}
        <g className="wf-tilt" style={{ transformOrigin: '115px 81px' }}>
          <rect x="108" y="69" width="15" height="24" rx="3.5" fill="#17233D" />
          <rect x="110" y="72" width="11" height="17" rx="1.8" fill="#FFFFFF" />
          <rect x="112" y="75" width="7" height="5" rx="1" fill="#FC8019" />
          <rect x="112" y="82" width="7" height="2" rx="1" fill="#CBD5E1" />
          <rect x="112" y="85.5" width="5" height="2" rx="1" fill="#0F8A5F" />
        </g>
      </g>

      {/* Student 2 (right, navy cardigan) */}
      <g className="wf-bob-delay">
        {/* Legs */}
        <rect x="155" y="116" width="8.5" height="27" rx="4.2" fill="#2B3D63" />
        <rect x="166.5" y="116" width="8.5" height="27" rx="4.2" fill="#2B3D63" />
        <ellipse cx="159" cy="144" rx="6.5" ry="3" fill="#17233D" />
        <ellipse cx="171" cy="144" rx="6.5" ry="3" fill="#17233D" />
        {/* Torso */}
        <rect x="150" y="79" width="30" height="39" rx="11" fill="#17233D" />
        <path d="M161 79 H169 L167 99 H163 Z" fill="#FFFFFF" />
        {/* Arm holding phone */}
        <path d="M154 90 Q144 96 138 87" fill="none" stroke="#17233D" strokeWidth="6.5" strokeLinecap="round" />
        {/* Head */}
        <circle cx="165" cy="63" r="13" fill="#E3A77F" stroke="#17233D" strokeWidth="1.8" />
        <path d="M151 64 Q152 48 166 49 Q179 50 179 68 Q174 58 160 56 Q155 59 151 64 Z" fill="#17233D" />
        <circle cx="160" cy="63" r="1.4" fill="#17233D" />
        <path d="M158 69 Q161 71 164 68" fill="none" stroke="#17233D" strokeWidth="1.4" strokeLinecap="round" />
        {/* Small phone */}
        <g className="wf-tilt-reverse" style={{ transformOrigin: '136px 85px' }}>
          <rect x="130" y="75" width="13" height="21" rx="3" fill="#17233D" />
          <rect x="132" y="78" width="9" height="14" rx="1.5" fill="#FFF1E6" />
          <circle cx="136.5" cy="84" r="2.5" fill="#FC8019" />
        </g>
      </g>

      {/* Floating order confirmation toast card */}
      <g className="wf-pop-pulse" style={{ transformOrigin: '140px 36px' }}>
        <rect x="108" y="21" width="64" height="30" rx="10" fill="#FFFFFF" stroke="#E5D5C5" strokeWidth="1.5" />
        <circle cx="122" cy="36" r="7.5" fill="#0F8A5F" />
        <path d="M118.5 36 L121 38.5 L125.8 33.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="134" y="30" width="28" height="4" rx="2" fill="#17233D" />
        <rect x="134" y="37" width="19" height="3.5" rx="1.75" fill="#FC8019" />
      </g>

      {/* Tiny accent sparkles */}
      <circle cx="44" cy="72" r="3" fill="#FC8019" opacity="0.5" />
      <circle cx="242" cy="86" r="2.5" fill="#0F8A5F" opacity="0.6" />
    </svg>
  )
}

export function ScheduledSlotIllustration() {
  return (
    <svg
      viewBox="0 0 280 170"
      className="h-full w-full"
      role="img"
      aria-label="Smartphone showing calendar, rotating clock, and selectable delivery slots"
    >
      <rect width="280" height="170" fill="#FFF6EC" />
      <circle cx="140" cy="88" r="64" fill="#FFEAD5" opacity="0.65" />
      <line x1="28" y1="146" x2="252" y2="146" stroke="#E8D6C3" strokeWidth="2" strokeLinecap="round" />

      {/* Center smartphone frame */}
      <rect x="96" y="18" width="88" height="132" rx="15" fill="#17233D" />
      <rect x="102" y="25" width="76" height="118" rx="10" fill="#FFFFFF" />
      <rect x="128" y="29" width="24" height="3.5" rx="1.75" fill="#E2E8F0" />

      {/* Phone header */}
      <text x="110" y="47" fontSize="8" fontWeight="800" fill="#17233D" fontFamily="Plus Jakarta Sans, Inter, sans-serif">
        Pick a Slot
      </text>
      <rect x="110" y="51" width="38" height="2.5" rx="1.25" fill="#CBD5E1" />

      {/* Slot 1: Lunch */}
      <rect x="109" y="59" width="62" height="22" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
      <rect x="115" y="65" width="24" height="4" rx="2" fill="#94A3B8" />
      <rect x="115" y="72" width="18" height="3" rx="1.5" fill="#CBD5E1" />
      <circle cx="161" cy="70" r="4" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />

      {/* Slot 2: Snacks */}
      <rect x="109" y="86" width="62" height="22" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
      <rect x="115" y="92" width="28" height="4" rx="2" fill="#94A3B8" />
      <rect x="115" y="99" width="16" height="3" rx="1.5" fill="#CBD5E1" />
      <circle cx="161" cy="97" r="4" fill="none" stroke="#CBD5E1" strokeWidth="1.4" />

      {/* Slot 3: Dinner (Highlighted active slot) */}
      <g className="wf-slot-glow">
        <rect x="109" y="113" width="62" height="24" rx="6" fill="#FFF1E6" stroke="#FC8019" strokeWidth="1.8" />
        <rect x="115" y="119" width="26" height="4.5" rx="2" fill="#17233D" />
        <rect x="115" y="126.5" width="22" height="3.2" rx="1.6" fill="#FC8019" />
        <circle cx="160" cy="125" r="5.5" fill="#0F8A5F" />
        <path d="M157.5 125 L159.4 126.9 L162.8 123.3" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Left Mini Calendar Card */}
      <g className="wf-bob">
        <rect x="36" y="54" width="48" height="48" rx="9" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.8" />
        <path d="M36 63 Q36 54 45 54 H75 Q84 54 84 63 V68 H36 Z" fill="#FC8019" />
        <rect x="47" y="49" width="5" height="9" rx="2.5" fill="#17233D" />
        <rect x="68" y="49" width="5" height="9" rx="2.5" fill="#17233D" />
        {/* Calendar grid dots */}
        <rect x="44" y="75" width="6" height="6" rx="1.5" fill="#E2E8F0" />
        <rect x="54" y="75" width="6" height="6" rx="1.5" fill="#E2E8F0" />
        <rect x="64" y="75" width="6" height="6" rx="1.5" fill="#FC8019" />
        <rect x="74" y="75" width="4" height="6" rx="1.5" fill="#E2E8F0" />
        <rect x="44" y="86" width="6" height="6" rx="1.5" fill="#E2E8F0" />
        <rect x="54" y="86" width="6" height="6" rx="1.5" fill="#0F8A5F" />
        <rect x="64" y="86" width="6" height="6" rx="1.5" fill="#E2E8F0" />
      </g>

      {/* Right Analog Clock with rotating hands */}
      <g>
        <circle cx="220" cy="70" r="24" fill="#FFFFFF" stroke="#17233D" strokeWidth="2.2" />
        <circle cx="220" cy="70" r="19" fill="#FFF9F3" stroke="#F4DFCA" strokeWidth="1" />
        {/* Tick marks */}
        <line x1="220" y1="53" x2="220" y2="56.5" stroke="#17233D" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="220" y1="83.5" x2="220" y2="87" stroke="#17233D" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="203" y1="70" x2="206.5" y2="70" stroke="#17233D" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="233.5" y1="70" x2="237" y2="70" stroke="#17233D" strokeWidth="1.8" strokeLinecap="round" />
        {/* Hour hand */}
        <line
          x1="220"
          y1="70"
          x2="220"
          y2="60"
          stroke="#17233D"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="wf-spin-hour"
          style={{ transformOrigin: '220px 70px' }}
        />
        {/* Minute hand */}
        <line
          x1="220"
          y1="70"
          x2="230"
          y2="70"
          stroke="#FC8019"
          strokeWidth="2"
          strokeLinecap="round"
          className="wf-spin-minute"
          style={{ transformOrigin: '220px 70px' }}
        />
        <circle cx="220" cy="70" r="2.8" fill="#17233D" />
      </g>

      {/* Small confirmation badge */}
      <g className="wf-pop-pulse" style={{ transformOrigin: '222px 118px' }}>
        <circle cx="222" cy="118" r="11" fill="#0F8A5F" />
        <path d="M217 118 L220.5 121.5 L227.5 114.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

export function GroupKitchenIllustration() {
  return (
    <svg
      viewBox="0 0 280 170"
      className="h-full w-full"
      role="img"
      aria-label="Chefs preparing multiple takeaway food packages in a kitchen"
    >
      <rect width="280" height="170" fill="#FFF6EC" />
      {/* Wall shelf & hanging pots */}
      <rect x="34" y="28" width="212" height="5" rx="2.5" fill="#E8D6C3" />
      <rect x="52" y="15" width="16" height="13" rx="3" fill="#FC8019" opacity="0.85" />
      <rect x="74" y="18" width="12" height="10" rx="2.5" fill="#17233D" opacity="0.8" />
      <rect x="196" y="17" width="14" height="11" rx="2.5" fill="#0F8A5F" opacity="0.8" />
      <circle cx="226" cy="21" r="6" fill="#FFFFFF" stroke="#E8D6C3" strokeWidth="1.5" />

      {/* Warm background arch */}
      <rect x="92" y="38" width="96" height="72" rx="18" fill="#FFEBD8" />

      {/* Steam wisps */}
      <path d="M122 52 Q117 44 122 36" fill="none" stroke="#FC8019" strokeWidth="2" strokeLinecap="round" className="wf-steam" opacity="0.55" />
      <path d="M140 48 Q145 40 140 32" fill="none" stroke="#17233D" strokeWidth="2" strokeLinecap="round" className="wf-steam-delay" opacity="0.35" />
      <path d="M158 52 Q153 44 158 36" fill="none" stroke="#FC8019" strokeWidth="2" strokeLinecap="round" className="wf-steam" opacity="0.55" />

      {/* Chef (left-center) */}
      <g className="wf-bob">
        {/* Chef toque hat */}
        <path
          d="M84 62 Q78 50 90 48 Q95 39 106 46 Q118 46 113 62 Z"
          fill="#FFFFFF"
          stroke="#17233D"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="85" y="59" width="27" height="7" rx="2" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.6" />
        {/* Head */}
        <circle cx="98.5" cy="76" r="11.5" fill="#F1BD95" stroke="#17233D" strokeWidth="1.8" />
        <circle cx="95" cy="75" r="1.3" fill="#17233D" />
        <circle cx="102" cy="75" r="1.3" fill="#17233D" />
        <path d="M94.5 80.5 Q98.5 84 102.5 80.5" fill="none" stroke="#17233D" strokeWidth="1.5" strokeLinecap="round" />
        {/* Chef coat & orange apron */}
        <rect x="81" y="88" width="35" height="32" rx="10" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.8" />
        <path d="M89 88 H108 V120 H89 Z" fill="#FC8019" />
        <circle cx="98.5" cy="96" r="1.6" fill="#17233D" />
      </g>

      {/* Sous-chef (right) */}
      <g className="wf-bob-delay">
        <path
          d="M174 66 Q169 56 179 54 Q184 46 193 52 Q203 52 199 66 Z"
          fill="#FFFFFF"
          stroke="#17233D"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="175" y="63" width="23" height="6" rx="2" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.6" />
        <circle cx="186.5" cy="78" r="10.5" fill="#DF9F76" stroke="#17233D" strokeWidth="1.8" />
        <circle cx="183.5" cy="77" r="1.2" fill="#17233D" />
        <circle cx="189.5" cy="77" r="1.2" fill="#17233D" />
        <path d="M183.5 82 Q186.5 84.5 189.5 82" fill="none" stroke="#17233D" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="170" y="89" width="33" height="31" rx="10" fill="#17233D" />
        <path d="M178 89 H195 V120 H178 Z" fill="#0F8A5F" />
      </g>

      {/* Countertop */}
      <rect x="28" y="116" width="224" height="10" rx="5" fill="#17233D" />
      <rect x="34" y="126" width="212" height="24" rx="4" fill="#FFFFFF" stroke="#E5D5C5" strokeWidth="1.5" />
      <line x1="20" y1="150" x2="260" y2="150" stroke="#E8D6C3" strokeWidth="2" strokeLinecap="round" />

      {/* Progressive Takeaway Bags */}
      <g className="wf-bag-1">
        <path d="M62 93 Q68 85 74 93" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="54" y="92" width="28" height="26" rx="4" fill="#F5C087" stroke="#17233D" strokeWidth="1.8" />
        <circle cx="68" cy="105" r="5" fill="#FC8019" />
      </g>
      <g className="wf-bag-2">
        <path d="M134 89 Q140 80 146 89" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="124" y="88" width="32" height="30" rx="4.5" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
        <text x="140" y="108" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
          W
        </text>
      </g>
      <g className="wf-bag-3">
        <path d="M210 94 Q216 86 222 94" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="202" y="93" width="28" height="25" rx="4" fill="#F5C087" stroke="#17233D" strokeWidth="1.8" />
        <circle cx="216" cy="105.5" r="5" fill="#0F8A5F" />
      </g>
    </svg>
  )
}

export function CampusGateIllustration() {
  return (
    <svg
      viewBox="0 0 280 170"
      className="h-full w-full"
      role="img"
      aria-label="WOLFY delivery rider on scooter approaching a college campus gate"
    >
      <rect width="280" height="170" fill="#FFF6EC" />
      {/* Soft clouds & sun */}
      <circle cx="48" cy="38" r="14" fill="#FFE1BF" />
      <path d="M98 36 Q104 28 114 31 Q120 25 128 32 Q135 32 134 39 H98 Z" fill="#FFFFFF" opacity="0.9" />

      {/* Campus tree */}
      <rect x="242" y="104" width="6" height="34" rx="2" fill="#8C5E3C" />
      <circle cx="245" cy="96" r="15" fill="#0F8A5F" opacity="0.85" />
      <circle cx="235" cy="102" r="10" fill="#10B981" opacity="0.7" />

      {/* College Campus Gate */}
      <rect x="176" y="76" width="14" height="62" rx="3" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.8" />
      <rect x="220" y="76" width="14" height="62" rx="3" fill="#FFFFFF" stroke="#17233D" strokeWidth="1.8" />
      <path d="M170 76 Q205 56 240 76 Z" fill="#17233D" />
      <rect x="180" y="69" width="50" height="11" rx="3" fill="#FC8019" stroke="#17233D" strokeWidth="1.4" />
      <text x="205" y="77.5" textAnchor="middle" fontSize="6.4" fontWeight="800" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
        CAMPUS GATE
      </text>
      {/* Inner arch bars */}
      <line x1="194" y1="88" x2="194" y2="136" stroke="#CBD5E1" strokeWidth="1.8" />
      <line x1="205" y1="88" x2="205" y2="136" stroke="#CBD5E1" strokeWidth="1.8" />
      <line x1="216" y1="88" x2="216" y2="136" stroke="#CBD5E1" strokeWidth="1.8" />

      {/* Arrival GPS Pin pulsing above gate */}
      <g className="wf-pin-pulse" style={{ transformOrigin: '205px 38px' }}>
        <path
          d="M205 52 C205 52 193 41 193 33 A12 12 0 1 1 217 33 C217 41 205 52 205 52 Z"
          fill="#0F8A5F"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <circle cx="205" cy="33" r="4.5" fill="#FFFFFF" />
      </g>

      {/* Road surface */}
      <rect x="16" y="136" width="248" height="18" rx="6" fill="#17233D" />
      <line x1="28" y1="145" x2="252" y2="145" stroke="#FFF9F3" strokeWidth="2" strokeDasharray="10 10" className="wf-road" opacity="0.65" />

      {/* Moving Scooter + Rider */}
      <g className="wf-scooter">
        {/* Wheels */}
        <circle cx="62" cy="133" r="11" fill="#2B3D63" stroke="#17233D" strokeWidth="2.5" />
        <circle cx="62" cy="133" r="4" fill="#FFFFFF" />
        <circle cx="122" cy="133" r="11" fill="#2B3D63" stroke="#17233D" strokeWidth="2.5" />
        <circle cx="122" cy="133" r="4" fill="#FFFFFF" />

        {/* Scooter body */}
        <path
          d="M52 126 Q56 108 78 108 H94 L106 122 H122 L116 98 H108"
          fill="none"
          stroke="#FC8019"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M56 118 H90 Q98 118 102 126 H54 Z"
          fill="#FC8019"
          stroke="#17233D"
          strokeWidth="1.6"
        />
        {/* Headlight */}
        <circle cx="118" cy="105" r="3.5" fill="#FFE066" stroke="#17233D" strokeWidth="1.2" />
        {/* Handlebar */}
        <line x1="104" y1="95" x2="115" y2="95" stroke="#17233D" strokeWidth="3" strokeLinecap="round" />

        {/* Insulated delivery box (subtle bounce) */}
        <g className="wf-bag-bounce">
          <rect x="34" y="84" width="32" height="27" rx="5" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
          <rect x="34" y="84" width="32" height="6" rx="2" fill="#E06B0A" stroke="#17233D" strokeWidth="1.4" />
          <text x="50" y="103" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
            W
          </text>
        </g>

        {/* Rider */}
        <rect x="74" y="84" width="22" height="24" rx="8" fill="#17233D" />
        <path d="M90 92 L106 95" stroke="#17233D" strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="88" cy="70" r="10.5" fill="#F2BA92" stroke="#17233D" strokeWidth="1.6" />
        {/* Helmet */}
        <path d="M77 69 Q78 55 90 56 Q100 57 100 68 H77 Z" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
        <rect x="90" y="64" width="10" height="5" rx="2" fill="#FFFFFF" opacity="0.85" />
      </g>
    </svg>
  )
}

export function StudentPickupIllustration() {
  return (
    <svg
      viewBox="0 0 280 170"
      className="h-full w-full"
      role="img"
      aria-label="Students collecting food packages at a campus pickup counter with QR confirmation"
    >
      <rect width="280" height="170" fill="#FFF6EC" />
      <circle cx="226" cy="40" r="24" fill="#E6F5EE" />
      <circle cx="52" cy="52" r="22" fill="#FFE6CC" />
      <line x1="20" y1="148" x2="260" y2="148" stroke="#E8D6C3" strokeWidth="2" strokeLinecap="round" />

      {/* Pickup Kiosk Canopy & Counter */}
      <rect x="132" y="42" width="110" height="106" rx="8" fill="#FFFFFF" stroke="#E5D5C5" strokeWidth="1.6" />
      <path d="M124 44 L132 28 H242 L250 44 Z" fill="#17233D" />
      <rect x="148" y="31" width="78" height="12" rx="3" fill="#FC8019" />
      <text x="187" y="39.8" textAnchor="middle" fontSize="6.8" fontWeight="800" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
        CAMPUS PICKUP
      </text>

      {/* Pickup Staff inside kiosk */}
      <g className="wf-bob-delay">
        <circle cx="204" cy="70" r="10.5" fill="#E0A37A" stroke="#17233D" strokeWidth="1.8" />
        <path d="M193 69 Q196 56 205 57 Q215 58 214 69 Q207 62 197 65 Z" fill="#17233D" />
        <circle cx="200" cy="70" r="1.2" fill="#17233D" />
        <path d="M199 75 Q202 77 205 74.5" fill="none" stroke="#17233D" strokeWidth="1.3" strokeLinecap="round" />
        <rect x="189" y="81" width="30" height="28" rx="9" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
        <path d="M191 92 L174 96" stroke="#FC8019" strokeWidth="5.5" strokeLinecap="round" />
      </g>

      {/* Kiosk front counter */}
      <rect x="128" y="103" width="118" height="8" rx="4" fill="#17233D" />
      <rect x="134" y="111" width="106" height="37" rx="3" fill="#FFF1E6" stroke="#E5D5C5" strokeWidth="1.4" />
      <rect x="166" y="121" width="42" height="16" rx="5" fill="#FFFFFF" stroke="#E8D6C3" strokeWidth="1.2" />
      <rect x="172" y="126.5" width="30" height="4.5" rx="2.2" fill="#0F8A5F" opacity="0.85" />

      {/* Handed-over food bag gliding smoothly */}
      <g className="wf-handover">
        <path d="M150 84 Q156 75 162 84" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="142" y="83" width="28" height="24" rx="4" fill="#FC8019" stroke="#17233D" strokeWidth="1.8" />
        <text x="156" y="99" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
          W
        </text>
      </g>

      {/* Happy Student collecting order */}
      <g className="wf-bob">
        {/* Legs */}
        <rect x="74" y="118" width="9" height="29" rx="4.5" fill="#17233D" />
        <rect x="86" y="118" width="9" height="29" rx="4.5" fill="#17233D" />
        <ellipse cx="78.5" cy="147" rx="7" ry="3" fill="#2B3D63" />
        <ellipse cx="90.5" cy="147" rx="7" ry="3" fill="#2B3D63" />
        {/* Torso */}
        <rect x="69" y="80" width="31" height="40" rx="12" fill="#17233D" />
        <rect x="79" y="84" width="11" height="16" rx="4" fill="#0F8A5F" />
        {/* Reached arm */}
        <path d="M97 92 L126 95" stroke="#17233D" strokeWidth="6" strokeLinecap="round" />
        {/* Head */}
        <circle cx="84.5" cy="63" r="13" fill="#F4C199" stroke="#17233D" strokeWidth="1.8" />
        <path d="M71 62 Q72 47 85 48 Q98 49 98 62 Q91 54 78 57 Z" fill="#17233D" />
        <circle cx="88.5" cy="63" r="1.4" fill="#17233D" />
        <path d="M85 69 Q88.5 72 92 68.5" fill="none" stroke="#17233D" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* Floating QR + verified green checkmark */}
      <g className="wf-pop-pulse" style={{ transformOrigin: '115px 38px' }}>
        <rect x="96" y="21" width="38" height="34" rx="8" fill="#FFFFFF" stroke="#E5D5C5" strokeWidth="1.5" />
        {/* Mini QR squares */}
        <rect x="103" y="28" width="7" height="7" rx="1" fill="#17233D" />
        <rect x="103" y="39" width="7" height="7" rx="1" fill="#17233D" />
        <rect x="113" y="28" width="7" height="7" rx="1" fill="#17233D" />
        <rect x="113" y="39" width="3" height="3" fill="#17233D" />
        <rect x="117" y="43" width="3" height="3" fill="#17233D" />
        {/* Green tick badge */}
        <circle cx="131" cy="24" r="8" fill="#0F8A5F" />
        <path d="M127.5 24 L130 26.5 L134.5 21.8" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Subtle celebration sparkles */}
      <path d="M52 34 L54 39 L59 41 L54 43 L52 48 L50 43 L45 41 L50 39 Z" fill="#FC8019" className="wf-sparkle" />
      <path d="M250 64 L251.5 67.5 L255 69 L251.5 70.5 L250 74 L248.5 70.5 L245 69 L248.5 67.5 Z" fill="#0F8A5F" className="wf-sparkle-delay" />
    </svg>
  )
}
