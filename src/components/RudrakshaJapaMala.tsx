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

// Refined natural oval geometry: slightly elongated like a traditional held Rudraksha prayer Mala
// Compact aspect ratio keeps mobile height nearly identical to the previous circular layout (+4px).
const VIEW_W = 340;
const VIEW_H = 398;
const CX = 170;
const CY = 212;
const RX = 132;
const RY = 154;
// Subtle organic gravity drape: gently narrower near the Meru crown, softly fuller below
const DRAPE_TAPER = 0.044;
const BEAD_BASE_RADIUS = 3.96;
// Reserve a clean sacred cradle at 12 o'clock (-90deg) for the Meru bead & antique-gold spacers
const MERU_GAP_HALF_DEG = 6.9;
const START_ANGLE = ((-90 + MERU_GAP_HALF_DEG) * Math.PI) / 180;
const END_ANGLE = ((270 - MERU_GAP_HALF_DEG) * Math.PI) / 180;

// Deterministic organic variation per bead (shape aspect + earthy brown tone tint)
interface MalaBeadPoint {
  index: number; // 1..108 clockwise starting just right of the Meru crown
  x: number;
  y: number;
  rotationDeg: number;
  scaleX: number;
  scaleY: number;
  tintColor: string;
  tintOpacity: number;
}

const EARTHY_REMAINING_TINTS = ['#2c1509', '#5a2d14', '#7a4526', '#3e1e0d', '#68381c'];
const EARTHY_COMPLETED_TINTS = ['#7c2d12', '#b45309', '#9a3412', '#d97706', '#5c1d07'];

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
const INNER_TRACK_PATH_D = buildClosedOffsetPath(-10.9, 88);
const INNER_PROGRESS_PATH_D = buildOpenOffsetPath(-10.9, 88);
const SANCTUARY_PATH_D = buildClosedOffsetPath(-20.5, 88);
const SANCTUARY_RIM_PATH_D = buildClosedOffsetPath(-26, 88);

// Precompute 108 uniformly arc-spaced bead positions with natural hand-strung organic variation
const MALA_BEADS: MalaBeadPoint[] = Array.from({ length: MAX_JAPA_BEADS }, (_, idx) => {
  const index = idx + 1;
  const targetS = (idx / (MAX_JAPA_BEADS - 1)) * TOTAL_BEAD_ARC;
  const sample = sampleAtArcLength(targetS);
  const naturalWave = Math.sin(index * 1.93) * 0.036 + Math.cos(index * 3.17) * 0.018;
  const ovalSquash = Math.sin(index * 4.31) * 0.042;
  const scaleX = round2(1 + naturalWave + ovalSquash);
  const scaleY = round2(1 + naturalWave - ovalSquash * 0.8);
  const tangentDeg = (Math.atan2(sample.ty, sample.tx) * 180) / Math.PI;
  const rotationDeg = round2(tangentDeg + Math.sin(index * 2.71) * 18);
  const tintIdx = Math.abs(Math.floor(Math.sin(index * 12.9898) * 43758.5453)) % EARTHY_REMAINING_TINTS.length;
  const tintOpacity = round2(0.08 + ((index * 37) % 10) * 0.016);
  return {
    index,
    x: round2(sample.x),
    y: round2(sample.y),
    rotationDeg,
    scaleX,
    scaleY,
    tintColor: EARTHY_REMAINING_TINTS[tintIdx],
    tintOpacity,
  };
});

// Subtle hand-tied thread knots seated between neighboring beads along the cord
const CORD_KNOTS = Array.from({ length: MAX_JAPA_BEADS - 1 }, (_, idx) => {
  if ((idx + 1) === 27 || (idx + 1) === 54 || (idx + 1) === 81) return null;
  const midS = ((idx + 0.5) / (MAX_JAPA_BEADS - 1)) * TOTAL_BEAD_ARC;
  const sample = sampleAtArcLength(midS);
  return { idx, x: round2(sample.x), y: round2(sample.y) };
}).filter((k): k is { idx: number; x: number; y: number } => k !== null);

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
    labelX: round2(sample.x + nx * 16.8),
    labelY: round2(sample.y + ny * 16.8),
  };
});

