import React from 'react';
import { MAX_JAPA_BEADS } from '../utils/japaStorage';

interface RudrakshaJapaMalaProps {
  japaCount: number;
  beadPulseCount: number;
  showCelebration: boolean;
  language: 'mr' | 'en';
  tapLabel: string;
  targetLabel: string;
  progressPercentage: number;
  onChant: () => void;
}

interface CurveSample {
  angle: number;
  x: number;
  y: number;
  s: number;
  tx: number;
  ty: number;
}

interface MalaBeadPoint {
  index: number; // 1..108 clockwise starting just right of the Meru crown
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
}

// Refined natural oval geometry: slightly elongated like a traditional held Rudraksha prayer Mala
// Compact aspect ratio keeps mobile height nearly identical to the previous circular layout (+4px).
const VIEW_W = 340;
const VIEW_H = 398;
const CX = 170;
const CY = 212;
const RX = 132;
const RY = 154;
// Subtle organic gravity drape: gently narrower near the Meru crown, softly fuller below
const DRAPE_TAPER = 0.035;
const BEAD_BASE_RADIUS = 3.92;
// Reserve a clean sacred cradle at 12 o'clock (-90deg) for the Meru bead & antique-gold spacers
const MERU_GAP_HALF_DEG = 6.6;
const START_ANGLE = ((-90 + MERU_GAP_HALF_DEG) * Math.PI) / 180;
const END_ANGLE = ((270 - MERU_GAP_HALF_DEG) * Math.PI) / 180;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function evalOvalPoint(angle: number): { x: number; y: number } {
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const widthFactor = 1 + DRAPE_TAPER * sinA;
  return {
    x: CX + RX * widthFactor * cosA,
    y: CY + RY * sinA,
  };
}

function evalOvalTangent(angle: number): { tx: number; ty: number } {
  const eps = 0.0005;
  const p0 = evalOvalPoint(angle - eps);
  const p1 = evalOvalPoint(angle + eps);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  return { tx: dx / len, ty: dy / len };
}

// Build high-resolution cumulative arc-length table for true uniform bead spacing along the oval
const SAMPLE_COUNT = 2400;
const OPEN_SAMPLES: CurveSample[] = (() => {
  const arr: CurveSample[] = [];
  let accS = 0;
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const angle = START_ANGLE + (END_ANGLE - START_ANGLE) * t;
    const pt = evalOvalPoint(angle);
    if (i > 0) {
      const prev = arr[i - 1];
      accS += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    }
    const tan = evalOvalTangent(angle);
    arr.push({ angle, x: pt.x, y: pt.y, s: accS, tx: tan.tx, ty: tan.ty });
  }
  return arr;
})();

const TOTAL_BEAD_ARC = OPEN_SAMPLES[OPEN_SAMPLES.length - 1].s;

function sampleAtArcLength(targetS: number): CurveSample {
  const clamped = Math.max(0, Math.min(TOTAL_BEAD_ARC, targetS));
  let lo = 0;
  let hi = OPEN_SAMPLES.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (OPEN_SAMPLES[mid].s <= clamped) lo = mid;
    else hi = mid;
  }
  const a = OPEN_SAMPLES[lo];
  const b = OPEN_SAMPLES[hi];
  const span = b.s - a.s || 1;
  const f = (clamped - a.s) / span;
  const tx = a.tx + (b.tx - a.tx) * f;
  const ty = a.ty + (b.ty - a.ty) * f;
  const tLen = Math.hypot(tx, ty) || 1;
  return {
    angle: a.angle + (b.angle - a.angle) * f,
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    s: clamped,
    tx: tx / tLen,
    ty: ty / tLen,
  };
}

// Helper to build smooth closed SVG paths offset inward/outward along the true oval normal
// For clockwise SVG angles, outward unit normal is (ty, -tx)
function buildClosedOffsetPath(offset: number, segments = 88): string {
  let d = '';
  for (let i = 0; i < segments; i++) {
    const angle = -Math.PI / 2 + (i / segments) * Math.PI * 2;
    const pt = evalOvalPoint(angle);
    const tan = evalOvalTangent(angle);
    const nx = tan.ty;
    const ny = -tan.tx;
    const x = round2(pt.x + nx * offset);
    const y = round2(pt.y + ny * offset);
    d += i === 0 ? `M${x} ${y}` : `L${x} ${y}`;
  }
  return `${d}Z`;
}

