import React, { useState, useRef } from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { BotAvatar } from './BotAvatar';

interface OnboardingProps {
  onComplete: () => void;
}

const TOTAL_PAGES = 3;

/* ------------------------------------------------------------------ */
/* Shared pop-comic bits                                               */
/* ------------------------------------------------------------------ */

/* Hand-drawn speech bubble tail. Its fill hides the bubble border behind
   it, so only the two slanted ink edges show. */
const BubbleTail: React.FC<{ fill: string; flip?: boolean; className?: string }> = ({
  fill,
  flip = false,
  className = '',
}) => (
  <svg
    viewBox="0 0 19 12"
    className={`pointer-events-none absolute -bottom-[10px] h-3 w-[19px] overflow-visible ${flip ? '-scale-x-100' : ''} ${className}`}
    aria-hidden="true"
  >
    <path d="M1.5 0.5 H17.5 L5.5 11.4 Z" fill={fill} />
    <path
      d="M2.4 1.2 L5.5 11.4 L16.8 1.2"
      fill="none"
      stroke="#0F172A"
      strokeWidth="2.1"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  </svg>
);

/* Yellow jagged "Win the Chat!" sticker */
const WinChatSticker: React.FC = () => (
  <div className="h-[50px] w-[114px] rotate-[5deg]">
    <div className="ob-bubble-float ob-bubble-float-delay-2 h-full w-full">
      <svg viewBox="0 0 144 66" className="h-full w-full overflow-visible" aria-hidden="true">
        <path
          d="M72.0 1.0 L88.5 9.7 L112.6 7.1 L115.3 18.6 L137.6 23.1 L125.5 33.0 L137.6 42.9 L115.3 47.4 L112.6 58.9 L88.5 56.3 L72.0 65.0 L55.5 56.3 L31.4 58.9 L28.7 47.4 L6.4 42.9 L18.5 33.0 L6.4 23.1 L28.7 18.6 L31.4 7.1 L55.5 9.7 Z"
          fill="#FDE047"
          stroke="#0F172A"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <text x="72" y="37.8" textAnchor="middle" fontSize="15" fontWeight="800" letterSpacing="-0.1" fill="#0F172A">
          Win the Chat!
        </text>
      </svg>
    </div>
  </div>
);

/* Full-width comic art with no frame or shadow. The PNG paper tone is
   calibrated to the page background (#F4F1EA), so the art melts straight
   into the warm page. */
const ComicArt: React.FC<{ src: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = 'h-auto w-full',
}) => (
  <img
    src={src}
    width={1408}
    height={768}
    alt={alt}
    className={`pointer-events-none relative z-10 block ${className} select-none`}
    draggable={false}
  />
);

/* ------------------------------------------------------------------ */
/* Page 1 — unframed comic art bleeding onto the warm page             */
/* ------------------------------------------------------------------ */

const Page1Scene: React.FC = () => (
  <div className="relative w-full select-none">
    {/* Bubbles + sticker float above the characters, dipping only into the
        blank top edge of the artwork so no face is ever covered. */}
    <div className="relative z-20 -mb-3 flex items-start justify-between gap-2 px-0.5">
      <div className="mt-1.5 w-[47%] max-w-[230px] -rotate-[2.2deg]">
        <div className="ob-bubble-float relative rounded-[16px_14px_16px_6px] border-2 border-[#0F172A] bg-[#E2E8F0] px-2 py-2 text-center text-[12px] font-extrabold leading-[1.25] tracking-[-0.01em] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]">
          <span className="block">Rent +$200.</span>{' '}
          <span className="block">Take it or leave it.</span>
          <BubbleTail fill="#E2E8F0" className="left-6" />
        </div>
      </div>

      <div className="flex w-[51%] max-w-[250px] flex-col items-end">
        <WinChatSticker />

        <div className="mt-1 w-full rotate-[1.8deg]">
          <div className="ob-bubble-float ob-bubble-float-delay relative rounded-[14px_16px_6px_16px] border-2 border-[#0F172A] bg-[#EA580C] px-2 py-2 text-center text-[12px] font-extrabold leading-[1.25] tracking-[-0.01em] text-[#FFFDF8] shadow-[2px_2px_0px_#0F172A]">
            <span
              className="pointer-events-none absolute right-2.5 top-1.5 h-1.5 w-4 -rotate-[18deg] rounded-full"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.4)' }}
              aria-hidden="true"
            />
            <span className="block">Per Clause 4, 60-day</span>{' '}
            <span className="block">notice applies.</span>
            <BubbleTail fill="#EA580C" className="left-5" />
          </div>
        </div>
      </div>
    </div>

    {/* Full-width illustration, no frame / shadow, blending into #F4F1EA */}
    <ComicArt
      src="/onboarding-page1.png"
      alt="A grinning landlord in dollar-sign sunglasses points a finger while you, in orange glasses, clench your fists and grit your teeth."
    />
  </div>
);

