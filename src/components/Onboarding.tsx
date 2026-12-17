import React, { useState, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import { BotAvatar } from './BotAvatar';

interface OnboardingProps {
  onComplete: () => void;
}

const TOTAL_PAGES = 3;

/* ------------------------------------------------------------------ */
/* Page 1 — hand-drawn pop-comic standoff                              */
/* ------------------------------------------------------------------ */

const Page1Scene: React.FC = () => (
  <svg
    viewBox="0 0 360 292"
    className="w-full h-auto overflow-visible select-none"
    role="img"
    aria-label="A grinning landlord pushing a rent hike bubble, and you replying with a calm, firm clause-backed message while clenching a glowing fist."
  >
    <defs>
      <filter id="obRough1" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="2" seed="11" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>

    <g transform="rotate(-0.8 180 150)">
      {/* offset warm paper block */}
      <rect x="24" y="28" width="320" height="250" rx="20" fill="#FCD34D" opacity="0.58" transform="rotate(1.5 180 150)" />

      {/* sketchy frame */}
      <rect x="18" y="20" width="324" height="254" rx="18" fill="#FFFDF8" stroke="#0F172A" strokeWidth="2.4" filter="url(#obRough1)" />

      {/* hand-drawn overshooting corner ticks */}
      <g stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round" opacity="0.82" fill="none">
        <path d="M8 36 C11 25 16 19 27 14" />
        <path d="M332 17 C339 22 343 29 346 38" />
        <path d="M346 256 C342 267 335 272 325 276" />
        <path d="M26 275 C17 272 11 265 8 255" />
      </g>

      {/* scribbled ground */}
      <path d="M36 269 C106 265 256 274 326 268" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <ellipse cx="63" cy="270" rx="31" ry="4" fill="#0F172A" opacity="0.08" />
      <ellipse cx="308" cy="270" rx="23" ry="3.5" fill="#0F172A" opacity="0.08" />

      {/* -------------------- Left: grinning landlord -------------------- */}
      <g>
        {/* short legs + shoes */}
        <path d="M49 252 L48 266" stroke="#0F172A" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M79 252 L80 266" stroke="#0F172A" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M42 268 C42 265 47 264 55 265 C58 266 58 270 55 270 H44 C43 270 42 269 42 268 Z" fill="#475569" stroke="#0F172A" strokeWidth="2" />
        <path d="M72 268 C72 265 77 264 85 265 C88 266 88 270 85 270 H74 C73 270 72 269 72 268 Z" fill="#475569" stroke="#0F172A" strokeWidth="2" />

        {/* round heavy body */}
        <path d="M35 240 C31 214 45 199 64 199 C83 199 97 214 93 240 C91 256 80 262 64 262 C48 262 37 256 35 240 Z" fill="#D9DEE4" stroke="#0F172A" strokeWidth="2.4" />
        {/* shirt front */}
        <path d="M51 215 C58 209 70 209 77 215 L75 254 C68 258 60 258 53 254 Z" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.7" />
        <circle cx="64" cy="226" r="1.6" fill="#0F172A" />
        <circle cx="64" cy="237" r="1.6" fill="#0F172A" />
        <circle cx="64" cy="248" r="1.6" fill="#0F172A" />

        {/* arms reaching to rub hands */}
        <path d="M41 214 C46 220 51 223 56 224" fill="none" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
        <path d="M41 214 C46 220 51 223 56 224" fill="none" stroke="#D9DEE4" strokeWidth="3" strokeLinecap="round" />
        <path d="M87 214 C82 220 77 223 72 224" fill="none" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
        <path d="M87 214 C82 220 77 223 72 224" fill="none" stroke="#D9DEE4" strokeWidth="3" strokeLinecap="round" />

        {/* scheming rubbing hands */}
        <g className="ob-rub-hands">
          <ellipse cx="56" cy="224" rx="7.5" ry="5.6" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2" />
          <ellipse cx="72" cy="224" rx="7.5" ry="5.6" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2" />
          <path d="M53 222 C55 221 57 222 58 223 M69 222 C71 221 73 222 74 223" fill="none" stroke="#0F172A" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <g className="ob-bolt" fill="none" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round">
          <path d="M46 207 L42 203" />
          <path d="M82 207 L86 203" />
          <path d="M41 235 L36 237" />
          <path d="M87 235 L92 237" />
        </g>

        {/* big round head */}
        <circle cx="40" cy="174" r="4.4" fill="#FFD9B3" stroke="#0F172A" strokeWidth="1.8" />
        <circle cx="87" cy="174" r="4.4" fill="#FFD9B3" stroke="#0F172A" strokeWidth="1.8" />
        <circle cx="63" cy="171" r="24" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2.4" />
        <path d="M41 163 C43 151 53 145 65 145 C76 145 84 150 86 158" fill="none" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M84 151 C87 154 88 157 88 160" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        <path d="M58 146 C60 144 63 144 64 146" fill="none" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />

        {/* dollar-sign sunglasses */}
        <path d="M43 166 L37 168 M83 166 L89 168" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="44" y="164" width="17" height="12" rx="3.5" fill="#0F172A" />
        <rect x="65" y="164" width="17" height="12" rx="3.5" fill="#0F172A" />
        <path d="M61 169 H65" stroke="#0F172A" strokeWidth="2.2" />
        <text x="52.5" y="173.6" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FDE047">$</text>
        <text x="73.5" y="173.6" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FDE047">$</text>

        {/* nose + sly grin */}
        <path d="M63 178 C61 181 65 182 66 180" fill="none" stroke="#0F172A" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M52 187 C59 194 70 193 75 186" fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M56 188.6 C61 191.4 68 191 72 187.6" fill="#FFFDF8" stroke="#0F172A" strokeWidth="1.2" />
      </g>

      {/* -------------------- Right: tall, calm you -------------------- */}
      <g>
        {/* legs + shoes */}
        <path d="M299 245 L297 267" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
        <path d="M317 245 L319 267" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
        <path d="M288 269 C288 266 293 265 302 266 C305 267 305 271 302 271 H291 C289 271 288 270 288 269 Z" fill="#0F172A" />
        <path d="M312 269 C312 266 317 265 327 266 C330 267 330 271 327 271 H315 C313 271 312 270 312 269 Z" fill="#0F172A" />

        {/* tall slim torso */}
        <path d="M291 197 C293 184 302 180 309 180 C316 180 325 184 327 197 L323 247 C318 251 300 251 295 247 Z" fill="#FFF8EF" stroke="#0F172A" strokeWidth="2.4" />
        <path d="M305 184 L303 246" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" />
        <path d="M314 184 L316 246" stroke="#FDBA74" strokeWidth="3" strokeLinecap="round" />

        {/* right arm holding phone */}
        <path d="M322 201 C328 210 330 218 327 226" fill="none" stroke="#0F172A" strokeWidth="6.4" strokeLinecap="round" />
        <path d="M322 201 C328 210 330 218 327 226" fill="none" stroke="#FFF8EF" strokeWidth="3" strokeLinecap="round" />
        <g transform="rotate(8 327 223)">
          <rect x="316" y="211" width="21" height="33" rx="4.5" fill="#0F172A" />
          <rect x="319" y="215" width="15" height="23" rx="2" fill="#FEF3C7" />
          <circle cx="326.5" cy="240.5" r="1.3" fill="#FCD34D" />
          <path d="M322 221 H331 M322 226 H329 M322 231 H330" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <ellipse cx="316" cy="232" rx="5.2" ry="8" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2" />

        {/* left arm bent up to the clenched fist */}
        <path d="M296 201 C280 207 266 201 257 189" fill="none" stroke="#0F172A" strokeWidth="7" strokeLinecap="round" />
        <path d="M296 201 C280 207 266 201 257 189" fill="none" stroke="#FFF8EF" strokeWidth="3.4" strokeLinecap="round" />

        {/* long face */}
        <path d="M294 165 C291 164 291 170 294 170" fill="#FFD9B3" stroke="#0F172A" strokeWidth="1.6" />
        <ellipse cx="309" cy="163" rx="15" ry="21" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2.4" />
        <path d="M294 161 C293 148 302 141 312 142 C321 142 326 150 325 160 C319 153 306 152 294 161 Z" fill="#0F172A" />
        <path d="M295 157 C296 151 299 147 304 144" fill="none" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />

        {/* vivid orange square glasses */}
        <rect x="297" y="156" width="12" height="10" rx="2" fill="#FDBA74" stroke="#EA580C" strokeWidth="2.4" />
        <rect x="311" y="156" width="12" height="10" rx="2" fill="#FDBA74" stroke="#EA580C" strokeWidth="2.4" />
        <path d="M309 160 H311 M323 160 L326 158" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
        <path d="M302 161 H305 M316 161 H319" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M303 173 C308 177 314 176 318 171" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* fist with charging halo */}
      <g className="ob-fist-charge">
        <circle cx="246" cy="176" r="26" fill="#FDBA74" opacity="0.55" className="ob-glow" />
        <circle cx="246" cy="176" r="20" fill="none" stroke="#EA580C" strokeWidth="2" strokeDasharray="3 4" />
        <g className="ob-bolt" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M224 155 L213 147 L220 146 L212 135" />
          <path d="M269 158 L279 150 L273 148 L281 137" />
          <path d="M225 193 L214 200 L220 202 L213 213" />
          <path d="M266 195 L277 201 L272 204 L281 214" />
        </g>
        <g stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round">
          <path d="M229 168 L218 164" />
          <path d="M231 157 L223 151" />
          <path d="M242 151 L240 140" />
          <path d="M254 152 L258 142" />
        </g>
        <path d="M237 171 C238 162 244 158 252 160 C260 162 262 170 260 178 C258 186 250 190 242 187 C237 184 235 178 237 171 Z" fill="#FFD9B3" stroke="#0F172A" strokeWidth="2.6" />
        <path d="M242 168 C245 166 248 166 251 168 M241 174 C245 172 249 172 253 174 M242 180 C246 178 250 178 254 180" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M253 184 C257 183 260 180 261 177" fill="none" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
      </g>

      {/* -------------------- Grey landlord bubble -------------------- */}
      <g className="ob-rent-bubble">
        <path
          d="M88 42 H196 C203.7 42 210 48.3 210 56 V84 C210 91.7 203.7 98 196 98 H118 L82 115 L98 98 H88 C80.3 98 74 91.7 74 84 V56 C74 48.3 80.3 42 88 42 Z"
          fill="#E2E8F0"
          stroke="#0F172A"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <text x="142" y="63" textAnchor="middle" fontSize="11.4" fontWeight="800" fill="#0F172A">Rent +$200.</text>
        <text x="142" y="79" textAnchor="middle" fontSize="11.4" fontWeight="800" fill="#0F172A">Take it or leave it.</text>
        {/* cracks after the orange bubble hits */}
        <g className="ob-crack" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M199 53 L191 62 L199 68 L190 78" />
          <path d="M199 68 L207 73" />
          <path d="M191 62 L184 57" />
        </g>
      </g>

      {/* collision pop behind the orange bubble */}
      <g className="ob-impact">
        <path
          d="M196 47 L201 59 L214 55 L205 67 L216 75 L203 76 L207 89 L195 80 L184 90 L187 77 L174 74 L186 66 L178 54 L190 61 Z"
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      {/* -------------------- Orange reply bubble -------------------- */}
      <g className="ob-orange-bubble">
        <path
          d="M184 92 H304 C310.6 92 316 97.4 316 104 V124 C316 130.6 311.4 135.2 305 135.8 L321 151 L299 136 H184 C177.4 136 172 130.6 172 124 V104 C172 97.4 177.4 92 184 92 Z"
          fill="#EA580C"
          stroke="#0F172A"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <text x="244" y="111" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFDF8">Per Clause 4, 60-day</text>
        <text x="244" y="126" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFDF8">notice applies.</text>
      </g>

      {/* -------------------- Broken-frame yellow sticker -------------------- */}
      <g transform="translate(286 45) rotate(7) scale(0.86)">
        <g className="ob-sticker">
          <path
            d="M0 -37 L9 -17 L27 -27 L22 -8 L40 -2 L24 8 L35 27 L15 21 L13 40 L0 25 L-13 40 L-15 21 L-35 27 L-24 8 L-40 -2 L-22 -8 L-27 -27 L-9 -17 Z"
            fill="#FDE047"
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <text x="0" y="4.2" textAnchor="middle" fontSize="11.4" fontWeight="800" fill="#0F172A">Win the Chat!</text>
        </g>
      </g>
    </g>
  </svg>
);

/* ------------------------------------------------------------------ */
/* Page 2 — four-color pop scene cards                                 */
/* ------------------------------------------------------------------ */

const HouseIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 11.5 L12 4.5 L20.5 11.5" />
    <path d="M6 10.5 V19.5 H18 V10.5" />
    <path d="M10 19.5 V14 H14 V19.5" />
  </svg>
);

const ReceiptIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 4 H17 V20 L14.5 18 L12 20 L9.5 18 L7 20 Z" />
    <path d="M9.5 9 H14.5 M9.5 13 H13" />
  </svg>
);

const TagIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 5 H12 L19.5 12.5 L12.5 19.5 L5 12 Z" />
    <circle cx="8.5" cy="9" r="1.3" />
  </svg>
);

const BriefcaseIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="8" width="16" height="11" rx="2" />
    <path d="M8.5 8 V6.5 C8.5 5.7 9.2 5 10 5 H14 C14.8 5 15.5 5.7 15.5 6.5 V8" />
    <path d="M4 12.5 H20" />
  </svg>
);

interface SceneCardProps {
  label: string;
  bg: string;
  accent: string;
  rotate: string;
  icon: React.ReactNode;
}

const SceneCard: React.FC<SceneCardProps> = ({ label, bg, accent, rotate, icon }) => (
  <div className="relative" style={{ transform: `rotate(${rotate})` }}>
    <div
      className="relative h-[124px] rounded-[18px_16px_20px_14px] border-2 border-[#0F172A] p-3.5 flex flex-col justify-between overflow-hidden shadow-[4px_4px_0px_#0F172A]"
      style={{ backgroundColor: bg }}
    >
      <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full opacity-45" style={{ backgroundColor: accent }} />
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 150 124" preserveAspectRatio="none" aria-hidden="true">
        <rect x="4" y="4" width="142" height="116" rx="16" fill="none" stroke="#0F172A" strokeWidth="1.8" filter="url(#obCardRough)" />
        <path d="M1 17 C4 9 8 5 16 2" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M149 107 C146 115 142 119 134 122" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <div className="relative h-9 w-9 rounded-xl bg-[#FFFDF8] border-2 border-[#0F172A] flex items-center justify-center shadow-[2px_2px_0px_#0F172A]">
        {icon}
      </div>
      <div className="relative text-[15px] font-extrabold leading-[1.1] tracking-[-0.01em] text-[#0F172A]">
        {label}
      </div>
    </div>
  </div>
);

const Page2Grid: React.FC = () => (
  <div className="w-full max-w-[326px] mx-auto">
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <filter id="obCardRough" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="23" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>

    <div className="grid grid-cols-2 gap-3.5">
      <SceneCard label="Rent & Lease" bg="#A7F3D0" accent="#34D399" rotate="-1.6deg" icon={<HouseIcon />} />
      <SceneCard label="Refunds & Bills" bg="#FFB4A8" accent="#FB7185" rotate="1.4deg" icon={<ReceiptIcon />} />
      <SceneCard label="Marketplace" bg="#C4B5FD" accent="#A78BFA" rotate="1.2deg" icon={<TagIcon />} />
      <SceneCard label="Work Boundaries" bg="#FDE68A" accent="#FACC15" rotate="-1.3deg" icon={<BriefcaseIcon />} />
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Page 3 — smash overthinking + local privacy                         */
/* ------------------------------------------------------------------ */

const Page3Scene: React.FC = () => (
  <svg
    viewBox="0 0 340 224"
    className="w-full h-auto overflow-visible select-none"
    role="img"
    aria-label="A bold orange pop-art fist smashing through a tangle of overthinking scribbles, with bright sun-yellow bursts."
  >
    <defs>
      <filter id="obRough3" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.036" numOctaves="2" seed="31" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>

    {/* warm pop rays */}
    <g className="ob-burst-pulse">
      <path
        d="M170 10 L184 56 L222 31 L208 74 L254 64 L225 96 L270 112 L228 123 L254 164 L210 147 L206 194 L186 154 L170 204 L155 154 L132 190 L134 143 L92 160 L117 123 L76 106 L120 96 L92 62 L134 75 L126 31 L152 57 Z"
        fill="#FDE047"
        stroke="#0F172A"
        strokeWidth="2.4"
        strokeLinejoin="round"
        filter="url(#obRough3)"
      />
      <path d="M170 76 L197 108 L170 148 L143 108 Z" fill="#FDBA74" stroke="#0F172A" strokeWidth="2" filter="url(#obRough3)" />
      <g stroke="#EA580C" strokeWidth="2.4" strokeLinecap="round">
        <path d="M171 26 L171 52" />
        <path d="M232 64 L214 78" />
        <path d="M244 124 L220 124" />
        <path d="M108 60 L128 76" />
        <path d="M94 132 L120 124" />
      </g>
    </g>

    {/* tangled overthinking ball */}
    <g>
      <path
        d="M62 103 C47 106 42 119 50 130 C42 143 54 157 68 153 C74 167 94 169 105 159 C119 168 138 160 138 144 C152 140 156 122 144 113 C150 97 136 84 122 89 C114 77 93 77 85 89 C73 85 60 93 62 103 Z"
        fill="#E5E7EB"
        stroke="#0F172A"
        strokeWidth="2.4"
        filter="url(#obRough3)"
      />
      <path
        d="M72 121 C70 103 96 97 104 113 C112 97 136 107 128 123 C144 131 134 152 116 142 C110 158 86 154 86 140 C68 146 60 129 72 121 Z"
        fill="none"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M88 105 C102 121 80 133 98 149 C112 135 104 119 120 113 C132 125 112 139 124 147"
        fill="none"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* smashed opening */}
      <path
        d="M127 99 L148 83 L142 102 L165 99 L147 113 L165 126 L142 123 L145 144 L128 128"
        fill="#FDE047"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* confused marks */}
      <text x="39" y="95" fontSize="19" fontWeight="800" fill="#EA580C" transform="rotate(-16 39 95)">?</text>
      <text x="154" y="74" fontSize="17" fontWeight="800" fill="#0F172A" transform="rotate(14 154 74)">?</text>
      <text x="70" y="180" fontSize="15" fontWeight="800" fill="#EA580C" transform="rotate(-8 70 180)">?</text>
    </g>

    {/* flying shards */}
    <g stroke="#0F172A" strokeWidth="1.8" strokeLinejoin="round">
      <polygon points="180,64 194,70 183,81" fill="#FACC15" />
      <polygon points="188,158 204,160 195,173" fill="#FDBA74" />
      <polygon points="130,26 143,30 136,40" fill="#FDE047" />
      <polygon points="212,44 222,52 209,57" fill="#E5E7EB" />
      <polygon points="116,178 129,188 112,193" fill="#E5E7EB" />
    </g>

    {/* impact star */}
    <path
      d="M178 92 L191 103 L208 93 L201 110 L220 119 L200 126 L208 146 L189 136 L176 155 L171 134 L149 139 L162 120 L145 109 L169 111 Z"
      fill="#FFFDF8"
      stroke="#0F172A"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M180 108 L191 118 L180 132 L169 118 Z" fill="#FDBA74" stroke="#0F172A" strokeWidth="1.8" />

    {/* energetic orange fist punching in from the right */}
    <g transform="rotate(-6 260 118)">
      <path
        d="M238 85 C258 81 280 91 288 105 L350 105 L350 145 L286 145 C272 161 246 167 226 157 C208 149 198 135 198 121 C198 105 216 89 238 85 Z"
        fill="#EA580C"
        stroke="#0F172A"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M214 103 C230 92 252 90 271 97" fill="none" stroke="#FDBA74" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      <g fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round">
        <path d="M229 101 C238 105 238 113 231 116" />
        <path d="M225 121 C236 124 236 133 228 136" />
        <path d="M231 140 C240 141 244 147 240 152" />
        <path d="M266 147 C273 155 284 154 289 146" />
      </g>
      <path d="M319 105 L350 105 L350 145 L319 145 Z" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M319 117 H350 M319 133 H350" stroke="#0F172A" strokeWidth="1.8" opacity="0.6" />
    </g>

    {/* punch speed lines */}
    <g fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round">
      <path d="M174 74 L157 68" />
      <path d="M170 182 L151 189" />
      <path d="M222 62 L236 52" />
      <path d="M240 180 L252 190" />
    </g>
  </svg>
);

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState<number>(1);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Sync the active page (dots + button label) with native horizontal snap scrolling.
  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const page = Math.round(el.scrollLeft / el.clientWidth) + 1;
    const clamped = Math.min(TOTAL_PAGES, Math.max(1, page));
    if (clamped !== step) setStep(clamped);
  };

  const goToPage = (pageIndex: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ left: el.clientWidth * pageIndex, behavior: 'smooth' });
  };

  const handleNext = () => {
    if (step < TOTAL_PAGES) {
      goToPage(step);
    } else {
      onComplete();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FAF8F5] text-[#0F172A] max-w-md mx-auto flex flex-col p-5 sm:p-6 overflow-hidden"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 16px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)',
      }}
    >
      {/* Top Header with Skip Button */}
      <div className="flex items-center justify-between pt-1 shrink-0">
        <div className="flex items-center gap-2">
          <BotAvatar size="sm" />
          <span className="font-extrabold text-sm tracking-wide text-[#0F172A]">SayItForMe</span>
        </div>
        <button
          onClick={onComplete}
          className="text-xs font-extrabold px-3.5 py-2 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
        >
          Skip
        </button>
      </div>

      {/* Horizontal snap carousel */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory no-scrollbar"
        style={{ scrollBehavior: 'smooth', WebkitOverflowScrolling: 'touch' }}
      >
        {/* -------------------- Page 1 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto no-scrollbar py-5">
          <div className="my-auto w-full flex flex-col items-center gap-5">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.07] tracking-[-0.025em] text-center max-w-[300px]">
              I&apos;m Not Taking the <span className="text-[#EA580C]">L</span> This Time.
            </h1>
            <Page1Scene />
          </div>
        </section>

        {/* -------------------- Page 2 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto no-scrollbar py-5">
          <div className="my-auto w-full flex flex-col items-center gap-6">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.08] tracking-[-0.025em] text-center max-w-[310px]">
              No Half-Measures. I Want a <span className="text-[#EA580C]">Clean Sweep.</span>
            </h1>
            <Page2Grid />
          </div>
        </section>

        {/* -------------------- Page 3 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto no-scrollbar py-5">
          <div className="my-auto w-full flex flex-col items-center gap-5">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.08] tracking-[-0.025em] text-center max-w-[315px]">
              I&apos;m Smashing Every Bit of <span className="text-[#EA580C]">Overthinking.</span>
            </h1>
            <Page3Scene />
            <div className="inline-flex items-center gap-2.5 bg-[#ECFDF5] border-2 border-[#0F172A] rounded-full px-4 py-2.5 shadow-[3px_3px_0px_#0F172A]">
              <span className="w-7 h-7 rounded-full bg-[#A7F3D0] border-2 border-[#0F172A] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#065F46]" strokeWidth={2.6} />
              </span>
              <span className="text-[11.5px] font-extrabold text-[#0F172A] tracking-[-0.01em]">
                Local Compression · Zero Server Storage
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Step Indicator & Action Button */}
      <div className="space-y-4 pb-1 shrink-0">
        <div className="flex justify-center items-center gap-1.5">
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 1 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 2 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 3 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
        </div>

        <button
          onClick={handleNext}
          className="w-full py-4 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-base tracking-[-0.01em] border-2 border-[#0F172A] shadow-[4px_4px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none flex items-center justify-center gap-2 transition-all duration-150"
        >
          <span>{step === 3 ? 'Get Started >' : 'Continue'}</span>
        </button>
      </div>
    </div>
  );
};