// Open clockwise arc path starting just right of the Meru bead to just left of the Meru bead
function buildOpenOffsetPath(offset: number, segments = 88): string {
  let d = '';
  for (let i = 0; i <= segments; i++) {
    const s = (i / segments) * TOTAL_BEAD_ARC;
    const sample = sampleAtArcLength(s);
    const nx = sample.ty;
    const ny = -sample.tx;
    const x = round2(sample.x + nx * offset);
    const y = round2(sample.y + ny * offset);
    d += i === 0 ? `M${x} ${y}` : `L${x} ${y}`;
  }
  return d;
}

const THREAD_PATH_D = buildClosedOffsetPath(0, 96);
const AURA_PATH_D = buildClosedOffsetPath(18, 84);
const INNER_TRACK_PATH_D = buildClosedOffsetPath(-10.8, 88);
const INNER_PROGRESS_PATH_D = buildOpenOffsetPath(-10.8, 88);
const SANCTUARY_PATH_D = buildClosedOffsetPath(-20.5, 88);
const SANCTUARY_RIM_PATH_D = buildClosedOffsetPath(-26, 88);

// Precompute 108 uniformly arc-spaced bead positions & subtle natural hand-strung variation
const MALA_BEADS: MalaBeadPoint[] = Array.from({ length: MAX_JAPA_BEADS }, (_, idx) => {
  const index = idx + 1;
  const targetS = (idx / (MAX_JAPA_BEADS - 1)) * TOTAL_BEAD_ARC;
  const sample = sampleAtArcLength(targetS);
  const naturalWave = Math.sin(index * 1.93) * 0.032 + Math.cos(index * 3.17) * 0.015;
  const scale = round2(1 + naturalWave);
  const tangentDeg = (Math.atan2(sample.ty, sample.tx) * 180) / Math.PI;
  const rotationDeg = round2(tangentDeg + Math.sin(index * 2.71) * 13);
  return {
    index,
    x: round2(sample.x),
    y: round2(sample.y),
    rotationDeg,
    scale,
  };
});

// Quarter marker antique-brass separators (between 27/28, 54/55, and 81/82)
const QUARTER_MARKERS = [27, 54, 81].map(mark => {
  const midS = ((mark - 0.5) / (MAX_JAPA_BEADS - 1)) * TOTAL_BEAD_ARC;
  const sample = sampleAtArcLength(midS);
  const nx = sample.ty;
  const ny = -sample.tx;
  return {
    mark,
    dotX: round2(sample.x),
    dotY: round2(sample.y),
    labelX: round2(sample.x + nx * 16.5),
    labelY: round2(sample.y + ny * 16.5),
  };
});

// Flanking tiny antique-gold spacer beads cradling the top Meru bead
const MERU_SPACERS = [-1, 1].map(side => {
  const angle = ((-90 + side * 3.7) * Math.PI) / 180;
  const pt = evalOvalPoint(angle);
  return {
    side,
    x: round2(pt.x),
    y: round2(pt.y),
  };
});

const MERU_PT = evalOvalPoint(-Math.PI / 2);
const MERU_X = round2(MERU_PT.x);
const MERU_Y = round2(MERU_PT.y);

// Delicate braided silk tassel fibers fanning gracefully above the Meru crown knot
const TASSEL_STRANDS = [-9.6, -6.9, -4.3, -2, 0, 2.1, 4.4, 7, 9.7].map((spread, i) => ({
  id: i,
  x1: round2(MERU_X + spread * 0.22),
  y1: round2(MERU_Y - 18.5),
  cx: round2(MERU_X + spread * 0.65),
  cy: round2(MERU_Y - 27.5),
  x2: round2(MERU_X + spread * 1.12),
  y2: round2(MERU_Y - 36 - (i % 2 === 0 ? 1.5 : 0)),
  stroke: i % 3 === 1 ? '#dc2626' : '#c2410c',
  opacity: i % 2 === 0 ? 0.92 : 0.78,
}));