// Flanking tiny antique-gold spacer beads cradling the top Meru bead
const MERU_SPACERS = [-1, 1].map(side => {
  const angle = ((-90 + side * 3.9) * Math.PI) / 180;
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

// Naturally scalloped 5-mukhi Rudraksha seed contour (subtle lobes, not a flat plastic circle)
const RUDRAKSHA_SEED_PATH =
  'M0 -4.05 C1.35 -4.15 2.45 -3.62 3.18 -2.62 C3.95 -1.6 4.18 -0.45 3.92 0.72 C3.7 1.85 3.05 2.95 2.02 3.62 C0.95 4.22 -0.55 4.2 -1.78 3.72 C-2.95 3.2 -3.76 2.1 -3.98 0.88 C-4.22 -0.35 -3.96 -1.65 -3.12 -2.72 C-2.32 -3.68 -1.2 -3.98 0 -4.05 Z';

// Larger natural lobed contour for the sacred Meru (Guru) bead
const MERU_SEED_PATH =
  `M${MERU_X} ${MERU_Y - 10.2} ` +
  `C${MERU_X + 3.4} ${MERU_Y - 10.3} ${MERU_X + 6.4} ${MERU_Y - 8.5} ${MERU_X + 8.1} ${MERU_Y - 5.6} ` +
  `C${MERU_X + 9.7} ${MERU_Y - 2.9} ${MERU_X + 10.2} ${MERU_Y + 0.6} ${MERU_X + 9.2} ${MERU_Y + 3.9} ` +
  `C${MERU_X + 8.1} ${MERU_Y + 7.2} ${MERU_X + 5.2} ${MERU_Y + 9.4} ${MERU_X + 1.8} ${MERU_Y + 10.1} ` +
  `C${MERU_X - 1.7} ${MERU_Y + 10.5} ${MERU_X - 5.3} ${MERU_Y + 9.3} ${MERU_X - 7.9} ${MERU_Y + 6.6} ` +
  `C${MERU_X - 9.9} ${MERU_Y + 4.1} ${MERU_X - 10.2} ${MERU_Y + 0.4} ${MERU_X - 9.3} ${MERU_Y - 3.1} ` +
  `C${MERU_X - 8.3} ${MERU_Y - 6.6} ${MERU_X - 4.7} ${MERU_Y - 10.0} ${MERU_X} ${MERU_Y - 10.2} Z`;

// Full natural saffron-crimson cotton-silk tassel fanning organically above the Brahma-knot
const TASSEL_STRANDS = [
  -11.2, -9.6, -8.1, -6.5, -5.0, -3.5, -2.1, -0.7, 0.7, 2.1, 3.6, 5.1, 6.7, 8.2, 9.7, 11.3,
].map((spread, i) => {
  const wave = i % 2 === 0 ? 1.1 : -0.9;
  const heightBoost = Math.cos((spread / 12) * Math.PI * 0.46) * 4.5 + (i % 3 === 0 ? 1.4 : 0);
  const colors = ['#991b1b', '#b91c1c', '#c2410c', '#dc2626', '#9a3412', '#ea580c'];
  return {
    id: i,
    x1: round2(MERU_X + spread * 0.24),
    y1: round2(MERU_Y - 19.2),
    cx: round2(MERU_X + spread * 0.62 + wave),
    cy: round2(MERU_Y - 28.5 - heightBoost * 0.25),
    x2: round2(MERU_X + spread * 1.12),
    y2: round2(MERU_Y - 35.5 - heightBoost),
    stroke: colors[i % colors.length],
    width: i % 3 === 0 ? 1.35 : 1.05,
    opacity: i % 2 === 0 ? 0.92 : 0.78,
  };
});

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
  const justCompletedBead = safeCount > 1 ? MALA_BEADS[safeCount - 2] : null;
  const nextBead = safeCount > 0 && safeCount < MAX_JAPA_BEADS ? MALA_BEADS[safeCount] : null;

  const ariaLabel =
    language === 'mr'
      ? `नामस्मरण करा, सद्य संख्या ${safeCount} पैकी १०८`
      : `Sacred chanting bead, ${safeCount} of 108`;

  return (
    <div className="relative mx-auto w-full max-w-[278px] sm:max-w-[318px] lg:max-w-[340px] [@media(max-height:520px)]:max-w-[214px] select-none">
      {/* Subtle devotional oval warmth ripple on each chant (GPU transform/opacity only, never blocks taps) */}
      {beadPulseCount > 0 && (
        <span
          key={beadPulseCount}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[12%] top-[16.5%] bottom-[11.5%] rounded-[48%/50%] border border-amber-500/55 mala-ring-ripple"
        />
      )}

      {/* Calm single-pass radiance ring on completing 108 chants */}
      {showCelebration && (
        <span
          key={`complete-${beadPulseCount}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[10%] top-[14.5%] bottom-[10%] rounded-[48%/50%] border-2 border-amber-400/75 mala-completion-wave"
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
            {/* Remaining natural unpolished dried Rudraksha seed (warm raw umber/chestnut) */}
            <radialGradient id="rudraksha-remaining" cx="34%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#9c6a47" />
              <stop offset="38%" stopColor="#704024" />
              <stop offset="76%" stopColor="#462411" />
              <stop offset="100%" stopColor="#261208" />
            </radialGradient>

            {/* Completed oil-consecrated luminous Rudraksha bead (deep aged amber-sienna, never plastic) */}
            <radialGradient id="rudraksha-completed" cx="33%" cy="29%" r="72%">
              <stop offset="0%" stopColor="#f5c06c" />
              <stop offset="30%" stopColor="#c97222" />
              <stop offset="70%" stopColor="#8c3310" />
              <stop offset="100%" stopColor="#4d1806" />
            </radialGradient>

            {/* Current active position Rudraksha bead */}
            <radialGradient id="rudraksha-active" cx="34%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="34%" stopColor="#eb9222" />
              <stop offset="74%" stopColor="#b03a10" />
              <stop offset="100%" stopColor="#692008" />
            </radialGradient>

            {/* Larger crown Meru Rudraksha bead (venerated golden-sienna seed) */}
            <radialGradient id="rudraksha-meru" cx="34%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#f7cf86" />
              <stop offset="30%" stopColor="#c76e1a" />
              <stop offset="68%" stopColor="#853a0c" />
              <stop offset="100%" stopColor="#401805" />
            </radialGradient>

            {/* Antique brass / temple gold for spacers & cap */}
            <radialGradient id="mala-brass" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="42%" stopColor="#d9931c" />
              <stop offset="100%" stopColor="#7c4209" />
            </radialGradient>

            {/* Serene sandalwood-ivory center sanctuary medallion */}
            <radialGradient id="mala-center-sanctuary" cx="50%" cy="38%" r="68%">
              <stop offset="0%" stopColor="#fffdf9" />
              <stop offset="68%" stopColor="#fdf2e0" />
              <stop offset="100%" stopColor="#f3dab4" />
            </radialGradient>

            {/* Subtle warm shadow beneath the strung Mala */}
            <radialGradient id="mala-ring-aura" cx="50%" cy="51%" r="50%">
              <stop offset="74%" stopColor="#7c2d12" stopOpacity="0" />
              <stop offset="86%" stopColor="#78350f" stopOpacity="0.12" />
              <stop offset="93%" stopColor="#4a1d06" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#4a1d06" stopOpacity="0" />
            </radialGradient>

            {/* Hand-carved natural 5-Mukhi Rudraksha bead template (remaining) */}
            <g id="bead-remaining">
              <path d={RUDRAKSHA_SEED_PATH} fill="url(#rudraksha-remaining)" stroke="#241108" strokeWidth="0.46" />
              {/* Deep natural Mukhi furrows */}
              <path
                d="M-2.6 -2.2 Q-1.55 0 -2.5 2.25 M-1.15 -3.45 Q-0.35 0 -1.05 3.4 M0.25 -3.75 Q0.82 0 0.25 3.72 M1.72 -3.15 Q1.05 0 1.65 3.12 M2.95 -1.9 Q1.95 0 2.82 1.98"
                stroke="#220f07"
                strokeWidth="0.48"
                strokeLinecap="round"
                fill="none"
                opacity="0.78"
              />
              {/* Subtle raised natural ridge highlights catching warm overhead light */}
              <path
                d="M-1.75 -2.6 Q-0.95 0 -1.65 2.55 M-0.35 -3.2 Q0.2 0 -0.35 3.1 M1.05 -3.0 Q0.6 0 0.98 2.9"
                stroke="#c28e67"
                strokeWidth="0.28"
                strokeLinecap="round"
                fill="none"
                opacity="0.32"
              />
              {/* Subtle natural woody pore speckles */}
              <circle cx="-1.35" cy="-1.5" r="0.72" fill="#e2be9e" opacity="0.22" />
              <circle cx="1.25" cy="1.15" r="0.28" fill="#1e0d06" opacity="0.45" />
              <circle cx="-0.4" cy="1.8" r="0.24" fill="#1e0d06" opacity="0.38" />
            </g>

            {/* Hand-carved oil-consecrated 5-Mukhi Rudraksha bead template (completed) */}
            <g id="bead-completed">
              <path
                d={RUDRAKSHA_SEED_PATH}
                fill="url(#rudraksha-completed)"
                stroke="#f5d190"
                strokeWidth="0.45"
                strokeOpacity="0.62"
              />
              {/* Carved Mukhi furrows softened with warm oil patina */}
              <path
                d="M-2.6 -2.2 Q-1.55 0 -2.5 2.25 M-1.15 -3.45 Q-0.35 0 -1.05 3.4 M0.25 -3.75 Q0.82 0 0.25 3.72 M1.72 -3.15 Q1.05 0 1.65 3.12 M2.95 -1.9 Q1.95 0 2.82 1.98"
                stroke="#4d1806"
                strokeWidth="0.46"
                strokeLinecap="round"
                fill="none"
                opacity="0.72"
              />
              {/* Warm brassy oil-rubbed ridge highlights */}
              <path
                d="M-1.75 -2.6 Q-0.95 0 -1.65 2.55 M-0.35 -3.2 Q0.2 0 -0.35 3.1 M1.05 -3.0 Q0.6 0 0.98 2.9"
                stroke="#fde68a"
                strokeWidth="0.3"
                strokeLinecap="round"
                fill="none"
                opacity="0.42"
              />
              <circle cx="-1.35" cy="-1.55" r="0.92" fill="#fef3c7" opacity="0.42" />
            </g>
          </defs>

          {/* Quiet ambient grounding aura tracing the natural oval Mala */}
          <path d={AURA_PATH_D} fill="url(#mala-ring-aura)" />

          {/* Traditional twisted crimson-maroon cotton-silk thread connecting all 108 beads */}
          <path d={THREAD_PATH_D} fill="none" stroke="#5c1710" strokeWidth="3.2" opacity="0.94" />
          <path
            d={THREAD_PATH_D}
            fill="none"
            stroke="#c2410c"
            strokeWidth="1.25"
            strokeDasharray="3.2 2.8"
            opacity="0.68"
          />
          <path
            d={THREAD_PATH_D}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="0.45"
            strokeDasharray="1.8 4.2"
            opacity="0.45"
          />

          {/* Subtle hand-tied cord knots nestled between beads */}
          {CORD_KNOTS.map(knot => (
            <circle
              key={knot.idx}
              cx={knot.x}
              cy={knot.y}
              r="0.88"
              fill="#7c1d12"
              opacity="0.65"
            />
          ))}

          {/* Subtle golden progress line tucked just inside the oval Rudraksha strand */}
          <path d={INNER_TRACK_PATH_D} fill="none" stroke="#f0dcc0" strokeWidth="1.5" />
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
              className="transition-[stroke-dashoffset] duration-[180ms] ease-out"
            />
          )}

          {/* Serene Sandalwood-Ivory Center Medallion following the oval drape */}
          <path
            d={SANCTUARY_PATH_D}
            fill="url(#mala-center-sanctuary)"
            stroke={showCelebration ? '#eab308' : '#dfbe8f'}
            strokeWidth="1.45"
            className="transition-colors duration-200 group-active:fill-[#fcebd1]"
          />
          <path
            d={SANCTUARY_RIM_PATH_D}
            fill="none"
            stroke="#b45309"
            strokeWidth="0.65"
            strokeOpacity="0.28"
          />

          {/* Traditional quarter-count subtle brass markers & quiet numerals (27, 54, 81) */}
          {QUARTER_MARKERS.map(({ mark, dotX, dotY, labelX, labelY }) => {
            const passed = safeCount >= mark;
            return (
              <g key={mark}>
                <circle
                  cx={dotX}
                  cy={dotY}
                  r={passed ? 2.45 : 1.95}
                  fill={passed ? '#f59e0b' : '#b45309'}
                  stroke="#fef3c7"
                  strokeWidth="0.55"
                  opacity={passed ? 1 : 0.72}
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

          {/* Subtle delicate breathing halo cue on the very next remaining bead during active chanting */}
          {nextBead && (
            <circle
              cx={nextBead.x}
              cy={nextBead.y}
              r={BEAD_BASE_RADIUS + 2.05}
              fill="none"
              stroke="#d97706"
              strokeWidth="0.88"
              strokeDasharray="1.8 1.6"
              className="mala-next-cue"
            />
          )}

          {/* Render 108 Individual Hand-Carved Rudraksha Counting Beads (arc-length spaced + natural tone variance) */}
          {MALA_BEADS.map(bead => {
            if (activeBead && bead.index === activeBead.index) return null;
            const isCompleted = bead.index <= safeCount;
            const toneColor = isCompleted
              ? EARTHY_COMPLETED_TINTS[bead.index % EARTHY_COMPLETED_TINTS.length]
              : bead.tintColor;
            return (
              <g
                key={bead.index}
                transform={`translate(${bead.x} ${bead.y}) rotate(${bead.rotationDeg}) scale(${bead.scaleX} ${bead.scaleY})`}
              >
                <use href={isCompleted ? '#bead-completed' : '#bead-remaining'} />
                <circle r={BEAD_BASE_RADIUS - 0.55} fill={toneColor} opacity={bead.tintOpacity} />
              </g>
            );
          })}

          {/* Warm settle glow on the bead that just transitioned from active to completed */}
          {justCompletedBead && beadPulseCount > 0 && (
            <circle
              key={`settled-${safeCount}-${beadPulseCount}`}
              cx={justCompletedBead.x}
              cy={justCompletedBead.y}
              r={BEAD_BASE_RADIUS + 1.85}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.2"
              className="mala-completed-glow pointer-events-none"
            />
          )}

          {/* Top Flanking Antique-Gold Spacer Beads with subtle dark inner collar */}
          {MERU_SPACERS.map(spacer => (
            <g key={spacer.side}>
              <circle
                cx={spacer.x}
                cy={spacer.y}
                r="2.65"
                fill="url(#mala-brass)"
                stroke="#6b3408"
                strokeWidth="0.48"
              />
              <circle cx={spacer.x - 0.75} cy={spacer.y - 0.85} r="0.68" fill="#fef9c3" opacity="0.55" />
            </g>
          ))}

          {/* Sacred Traditional Meru Bead (Guru Bead) with Brahma-Knot & Natural Cotton-Silk Tassel */}
          <g>
            {showCelebration && (
              <circle
                cx={MERU_X}
                cy={MERU_Y}
                r="17"
                fill="#fde047"
                opacity="0.35"
                className="mala-meru-halo"
              />
            )}

            {/* Full saffron-crimson cotton-silk tassel fibers fanning above the knot */}
            {TASSEL_STRANDS.map(s => (
              <path
                key={s.id}
                d={`M${s.x1} ${s.y1} Q${s.cx} ${s.cy} ${s.x2} ${s.y2}`}
                stroke={s.stroke}
                strokeWidth={s.width}
                strokeLinecap="round"
                fill="none"
                opacity={s.opacity}
              />
            ))}

            {/* Brass ferrule cap cradling the braided tassel */}
            <path
              d={`M${MERU_X - 5.4} ${MERU_Y - 11.4} Q${MERU_X} ${MERU_Y - 15.1} ${MERU_X + 5.4} ${MERU_Y - 11.4} L${MERU_X + 3.6} ${MERU_Y - 18} L${MERU_X - 3.6} ${MERU_Y - 18} Z`}
              fill="url(#mala-brass)"
              stroke="#6b3408"
              strokeWidth="0.55"
            />
            <path
              d={`M${MERU_X - 3.4} ${MERU_Y - 14.9} L${MERU_X + 3.4} ${MERU_Y - 14.9}`}
              stroke="#fef3c7"
              strokeWidth="0.5"
              opacity="0.45"
            />

            {/* Multi-wrap red-saffron Brahma-knot collar */}
            <ellipse
              cx={MERU_X}
              cy={MERU_Y - 18.6}
              rx="4.4"
              ry="2.25"
              fill="#991b1b"
              stroke="#f59e0b"
              strokeWidth="0.42"
            />
            <path
              d={`M${MERU_X - 4.1} ${MERU_Y - 19.3} Q${MERU_X} ${MERU_Y - 17.8} ${MERU_X + 4.1} ${MERU_Y - 19.3}`}
              stroke="#fde68a"
              strokeWidth="0.5"
              fill="none"
              opacity="0.72"
            />
            <path
              d={`M${MERU_X - 3.6} ${MERU_Y - 17.6} Q${MERU_X} ${MERU_Y - 16.4} ${MERU_X + 3.6} ${MERU_Y - 17.6}`}
              stroke="#7f1d1d"
              strokeWidth="0.6"
              fill="none"
              opacity="0.85"
            />

            {/* Delicate brass lower collar cradling the Meru */}
            <path
              d={`M${MERU_X - 6.6} ${MERU_Y + 7.2} Q${MERU_X} ${MERU_Y + 11.8} ${MERU_X + 6.6} ${MERU_Y + 7.2}`}
              fill="none"
              stroke="#b45309"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d={`M${MERU_X - 5.6} ${MERU_Y + 7.7} Q${MERU_X} ${MERU_Y + 10.9} ${MERU_X + 5.6} ${MERU_Y + 7.7}`}
              fill="none"
              stroke="#fcd34d"
              strokeWidth="0.65"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Sculpted lobed Meru Bead body */}
            <path
              d={MERU_SEED_PATH}
              fill="url(#rudraksha-meru)"
              stroke={isMeruHighlighted ? '#fef08a' : '#c76e1a'}
              strokeWidth={isMeruHighlighted ? '1.8' : '1.05'}
            />
            {/* Deep hand-carved Mukhi grooves & warm ridges on the Meru bead */}
            <path
              d={
                `M${MERU_X - 6.4} ${MERU_Y - 4.8} Q${MERU_X - 4.1} ${MERU_Y} ${MERU_X - 6.1} ${MERU_Y + 5.2} ` +
                `M${MERU_X - 3.3} ${MERU_Y - 7.8} Q${MERU_X - 1.5} ${MERU_Y} ${MERU_X - 3.1} ${MERU_Y + 7.9} ` +
                `M${MERU_X + 0.1} ${MERU_Y - 9.0} Q${MERU_X + 0.9} ${MERU_Y} ${MERU_X + 0.1} ${MERU_Y + 8.9} ` +
                `M${MERU_X + 3.4} ${MERU_Y - 7.6} Q${MERU_X + 1.8} ${MERU_Y} ${MERU_X + 3.2} ${MERU_Y + 7.7} ` +
                `M${MERU_X + 6.4} ${MERU_Y - 4.7} Q${MERU_X + 4.2} ${MERU_Y} ${MERU_X + 6.0} ${MERU_Y + 5.1}`
              }
              stroke="#461805"
              strokeWidth="0.78"
              strokeLinecap="round"
              fill="none"
              opacity="0.76"
            />
            <path
              d={
                `M${MERU_X - 1.7} ${MERU_Y - 8.1} Q${MERU_X - 0.5} ${MERU_Y} ${MERU_X - 1.5} ${MERU_Y + 7.8} ` +
                `M${MERU_X + 1.7} ${MERU_Y - 8.0} Q${MERU_X + 1.0} ${MERU_Y} ${MERU_X + 1.6} ${MERU_Y + 7.6}`
              }
              stroke="#fcd34d"
              strokeWidth="0.45"
              strokeLinecap="round"
              fill="none"
              opacity="0.34"
            />
            <circle cx={MERU_X - 3.1} cy={MERU_Y - 3.6} r="1.95" fill="#fef3c7" opacity="0.38" />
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
                <circle r="9" fill="#fde68a" opacity="0.32" />
                <circle r="7.0" fill="none" stroke="#d97706" strokeWidth="1.25" />
                <g transform={`rotate(${activeBead.rotationDeg}) scale(1.45)`}>
                  <path
                    d={RUDRAKSHA_SEED_PATH}
                    fill="url(#rudraksha-active)"
                    stroke="#fffbeb"
                    strokeWidth="0.72"
                  />
                  <path
                    d="M-2.6 -2.2 Q-1.55 0 -2.5 2.25 M-1.15 -3.45 Q-0.35 0 -1.05 3.4 M0.25 -3.75 Q0.82 0 0.25 3.72 M1.72 -3.15 Q1.05 0 1.65 3.12 M2.95 -1.9 Q1.95 0 2.82 1.98"
                    stroke="#692008"
                    strokeWidth="0.46"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.76"
                  />
                  <path
                    d="M-1.5 -2.6 Q-0.8 0 -1.4 2.5 M0.9 -2.9 Q0.5 0 0.85 2.8"
                    stroke="#fef3c7"
                    strokeWidth="0.28"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.52"
                  />
                  <circle cx="-1.35" cy="-1.5" r="0.88" fill="#ffffff" opacity="0.55" />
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
          <span
            key={beadPulseCount > 0 ? `count-${beadPulseCount}` : 'count-init'}
            className={`text-[50px] sm:text-[62px] [@media(max-height:520px)]:text-[40px] font-black text-orange-950 my-1.5 leading-none tracking-tight tabular-nums ${
              beadPulseCount > 0 ? 'mala-count-tick' : ''
            }`}
          >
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