/* ------------------------------------------------------------------ */
/* Page 2 — four-color dopamine bubbles over the unframed comic scene   */
/* ------------------------------------------------------------------ */

type BubbleTone = 'mint' | 'coral' | 'lavender' | 'butter';

const TONE_FILLS: Record<BubbleTone, string> = {
  mint: '#A7F3D0',
  coral: '#FFB4A8',
  lavender: '#C4B5FD',
  butter: '#FDE68A',
};

interface SceneBubbleProps {
  tone: BubbleTone;
  /** Single bold pain-point hook — the action line is intentionally left for the main app. */
  title: string;
  tail: 'left' | 'right';
  delayClass?: string;
}

const SceneBubble: React.FC<SceneBubbleProps> = ({
  tone,
  title,
  tail,
  delayClass = '',
}) => {
  const fill = TONE_FILLS[tone];
  return (
    <div className={`ob-bubble-float ${delayClass} relative`}>
      <div
        className="relative flex min-h-[44px] items-center justify-center rounded-[18px_14px_17px_13px] border-2 border-[#0F172A] px-1.5 py-2.5 text-center text-[12px] min-[375px]:text-[13px] min-[400px]:text-[14px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#0F172A] shadow-[2.5px_2.5px_0px_#0F172A]"
        style={{ backgroundColor: fill }}
      >
        <span
          className="pointer-events-none absolute right-2 top-1.5 h-1.5 w-4 -rotate-[20deg] rounded-full"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}
          aria-hidden="true"
        />
        <span className="relative block whitespace-nowrap">{title}</span>
        <BubbleTail fill={fill} flip={tail === 'right'} className={tail === 'left' ? 'left-5' : 'right-5'} />
      </div>
    </div>
  );
};

const Page2Scene: React.FC = () => (
  <div className="relative w-full select-none">
    {/* Four tilted dopamine bubbles are independent HTML elements (not baked
        into the artwork). A hard 28px top margin keeps them clear of the
        headline; no negative margins are used anywhere on this page. */}
    <div
      className="relative z-20 grid grid-cols-2 items-start gap-x-2.5 gap-y-2 px-0.5"
      style={{ marginTop: '28px' }}
    >
      <div className="-rotate-[2.6deg]">
        <SceneBubble tone="mint" title="Sudden Rent Hike?" tail="left" />
      </div>
      <div className="translate-y-2 rotate-[2.2deg]">
        <SceneBubble
          tone="coral"
          title="Gym Deposit & Fees?"
          tail="right"
          delayClass="ob-bubble-float-delay"
        />
      </div>
      <div className="-translate-y-0.5 rotate-[1.6deg]">
        <SceneBubble
          tone="lavender"
          title="Unfair Marketplace Deal?"
          tail="left"
          delayClass="ob-bubble-float-delay-2"
        />
      </div>
      <div className="translate-y-1 rotate-[-2deg]">
        <SceneBubble
          tone="butter"
          title="Late-Night Overtime?"
          tail="right"
          delayClass="ob-bubble-float-delay-3"
        />
      </div>
    </div>

    {/* Full-width illustration, no frame / shadow, blending into #F4F1EA.
        On short phone viewports it scales down proportionally (max 30vh) so
        it never crowds the pagination dots. */}
    <ComicArt
      src="/onboarding-page2.png"
      alt="You yell with a burst of orange lightning, knocking a terrified money-grabbing landlord backwards."
      className="mx-auto h-auto w-full max-h-[30vh] object-contain sm:max-h-none"
    />
  </div>
);

/* ------------------------------------------------------------------ */
/* Page 3 — smash overthinking + local privacy                         */
/* ------------------------------------------------------------------ */