export const RudrakshaJapaMala: React.FC<RudrakshaJapaMalaProps> = ({
  japaCount,
  beadPulseCount,
  showCelebration,
  language,
  tapLabel,
  targetLabel,
  progressPercentage,
  onChant,
}) => {
  const safeCount = Math.max(0, Math.min(MAX_JAPA_BEADS, japaCount));
  const isMeruHighlighted = showCelebration || safeCount === 0;
  const activeBead = safeCount > 0 ? MALA_BEADS[safeCount - 1] : null;
  const nextBead = safeCount > 0 && safeCount < MAX_JAPA_BEADS ? MALA_BEADS[safeCount] : null;

  const ariaLabel =
    language === 'mr'
      ? `नामस्मरण करा, सद्य संख्या ${safeCount} पैकी १०८`
      : `Sacred chanting bead, ${safeCount} of 108`;

  return (
    <div className="relative mx-auto w-full max-w-[278px] sm:max-w-[318px] lg:max-w-[340px] [@media(max-height:520px)]:max-w-[214px] select-none">
      {/* Subtle devotional oval warmth ripple on each chant (GPU transform/opacity only) */}
      {beadPulseCount > 0 && (
        <span
          key={beadPulseCount}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[12%] top-[16.5%] bottom-[11.5%] rounded-[48%/50%] border-2 border-amber-400/65 mala-ring-ripple"
        />
      )}

      {/* Full-oval accessible chanting button covering the Mala & central sandalwood medallion */}
      <button
        type="button"
        onClick={onChant}
        aria-label={ariaLabel}
        className="group relative block w-full aspect-[340/398] rounded-[46%/50%] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/75 focus-visible:ring-offset-2 active:scale-[0.985] transition-transform duration-100"
      >
        {/* Pure inline SVG: zero network requests, zero heavy blur filters, crisp at any DPI */}
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full h-full block overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Remaining natural unpolished Rudraksha seed */}
            <radialGradient id="rudraksha-remaining" cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#a06e4d" />
              <stop offset="48%" stopColor="#6c3f24" />
              <stop offset="85%" stopColor="#432312" />
              <stop offset="100%" stopColor="#2c160b" />
            </radialGradient>

            {/* Completed oil-consecrated luminous Rudraksha bead */}
            <radialGradient id="rudraksha-completed" cx="34%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fcd34d" />
              <stop offset="32%" stopColor="#d97706" />
              <stop offset="72%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#5c1d07" />
            </radialGradient>

            {/* Current active position Rudraksha bead */}
            <radialGradient id="rudraksha-active" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="38%" stopColor="#f59e0b" />
              <stop offset="78%" stopColor="#c2410c" />
              <stop offset="100%" stopColor="#7c2d12" />
            </radialGradient>

            {/* Larger crown Meru Rudraksha bead */}
            <radialGradient id="rudraksha-meru" cx="36%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="34%" stopColor="#d97706" />
              <stop offset="72%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#4a1d06" />
            </radialGradient>

            {/* Antique brass / temple gold for spacers & cradle */}
            <radialGradient id="mala-brass" cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>

            {/* Serene sandalwood-ivory center sanctuary medallion */}
            <radialGradient id="mala-center-sanctuary" cx="50%" cy="40%" r="68%">
              <stop offset="0%" stopColor="#fffdf9" />
              <stop offset="68%" stopColor="#fdf3e3" />
              <stop offset="100%" stopColor="#f6dfbf" />
            </radialGradient>

            {/* Subtle warm shadow beneath the strung Mala */}
            <radialGradient id="mala-ring-aura" cx="50%" cy="50%" r="50%">
              <stop offset="74%" stopColor="#b45309" stopOpacity="0" />
              <stop offset="86%" stopColor="#92400e" stopOpacity="0.1" />
              <stop offset="93%" stopColor="#7c2d12" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
            </radialGradient>

            {/* Lightweight reusable hand-carved Rudraksha Mukhi groove templates */}
            <g id="bead-remaining">
              <circle r={BEAD_BASE_RADIUS} fill="url(#rudraksha-remaining)" stroke="#2c160b" strokeWidth="0.45" />
              <path
                d="M-2.0 -2.85 Q-0.85 0 -1.95 2.85 M0.1 -3.6 Q0.5 0 0.1 3.6 M2.1 -2.7 Q0.9 0 2.0 2.75"
                stroke="#2c150a"
                strokeWidth="0.5"
                strokeLinecap="round"
                fill="none"
                opacity="0.72"
              />
              <circle cx="-1.25" cy="-1.4" r="0.88" fill="#d6b497" opacity="0.22" />
            </g>

            <g id="bead-completed">
              <circle r={BEAD_BASE_RADIUS + 0.1} fill="url(#rudraksha-completed)" stroke="#fde68a" strokeWidth="0.52" strokeOpacity="0.65" />
              <path
                d="M-2.0 -2.85 Q-0.85 0 -1.95 2.85 M0.1 -3.6 Q0.5 0 0.1 3.6 M2.1 -2.7 Q0.9 0 2.0 2.75"
                stroke="#5c1d07"
                strokeWidth="0.48"
                strokeLinecap="round"
                fill="none"
                opacity="0.68"
              />
              <circle cx="-1.3" cy="-1.45" r="1.05" fill="#fef3c7" opacity="0.45" />
            </g>
          </defs>

          {/* Quiet ambient grounding aura tracing the natural oval Mala */}
          <path d={AURA_PATH_D} fill="url(#mala-ring-aura)" />

          {/* Traditional braided crimson-saffron thread connecting all 108 beads */}
          <path
            d={THREAD_PATH_D}
            fill="none"
            stroke="#7c2d12"
            strokeWidth="3.1"
            opacity="0.9"
          />
          <path
            d={THREAD_PATH_D}
            fill="none"
            stroke="#ea580c"
            strokeWidth="1.05"
            strokeDasharray="3.4 2.9"
            opacity="0.55"
          />

          {/* Subtle golden progress line tucked just inside the oval Rudraksha strand */}
          <path
            d={INNER_TRACK_PATH_D}
            fill="none"
            stroke="#f3e2c7"
            strokeWidth="1.55"
          />
          {safeCount > 0 && (
            <path
              d={INNER_PROGRESS_PATH_D}
              fill="none"
              pathLength={MAX_JAPA_BEADS}
              stroke={showCelebration ? '#eab308' : '#d97706'}
              strokeWidth="2.05"
              strokeLinecap="round"
              strokeDasharray={MAX_JAPA_BEADS}
              strokeDashoffset={MAX_JAPA_BEADS - safeCount}
              className="transition-[stroke-dashoffset] duration-150"
            />
          )}

          {/* Serene Sandalwood-Ivory Center Medallion following the oval drape */}
          <path
            d={SANCTUARY_PATH_D}
            fill="url(#mala-center-sanctuary)"
            stroke={showCelebration ? '#eab308' : '#e4c79c'}
            strokeWidth="1.45"
            className="transition-colors duration-200 group-active:fill-[#fcebd1]"
          />
          <path
            d={SANCTUARY_RIM_PATH_D}
            fill="none"
            stroke="#d97706"
            strokeWidth="0.65"
            strokeOpacity="0.32"
          />

          {/* Traditional quarter-count subtle brass markers & quiet numerals (27, 54, 81) */}
          {QUARTER_MARKERS.map(({ mark, dotX, dotY, labelX, labelY }) => {
            const passed = safeCount >= mark;
            return (
              <g key={mark}>
                <circle
                  cx={dotX}
                  cy={dotY}
                  r={passed ? 2.3 : 1.85}
                  fill={passed ? '#f59e0b' : '#b45309'}
                  stroke="#fef3c7"
                  strokeWidth="0.5"
                  opacity={passed ? 1 : 0.65}
                />
                <text
                  x={labelX}
                  y={labelY + 3.1}
                  textAnchor="middle"
                  fontSize="9.2"
                  fontWeight={passed ? '700' : '500'}
                  fill={passed ? '#9a3412' : '#9c8369'}
                  className="tabular-nums"
                >
                  {mark}
                </text>
              </g>
            );
          })}

          {/* Subtle delicate halo cue on the very next remaining bead during active chanting */}
          {nextBead && (
            <circle
              cx={nextBead.x}
              cy={nextBead.y}
              r={BEAD_BASE_RADIUS + 2}
              fill="none"
              stroke="#d97706"
              strokeWidth="0.82"
              strokeOpacity="0.45"
              strokeDasharray="1.7 1.7"
            />
          )}

          {/* Render 108 Individual Hand-Carved Rudraksha Counting Beads (arc-length spaced) */}
          {MALA_BEADS.map(bead => {
            if (activeBead && bead.index === activeBead.index) return null;
            const isCompleted = bead.index <= safeCount;
            return (
              <use
                key={bead.index}
                href={isCompleted ? '#bead-completed' : '#bead-remaining'}
                transform={`translate(${bead.x} ${bead.y}) rotate(${bead.rotationDeg}) scale(${bead.scale})`}
              />
            );
          })}

          {/* Top Flanking Antique-Gold Spacer Beads */}
          {MERU_SPACERS.map(spacer => (
            <circle
              key={spacer.side}
              cx={spacer.x}
              cy={spacer.y}
              r="2.55"
              fill="url(#mala-brass)"
              stroke="#78350f"
              strokeWidth="0.45"
            />
          ))}

          {/* Sacred Traditional Meru Bead (Guru Bead) with Braided Knot & Silk Tassel */}
          <g>
            {showCelebration && (
              <circle
                cx={MERU_X}
                cy={MERU_Y}
                r="16.5"
                fill="#fde047"
                opacity="0.35"
                className="mala-meru-halo"
              />
            )}

            {/* Silk tassel fibers fanning gracefully above the knot */}
            {TASSEL_STRANDS.map(s => (
              <path
                key={s.id}
                d={`M${s.x1} ${s.y1} Q${s.cx} ${s.cy} ${s.x2} ${s.y2}`}
                stroke={s.stroke}
                strokeWidth="1.25"
                strokeLinecap="round"
                fill="none"
                opacity={s.opacity}
              />
            ))}

            {/* Small golden ferrule cap & red-saffron Brahma-knot */}
            <path
              d={`M${MERU_X - 5.2} ${MERU_Y - 12} Q${MERU_X} ${MERU_Y - 15.4} ${MERU_X + 5.2} ${MERU_Y - 12} L${MERU_X + 3.2} ${MERU_Y - 18.2} L${MERU_X - 3.2} ${MERU_Y - 18.2} Z`}
              fill="url(#mala-brass)"
              stroke="#78350f"
              strokeWidth="0.52"
            />
            <ellipse
              cx={MERU_X}
              cy={MERU_Y - 18.7}
              rx="4"
              ry="2.1"
              fill="#b91c1c"
              stroke="#fde68a"
              strokeWidth="0.42"
            />

            {/* Delicate brass lower collar cradling the Meru */}
            <path
              d={`M${MERU_X - 6.2} ${MERU_Y + 7.2} Q${MERU_X} ${MERU_Y + 11.4} ${MERU_X + 6.2} ${MERU_Y + 7.2}`}
              fill="none"
              stroke="#d97706"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Meru Bead body */}
            <circle
              cx={MERU_X}
              cy={MERU_Y}
              r="9.4"
              fill="url(#rudraksha-meru)"
              stroke={isMeruHighlighted ? '#fef08a' : '#d97706'}
              strokeWidth={isMeruHighlighted ? '1.8' : '1.05'}
            />
            {/* Hand-carved Mukhi grooves on the larger Meru bead */}
            <path
              d={`M${MERU_X - 4.6} ${MERU_Y - 6.5} Q${MERU_X - 2.1} ${MERU_Y} ${MERU_X - 4.3} ${MERU_Y + 6.7} M${MERU_X} ${MERU_Y - 8.2} Q${MERU_X + 0.75} ${MERU_Y} ${MERU_X} ${MERU_Y + 8.2} M${MERU_X + 4.7} ${MERU_Y - 6.4} Q${MERU_X + 2.2} ${MERU_Y} ${MERU_X + 4.5} ${MERU_Y + 6.5}`}
              stroke="#5c1d07"
              strokeWidth="0.82"
              strokeLinecap="round"
              fill="none"
              opacity="0.7"
            />
            <circle cx={MERU_X - 3} cy={MERU_Y - 3.4} r="2.1" fill="#fef3c7" opacity="0.4" />
          </g>

          {/* Subtle Meru micro-label tucked quietly inside the top arch */}
          <text
            x={MERU_X}
            y={MERU_Y + 41}
            textAnchor="middle"
            fontSize="9.3"
            fontWeight="600"
            fill="#9a6842"
            opacity="0.85"
          >
            {language === 'mr' ? 'मेरू' : 'Meru'}
          </text>

          {/* Active Current Position Bead rendered last (always crisp above neighbors) */}
          {activeBead && (
            <g transform={`translate(${activeBead.x} ${activeBead.y})`}>
              <g key={`active-${safeCount}`} className="mala-bead-settle">
                <circle r="8.8" fill="#fef08a" opacity="0.34" />
                <circle r="6.9" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
                <g transform={`rotate(${activeBead.rotationDeg})`}>
                  <circle r="5.7" fill="url(#rudraksha-active)" stroke="#fffbeb" strokeWidth="1" />
                  <path
                    d="M-2.8 -3.9 Q-1.1 0 -2.7 3.9 M0.18 -4.85 Q0.7 0 0.18 4.85 M2.9 -3.7 Q1.2 0 2.8 3.8"
                    stroke="#7c2d12"
                    strokeWidth="0.62"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.72"
                  />
                  <circle cx="-1.8" cy="-2.05" r="1.35" fill="#ffffff" opacity="0.58" />
                </g>
              </g>
            </g>
          )}
        </svg>

        {/* Accessible High-Contrast Central Sanctuary Readout */}
        <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-[6%]">
          <span className="text-[11px] sm:text-xs font-semibold text-orange-800/90 tracking-wide leading-none">
            {tapLabel}
          </span>
          <span className="text-[50px] sm:text-[62px] [@media(max-height:520px)]:text-[40px] font-black text-orange-950 my-1.5 leading-none tracking-tight tabular-nums">
            {safeCount}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-900/80 leading-none tabular-nums">
            <span>{targetLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{progressPercentage}%</span>
          </span>
        </span>
      </button>
    </div>
  );
};