const Page3Scene: React.FC = () => (
  <svg
    viewBox="0 0 340 224"
    className="block w-full h-auto max-h-[30vh] overflow-visible select-none"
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

/* ------------------------------------------------------------------ */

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
      className="fixed inset-0 z-50 bg-paper text-[#0F172A] max-w-md mx-auto flex flex-col px-2 overflow-hidden"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 16px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)',
      }}
    >
      {/* Top Header with Skip Button */}
      <div className="flex items-center justify-between px-3 pt-1 shrink-0">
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

      {/* Horizontal snap carousel — each page spreads title + art evenly */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory no-scrollbar"
        style={{ scrollBehavior: 'smooth', WebkitOverflowScrolling: 'touch' }}
      >
        {/* -------------------- Page 1 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="flex-1 w-full flex flex-col items-center justify-evenly py-2">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.07] tracking-[-0.025em] text-center max-w-[300px]">
              I&apos;m Not Taking the <span className="text-[#EA580C]">L</span> This Time.
            </h1>
            <Page1Scene />
          </div>
        </section>

        {/* -------------------- Page 2 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="flex-1 w-full flex flex-col items-center justify-evenly gap-2 py-0 min-h-0">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.08] tracking-[-0.025em] text-center max-w-[310px]">
              No Half-Measures. I Want a <span className="text-[#EA580C]">Clean Sweep.</span>
            </h1>
            <Page2Scene />
          </div>
        </section>

        {/* -------------------- Page 3 -------------------- */}
        <section className="min-w-full w-full shrink-0 snap-start snap-always flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="flex-1 w-full flex flex-col items-center justify-evenly gap-2 py-1.5 min-h-0">
            <h1 className="text-[26px] sm:text-[29px] font-extrabold text-[#0F172A] leading-[1.08] tracking-[-0.025em] text-center max-w-[315px]">
              I&apos;m Smashing Every Bit of <span className="text-[#EA580C]">Overthinking.</span>
            </h1>
            <div className="w-full flex flex-col items-center gap-2 sm:gap-3">
              <div className="w-full flex justify-center">
                <Page3Scene />
              </div>
              <div className="inline-flex max-w-full flex-col gap-1.5 bg-[#ECFDF5] border-2 border-[#0F172A] rounded-2xl px-4 py-2.5 shadow-[3px_3px_0px_#0F172A]">
                <div className="flex items-center gap-2">
                  <span className="w-[18px] h-[18px] rounded-full bg-[#A7F3D0] border-2 border-[#0F172A] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-[11px] h-[11px] text-[#065F46]" strokeWidth={2.8} />
                  </span>
                  <span className="text-[11.5px] font-extrabold leading-[1.15] text-[#0F172A] tracking-[-0.01em] whitespace-nowrap">
                    Local Compression · Zero Server Storage
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-[18px] h-[18px] rounded-full bg-[#A7F3D0] border-2 border-[#0F172A] flex items-center justify-center shrink-0">
                    <Globe className="w-[11px] h-[11px] text-[#065F46]" strokeWidth={2.8} />
                  </span>
                  <span className="text-[11.5px] font-extrabold leading-[1.15] text-[#0F172A] tracking-[-0.015em] whitespace-nowrap">
                    Replies in Any Language You Type (100+)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Step Indicator & Action Button */}
      <div className="space-y-4 px-3 pb-1 shrink-0">
        <div className="flex justify-center items-center gap-1.5">
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 1 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 2 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 3 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#E2E8F0] border border-[#0F172A]/25'}`}></span>
        </div>

        <div className="space-y-2">
          <button
            onClick={handleNext}
            className="w-full py-4 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-base tracking-[-0.01em] border-2 border-[#0F172A] shadow-[4px_4px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none flex items-center justify-center gap-2 transition-all duration-150"
          >
            <span>{step === 3 ? 'Try It for Free >' : 'Continue'}</span>
          </button>
          <p
            aria-hidden={step !== 3}
            className={`text-center text-sm font-extrabold text-[#065F46] tracking-[-0.01em] leading-snug transition-opacity duration-200 ${
              step === 3 ? 'opacity-100' : 'opacity-0 pointer-events-none select-none'
            }`}
          >
            Includes 2 free replies · No sign-up required
          </p>
        </div>
      </div>
    </div>
  );
};
