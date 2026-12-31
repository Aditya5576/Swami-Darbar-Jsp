import {
  DARBAR_ACK_CONSTANTS,
  DONATION_SWAMI_PORTRAIT_URL,
  DONATION_SWAMI_WATERMARK_URL,
} from '../data/kendraData';
import {
  amountToEnglishWords,
  amountToMarathiWords,
  formatIndianCurrency,
  formatIstTimestamp,
  generateLocalAcknowledgementId,
} from './currencyWords';
import { sanitizeUntrustedText } from './donationOcrParser';
import {
  commitDonationAckAtomic,
  peekNextDonationAckNumber,
  releaseDonationAckAtomic,
  reserveDonationAckAtomic,
} from './donationAckNumber';

export interface DonationAcknowledgementPayload {
  donorName: string;
  city: string;
  amount: number;
  upiRef: string;
  paymentDate?: string;
  paymentTime?: string;
  paymentDateTime: string | null;
  ackNumber?: string;
  ackId?: string;
  generatedAtIst?: string;
  isTestSample: boolean;
  beneficiaryUnverified?: boolean;
}

export interface GeneratedPdfResult {
  blob: Blob;
  previewBlob: Blob;
  filename: string;
  ackNumber: string;
  ackId: string;
  generatedAtIst: string;
  isProvisionalLocalSequence: true;
  beneficiaryUnverified: boolean;
}

const CANVAS_W = 2400;
const CANVAS_H = 1600;
const FONT_STACK = "'Poppins', 'Baloo 2', 'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif";

async function loadImageStrict(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'sync';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Failed to load receipt asset: ${src}`));
    img.src = src;
  });
  if (typeof img.decode === 'function') {
    await img.decode();
  }
  return img;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function traceSwamiArchPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const cx = x + w / 2;
  ctx.beginPath();
  ctx.moveTo(x + 26, y + h);
  ctx.lineTo(x + 26, y + 215);
  ctx.quadraticCurveTo(x + 26, y + 148, x + 98, y + 132);
  ctx.quadraticCurveTo(x + 138, y + 66, x + 225, y + 54);
  ctx.quadraticCurveTo(cx - 52, y + 40, cx, y);
  ctx.quadraticCurveTo(cx + 52, y + 40, x + w - 225, y + 54);
  ctx.quadraticCurveTo(x + w - 138, y + 66, x + w - 98, y + 132);
  ctx.quadraticCurveTo(x + w - 26, y + 148, x + w - 26, y + 215);
  ctx.lineTo(x + w - 26, y + h);
  ctx.closePath();
}

function drawCornerFlourish(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scaleX: number,
  scaleY: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, scaleY);

  // Maroon quadrant fan
  const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, 210);
  grad.addColorStop(0, '#4a0d10');
  grad.addColorStop(0.7, '#761419');
  grad.addColorStop(1, '#9b2c1d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(205, 0);
  ctx.quadraticCurveTo(160, 72, 108, 108);
  ctx.quadraticCurveTo(72, 160, 0, 205);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#d99a2b';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Golden inner lotus filigree curves
  ctx.strokeStyle = '#f8d986';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.quadraticCurveTo(96, 18, 152, 24);
  ctx.moveTo(22, 22);
  ctx.quadraticCurveTo(18, 96, 24, 152);
  ctx.moveTo(26, 26);
  ctx.quadraticCurveTo(90, 56, 114, 114);
  ctx.quadraticCurveTo(56, 90, 26, 26);
  ctx.stroke();

  // Gold floral petals
  ctx.fillStyle = '#f3c65e';
  const petals = [
    [52, 52, 0.78],
    [104, 34, 0.15],
    [34, 104, 1.35],
    [82, 82, 0.78],
  ];
  for (const [px, py, rot] of petals) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#fff5cf';
  ctx.beginPath();
  ctx.arc(38, 38, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHangingBell(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = '#b47c18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 66);
  ctx.stroke();

  const bellGrad = ctx.createLinearGradient(x - 30, y + 70, x + 30, y + 140);
  bellGrad.addColorStop(0, '#9e6212');
  bellGrad.addColorStop(0.35, '#fbe088');
  bellGrad.addColorStop(0.65, '#c9881c');
  bellGrad.addColorStop(1, '#7a4508');

  // Bell dome
  ctx.fillStyle = bellGrad;
  ctx.beginPath();
  ctx.arc(x, y + 76, 12, Math.PI, 0);
  ctx.lineTo(x + 28, y + 126);
  ctx.quadraticCurveTo(x + 36, y + 138, x + 40, y + 142);
  ctx.lineTo(x - 40, y + 142);
  ctx.quadraticCurveTo(x - 36, y + 138, x - 28, y + 126);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6c3c05';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bell clapper
  ctx.fillStyle = '#8b4e0b';
  ctx.beginPath();
  ctx.arc(x, y + 148, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLotusIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const petalGrad = ctx.createLinearGradient(0, -34, 0, 26);
  petalGrad.addColorStop(0, '#f9c74f');
  petalGrad.addColorStop(1, '#c86f0c');
  ctx.fillStyle = petalGrad;

  const angles = [-0.95, -0.52, -0.18, 0.18, 0.52, 0.95];
  for (const ang of angles) {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.quadraticCurveTo(-12, -4, 0, -28);
    ctx.quadraticCurveTo(12, -4, 0, 18);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(-14, -8, 0, -36);
  ctx.quadraticCurveTo(14, -8, 0, 18);
  ctx.fill();
  ctx.restore();
}

function drawDiya(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft flame glow
  const glow = ctx.createRadialGradient(0, -48, 6, 0, -48, 80);
  glow.addColorStop(0, 'rgba(255, 224, 120, 0.72)');
  glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.25)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -48, 80, 0, Math.PI * 2);
  ctx.fill();

  // Flame
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(22, -40, 0, -14);
  ctx.quadraticCurveTo(-22, -40, 0, -78);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.quadraticCurveTo(10, -36, 0, -20);
  ctx.quadraticCurveTo(-10, -36, 0, -60);
  ctx.fill();

  // Oil bowl
  const bowlGrad = ctx.createLinearGradient(-56, -8, 56, 34);
  bowlGrad.addColorStop(0, '#9a3412');
  bowlGrad.addColorStop(0.5, '#d97706');
  bowlGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = bowlGrad;
  ctx.beginPath();
  ctx.moveTo(-56, -6);
  ctx.quadraticCurveTo(0, -16, 56, -6);
  ctx.quadraticCurveTo(42, 34, 0, 34);
  ctx.quadraticCurveTo(-42, 34, -56, -6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Small hibiscus accent beside diya
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(54, 16, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(54, 16, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTempleSilhouette(ctx: CanvasRenderingContext2D, cx: number, baseY: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(180, 128, 56, 0.22)';
  ctx.strokeStyle = 'rgba(161, 108, 38, 0.34)';
  ctx.lineWidth = 2;

  // Base platform
  ctx.fillRect(cx - 245, baseY - 26, 490, 26);
  // Central hall
  ctx.fillRect(cx - 195, baseY - 90, 390, 64);
  // Side domes
  for (const dx of [-135, 135]) {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY - 90, 36, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + dx, baseY - 126);
    ctx.lineTo(cx + dx, baseY - 154);
    ctx.stroke();
  }
  // Main central shikhara
  ctx.beginPath();
  ctx.moveTo(cx - 64, baseY - 90);
  ctx.quadraticCurveTo(cx - 42, baseY - 178, cx, baseY - 220);
  ctx.quadraticCurveTo(cx + 42, baseY - 178, cx + 64, baseY - 90);
  ctx.closePath();
  ctx.fill();

  // Saffron dhwaj flag on top
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 220);
  ctx.lineTo(cx, baseY - 262);
  ctx.stroke();
  ctx.fillStyle = 'rgba(234, 88, 12, 0.55)';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 260);
  ctx.lineTo(cx + 42, baseY - 248);
  ctx.lineTo(cx, baseY - 236);
  ctx.closePath();
  ctx.fill();

  // Pillars / arches
  ctx.fillStyle = 'rgba(255, 248, 232, 0.58)';
  for (const px of [-152, -102, -52, 0, 52, 102, 152]) {
    drawRoundedRect(ctx, cx + px - 12, baseY - 68, 24, 42, 12);
    ctx.fill();
  }
  ctx.restore();
}

type RowIconKind = 'donor' | 'city' | 'amount' | 'words' | 'date' | 'utr' | 'generated';

function drawRowIcon(ctx: CanvasRenderingContext2D, kind: RowIconKind, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#7c171b';
  ctx.strokeStyle = '#7c171b';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'donor') {
    ctx.beginPath();
    ctx.arc(0, -8, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, 16);
    ctx.quadraticCurveTo(-15, 2, 0, 2);
    ctx.quadraticCurveTo(15, 2, 15, 16);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'city') {
    ctx.beginPath();
    ctx.moveTo(0, 17);
    ctx.bezierCurveTo(-15, 3, -15, -14, 0, -16);
    ctx.bezierCurveTo(15, -14, 15, 3, 0, 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(0, -4, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'amount') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 34px ${FONT_STACK}`;
    ctx.fillText('₹', 0, 2);
  } else if (kind === 'words') {
    drawRoundedRect(ctx, -12, -15, 24, 30, 4);
    ctx.stroke();
    for (const ly of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(-7, ly);
      ctx.lineTo(7, ly);
      ctx.stroke();
    }
  } else if (kind === 'date') {
    drawRoundedRect(ctx, -14, -12, 28, 26, 4);
    ctx.stroke();
    ctx.fillRect(-14, -12, 28, 9);
    ctx.beginPath();
    ctx.moveTo(-7, -17);
    ctx.lineTo(-7, -11);
    ctx.moveTo(7, -17);
    ctx.lineTo(7, -11);
    ctx.stroke();
    for (const [dx, dy] of [[-6, 3], [0, 3], [6, 3], [-6, 9], [0, 9]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'utr') {
    drawRoundedRect(ctx, -17, -12, 34, 24, 6);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 13px ${FONT_STACK}`;
    ctx.fillText('UTR', 0, 1);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 1);
    ctx.lineTo(6, 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGoldSideFlourish(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.strokeStyle = '#d49424';
  ctx.fillStyle = '#e6b13c';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  // Center diamond + extending scrolls matching template filigree
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, -7);
  ctx.lineTo(28, 0);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.bezierCurveTo(46, -24, 72, -22, 66, -4);
  ctx.bezierCurveTo(60, 8, 48, 2, 54, -8);
  ctx.moveTo(28, 0);
  ctx.bezierCurveTo(46, 24, 72, 22, 66, 4);
  ctx.bezierCurveTo(60, -8, 48, -2, 54, 8);
  ctx.moveTo(64, 0);
  ctx.lineTo(86, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(92, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPhoneBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#f8d57e';
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6f1114';
  ctx.fillStyle = '#6f1114';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.rotate(-0.15);
  ctx.beginPath();
  ctx.moveTo(-7, -9);
  ctx.quadraticCurveTo(-11, 2, 2, 10);
  ctx.lineTo(8, 7);
  ctx.lineTo(4, 2);
  ctx.quadraticCurveTo(-2, 1, -2, -4);
  ctx.lineTo(-3, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawInfoCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#7c171b';
  ctx.fillStyle = '#7c171b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 22px Georgia, serif`;
  ctx.fillText('i', 0, 1);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['—'];

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const attempt = current ? `${current} ${word}` : word;
    if (ctx.measureText(attempt).width <= maxWidth) {
      current = attempt;
    } else {
      if (current) lines.push(current);
      if (lines.length === maxLines - 1) {
        current = word;
        break;
      }
      current = word;
    }
  }
  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      lines[maxLines - 1] = `${lines[maxLines - 1]} ${current}`;
    }
  }

  // Safely truncate final line with ellipsis only if single token exceeds box
  const lastIdx = lines.length - 1;
  if (lastIdx >= 0 && ctx.measureText(lines[lastIdx]).width > maxWidth) {
    let trimmed = lines[lastIdx];
    while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    lines[lastIdx] = `${trimmed}…`;
  }
  return lines;
}

/**
 * Creates a transient offscreen canvas where the original Swami Samarth watermark JPEG
 * is softly feathered along an elliptical radial alpha mask so it blends seamlessly
 * into the warm cream parchment card with ZERO visible rectangular edges.
 */
function buildFeatheredWatermarkCanvas(watermarkImg: HTMLImageElement, targetW: number, targetH: number): HTMLCanvasElement {
  const w = Math.max(1, Math.round(targetW));
  const h = Math.max(1, Math.round(targetH));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return off;

  octx.drawImage(watermarkImg, 0, 0, w, h);

  // Softly fade near-white/outer cream background pixels & feather edges smoothly to 0 alpha
  try {
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const cx = w / 2;
    const cy = h * 0.48;
    const rx = w * 0.46;
    const ry = h * 0.47;

    for (let y = 0; y < h; y++) {
      const ny = (y - cy) / ry;
      for (let x = 0; x < w; x++) {
        const nx = (x - cx) / rx;
        const dist = Math.sqrt(nx * nx + ny * ny);
        const idx = (y * w + x) * 4;

        // Smooth cubic edge feather from dist 0.58 -> 0.98
        let mask = 1;
        if (dist >= 0.98) {
          mask = 0;
        } else if (dist > 0.58) {
          const t = (dist - 0.58) / 0.40;
          mask = 1 - t * t * (3 - 2 * t);
        }

        // Convert bright background pixels to warm transparent parchment so multiply leaves zero box tint
        const luma = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
        const lumaFade = luma > 238 ? 0 : luma > 195 ? (238 - luma) / 43 : 1;

        d[idx + 3] = Math.round(255 * mask * lumaFade);
      }
    }
    octx.putImageData(imgData, 0, 0);
  } catch {
    // Fallback elliptical destination-in feather if pixel readback is blocked
    octx.globalCompositeOperation = 'destination-in';
    const grad = octx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.18, w / 2, h * 0.48, Math.max(w, h) * 0.48);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.68, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, w, h);
    octx.globalCompositeOperation = 'source-over';
  }
  return off;
}

/**
 * Draws the exact owner-approved maroon/cream/gold Donation Acknowledgement layout
 * onto a high-DPI HTML5 canvas using native browser Devanagari shaping + original unedited Swami photo.
 */
export async function renderDonationAcknowledgementCanvas(
  payload: DonationAcknowledgementPayload,
  options: {
    portraitSrc?: string;
    watermarkSrc?: string;
  } = {}
): Promise<{ canvas: HTMLCanvasElement; ackNumber: string; ackId: string; generatedAtIst: string }> {
  // Defense-in-depth: refuse to render an incomplete acknowledgement missing any essential field
  const safeAmount = Number(payload.amount);
  const safeUpiRef = sanitizeUntrustedText(payload.upiRef, 40);
  const safePaymentDateTime = payload.paymentDateTime
    ? sanitizeUntrustedText(payload.paymentDateTime, 64)
    : payload.paymentDate && payload.paymentTime
      ? sanitizeUntrustedText(`${payload.paymentDate}, ${payload.paymentTime}`, 64)
      : '';
  if (!Number.isFinite(safeAmount) || safeAmount <= 0 || safeUpiRef.length < 8 || !safePaymentDateTime) {
    throw new Error('Cannot generate acknowledgement: missing essential payment details.');
  }

  // Compute provisional DDMMYY-NNNN number strictly from validated OCR payment date (no write yet!)
  const ackNumber =
    payload.ackNumber?.trim() ||
    peekNextDonationAckNumber(payload.paymentDate, safePaymentDateTime).ackNumber;

  if (document.fonts && typeof document.fonts.ready !== 'undefined') {
    await document.fonts.ready;
  }

  const [portraitImg, watermarkImg] = await Promise.all([
    loadImageStrict(options.portraitSrc ?? DONATION_SWAMI_PORTRAIT_URL),
    loadImageStrict(options.watermarkSrc ?? DONATION_SWAMI_WATERMARK_URL),
  ]);

  const now = new Date();
  const ackId = payload.ackId ?? generateLocalAcknowledgementId(now, payload.isTestSample);
  const generatedAtIst = payload.generatedAtIst ?? formatIstTimestamp(now);
  const donorName = sanitizeUntrustedText(payload.donorName, 90) || '—';
  const city = sanitizeUntrustedText(payload.city, 60) || '—';
  const upiRef = safeUpiRef;
  const paymentDateTime = safePaymentDateTime;
  const amountFormatted = formatIndianCurrency(safeAmount);
  const amountWordsMr = amountToMarathiWords(safeAmount);
  const amountWordsEn = amountToEnglishWords(safeAmount);

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // 1. Warm cream parchment background
  const bg = ctx.createRadialGradient(CANVAS_W * 0.54, CANVAS_H * 0.44, 180, CANVAS_W / 2, CANVAS_H / 2, 1500);
  bg.addColorStop(0, '#fffdf6');
  bg.addColorStop(0.65, '#fbf1dc');
  bg.addColorStop(1, '#f2dfb8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle decorative parchment border frame
  ctx.strokeStyle = '#9c6614';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, 22, 22, CANVAS_W - 44, CANVAS_H - 44, 26);
  ctx.stroke();

  ctx.strokeStyle = '#d99e2e';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 38, 38, CANVAS_W - 76, CANVAS_H - 76, 18);
  ctx.stroke();

  // 2. Corner flourishes
  drawCornerFlourish(ctx, 28, 28, 1, 1);
  drawCornerFlourish(ctx, CANVAS_W - 28, 28, -1, 1);
  drawCornerFlourish(ctx, 28, CANVAS_H - 28, 1, -1);
  drawCornerFlourish(ctx, CANVAS_W - 28, CANVAS_H - 28, -1, -1);

  // 3. Hanging temple bells (cleanly positioned below optional slim top test strip)
  const topOffset = payload.isTestSample ? 50 : 0;
  drawHangingBell(ctx, 560, 44 + (topOffset ? 10 : 0));
  drawHangingBell(ctx, 2070, 44 + (topOffset ? 10 : 0));

  // 4. Left arched Swami Samarth photograph (ORIGINAL UNEDITED FACE!)
  const archX = 76;
  const archY = 148;
  const archW = 636;
  const archH = 1132;

  ctx.save();
  traceSwamiArchPath(ctx, archX, archY, archW, archH);
  ctx.shadowColor = 'rgba(110, 45, 8, 0.28)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceSwamiArchPath(ctx, archX, archY, archW, archH);
  ctx.clip();
  // Preserve full original aspect ratio without stretching/altering face
  const scale = Math.max(archW / portraitImg.naturalWidth, archH / portraitImg.naturalHeight);
  const drawW = portraitImg.naturalWidth * scale;
  const drawH = portraitImg.naturalHeight * scale;
  const dx = archX + (archW - drawW) / 2;
  const dy = archY + (archH - drawH) * 0.5;
  ctx.drawImage(portraitImg, dx, dy, drawW, drawH);
  ctx.restore();

  // Golden scalloped arch border with rich inner bevel
  ctx.save();
  traceSwamiArchPath(ctx, archX, archY, archW, archH);
  ctx.strokeStyle = '#7c1a1d';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.strokeStyle = '#d49424';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#fae08d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // 5. Header identity block (right column center = x 1530)
  const rightCenter = 1525;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top invocation with decorative hairline bars
  ctx.fillStyle = '#7a161a';
  ctx.font = `700 38px ${FONT_STACK}`;
  ctx.fillText(DARBAR_ACK_CONSTANTS.invocation, rightCenter, 108);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1065, 108);
  ctx.lineTo(1320, 108);
  ctx.moveTo(1730, 108);
  ctx.lineTo(1985, 108);
  ctx.stroke();

  // Main Temple Title
  ctx.fillStyle = '#6f1114';
  ctx.font = `800 84px ${FONT_STACK}`;
  ctx.fillText(DARBAR_ACK_CONSTANTS.titleMr, rightCenter, 198);

  // City subtitle with ornate gold flourishes matching template
  ctx.fillStyle = '#8b1e1b';
  ctx.font = `700 50px ${FONT_STACK}`;
  ctx.fillText(DARBAR_ACK_CONSTANTS.cityMr, rightCenter, 274);
  drawGoldSideFlourish(ctx, 1345, 274, -1, 0.9);
  drawGoldSideFlourish(ctx, 1705, 274, 1, 0.9);

  // Golden lotus accents beside badge (spaced cleanly to leave room for wider SwamiDarbar-DDMMYY-NNNN box)
  drawLotusIcon(ctx, 964, 396, 1.15);
  drawLotusIcon(ctx, 1762, 396, 1.15);

  // Maroon Acknowledgement Badge
  const badgeX = 1032;
  const badgeY = 322;
  const badgeW = 662;
  const badgeH = 152;
  const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeH);
  badgeGrad.addColorStop(0, '#781418');
  badgeGrad.addColorStop(0.5, '#590c0f');
  badgeGrad.addColorStop(1, '#3d0709');
  ctx.fillStyle = badgeGrad;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32);
  ctx.fill();
  ctx.strokeStyle = '#e6b13c';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#fde07a';
  ctx.font = `800 60px ${FONT_STACK}`;
  ctx.fillText(DARBAR_ACK_CONSTANTS.badgeMr, badgeX + badgeW / 2, badgeY + 58);
  ctx.fillStyle = '#fff3d4';
  ctx.font = `600 28px ${FONT_STACK}`;
  ctx.fillText('Donation Acknowledgement', badgeX + badgeW / 2, badgeY + 114);

  // Device-local provisional acknowledgement number + independent unique ID + IST timestamp
  const ackBoxX = 1824;
  const ackBoxY = 318;
  const ackBoxW = 492;
  const ackBoxH = 162;
  ctx.fillStyle = '#fffaf0';
  drawRoundedRect(ctx, ackBoxX, ackBoxY, ackBoxW, ackBoxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#c88b26';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#7c1a1d';
  ctx.font = `700 21px ${FONT_STACK}`;
  ctx.fillText('पोच क्रमांक / Ack. No.', ackBoxX + ackBoxW / 2, ackBoxY + 28);

  // Dynamically fit SwamiDarbar-DDMMYY-NNNN so it never clips even for 5+ digit counters
  ctx.fillStyle = '#29150d';
  let ackNumFont = 26;
  ctx.font = `800 ${ackNumFont}px ${FONT_STACK}`;
  while (ackNumFont > 17 && ctx.measureText(ackNumber).width > ackBoxW - 34) {
    ackNumFont -= 1;
    ctx.font = `800 ${ackNumFont}px ${FONT_STACK}`;
  }
  ctx.fillText(ackNumber, ackBoxX + ackBoxW / 2, ackBoxY + 64);

  ctx.fillStyle = '#9a3412';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillText('स्थानिक तात्पुरता क्रम (Provisional)', ackBoxX + ackBoxW / 2, ackBoxY + 97);

  ctx.fillStyle = '#6b5040';
  let refIdFont = 14;
  const refIdLabel = `Ref ID: ${ackId}`;
  ctx.font = `600 ${refIdFont}px ${FONT_STACK}`;
  while (refIdFont > 11 && ctx.measureText(refIdLabel).width > ackBoxW - 34) {
    refIdFont -= 1;
    ctx.font = `600 ${refIdFont}px ${FONT_STACK}`;
  }
  ctx.fillText(refIdLabel, ackBoxX + ackBoxW / 2, ackBoxY + 123);

  ctx.fillStyle = '#7a5844';
  ctx.font = `600 13.5px ${FONT_STACK}`;
  ctx.fillText(`IST: ${generatedAtIst}`, ackBoxX + ackBoxW / 2, ackBoxY + 146);

  // 6. Spacious 6-Row Details Card with Seamless Feathered Swami Samarth Watermark
  const cardX = 768;
  const cardY = 508;
  const cardW = 1548;
  const cardH = 552;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 244, 0.96)';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.fill();
  ctx.strokeStyle = '#d49a2a';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Softly feathered watermark blended via multiply — zero rectangular edges!
  ctx.clip();
  const wmH = cardH * 0.96;
  const wmW = (watermarkImg.naturalWidth / watermarkImg.naturalHeight) * wmH;
  const featheredWm = buildFeatheredWatermarkCanvas(watermarkImg, wmW, wmH);
  try {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.14;
    ctx.drawImage(featheredWm, cardX + (cardW - wmW) / 2 + 12, cardY + (cardH - wmH) / 2);
  } finally {
    const wctx = featheredWm.getContext('2d');
    wctx?.clearRect(0, 0, featheredWm.width, featheredWm.height);
    featheredWm.width = 0;
    featheredWm.height = 0;
  }
  ctx.restore();

  // Details rows (actual dynamic text, zero clipping, generous line rhythm)
  const iconX = cardX + 66;
  const labelX = cardX + 106;
  const colonX = cardX + 544;
  const valX = cardX + 576;
  const valMaxW = cardW - 624;

  const drawRow = (
    y: number,
    iconKind: RowIconKind,
    label: string,
    value: string,
    opts: { maxLines?: number; fontSize?: number; isAmountPill?: boolean; subValue?: string } = {}
  ) => {
    drawRowIcon(ctx, iconKind, iconX, y);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Label (defensively clamp font size so fallback Devanagari metrics never touch the colon)
    ctx.fillStyle = '#2e1810';
    const maxLabelW = colonX - labelX - 18;
    let labelFontSize = 28;
    ctx.font = `700 ${labelFontSize}px ${FONT_STACK}`;
    while (labelFontSize > 20 && ctx.measureText(label).width > maxLabelW) {
      labelFontSize -= 1;
      ctx.font = `700 ${labelFontSize}px ${FONT_STACK}`;
    }
    ctx.fillText(label, labelX, y);

    // Colon
    ctx.fillStyle = '#6f1114';
    ctx.font = `800 32px ${FONT_STACK}`;
    ctx.fillText(':', colonX, y);

    if (opts.isAmountPill) {
      const pillW = 400;
      const pillH = 62;
      const pGrad = ctx.createLinearGradient(valX, y - pillH / 2, valX + pillW, y + pillH / 2);
      pGrad.addColorStop(0, '#781418');
      pGrad.addColorStop(1, '#4b090c');
      ctx.fillStyle = pGrad;
      drawRoundedRect(ctx, valX, y - pillH / 2, pillW, pillH, 16);
      ctx.fill();
      ctx.strokeStyle = '#e6b13c';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.fillStyle = '#fff9eb';
      let amtFont = 36;
      ctx.font = `800 ${amtFont}px ${FONT_STACK}`;
      while (amtFont > 24 && ctx.measureText(value).width > pillW - 44) {
        amtFont -= 1;
        ctx.font = `800 ${amtFont}px ${FONT_STACK}`;
      }
      ctx.fillText(value, valX + 26, y + 1);

      // Subtle trailing underline matching the approved template rhythm
      ctx.strokeStyle = 'rgba(139, 94, 42, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(valX + pillW + 22, y + 24);
      ctx.lineTo(cardX + cardW - 44, y + 24);
      ctx.stroke();
      return;
    }

    const fontSize = opts.fontSize ?? 30;
    ctx.fillStyle = '#1f120b';
    ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
    const maxLines = opts.maxLines ?? 1;
    const lines = wrapTextLines(ctx, value, valMaxW, maxLines);

    if (lines.length === 1) {
      ctx.fillText(lines[0], valX, opts.subValue ? y - 14 : y);
    } else {
      ctx.fillText(lines[0], valX, y - 16);
      ctx.fillText(lines[1], valX, y + 18);
    }

    if (opts.subValue) {
      ctx.fillStyle = '#4e3429';
      ctx.font = `600 22px ${FONT_STACK}`;
      const subLines = wrapTextLines(ctx, opts.subValue, valMaxW, 1);
      ctx.fillText(subLines[0], valX, y + 22);
    }

    // Subtle hairline underline across value column
    ctx.strokeStyle = 'rgba(139, 94, 42, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(valX, y + (opts.subValue || lines.length > 1 ? 37 : 26));
    ctx.lineTo(cardX + cardW - 44, y + (opts.subValue || lines.length > 1 ? 37 : 26));
    ctx.stroke();
  };

  // Approved spacious 6-row layout (Donor, City, Amount, Words, Date & Time, UPI Ref/UTR)
  drawRow(574, 'donor', 'देणगीदाराचे नाव / Donor Name', donorName, {
    maxLines: 2,
    fontSize: donorName.length > 42 ? 25 : 31,
  });
  drawRow(662, 'city', 'शहर / City', city, { maxLines: 1, fontSize: 31 });
  drawRow(748, 'amount', 'देणगी रक्कम / Amount', amountFormatted, { isAmountPill: true });
  drawRow(838, 'words', 'रक्कम अक्षरी / Amount in Words', amountWordsMr, {
    fontSize: amountWordsMr.length > 44 ? 23 : 28,
    subValue: amountWordsEn,
  });
  drawRow(932, 'date', 'दिनांक व वेळ / Date & Time', paymentDateTime, { fontSize: 29 });
  drawRow(1012, 'utr', 'UPI व्यवहार क्रमांक / UTR', upiRef, { fontSize: 30 });

  // Explicit MR/EN beneficiary-unverified provisional warning (fits cleanly between details card & blessing box)
  if (payload.beneficiaryUnverified) {
    const warnX = 768;
    const warnY = 1067;
    const warnW = 1548;
    const warnH = 30;
    ctx.save();
    ctx.fillStyle = '#fef3c7';
    drawRoundedRect(ctx, warnX, warnY, warnW, warnH, 10);
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const warnText =
      'चेतावणी: लाभार्थ्याची पडताळणी झालेली नाही (तात्पुरती पोच)  ·  WARNING: Beneficiary Unverified — Provisional Only (Not Bank-Verified)';
    ctx.fillStyle = '#7c2d12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let warnFont = 18;
    ctx.font = `800 ${warnFont}px ${FONT_STACK}`;
    while (warnFont > 13 && ctx.measureText(warnText).width > warnW - 36) {
      warnFont -= 1;
      ctx.font = `800 ${warnFont}px ${FONT_STACK}`;
    }
    ctx.fillText(warnText, warnX + warnW / 2, warnY + warnH / 2 + 1);
    ctx.restore();
  }

  // 7. Devotional Blessing Box with flanking golden filigree
  const blessX = 995;
  const blessY = 1106;
  const blessW = 1094;
  const blessH = 128;
  ctx.fillStyle = '#fae8c3';
  drawRoundedRect(ctx, blessX, blessY, blessW, blessH, 24);
  ctx.fill();
  ctx.strokeStyle = '#c88b26';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  drawGoldSideFlourish(ctx, blessX - 18, blessY + blessH / 2, -1, 1.05);
  drawGoldSideFlourish(ctx, blessX + blessW + 18, blessY + blessH / 2, 1, 1.05);

  const blessLines = DARBAR_ACK_CONSTANTS.blessingMr.split('\n');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6f1114';
  ctx.font = `700 32px ${FONT_STACK}`;
  ctx.fillText(blessLines[0], blessX + blessW / 2, blessY + 42);
  ctx.font = `800 36px ${FONT_STACK}`;
  ctx.fillText(blessLines[1], blessX + blessW / 2, blessY + 90);

  // 8. Temple silhouette & glowing diyas
  drawTempleSilhouette(ctx, rightCenter, 1346);
  drawDiya(ctx, 895, 1310, 1.05);
  drawDiya(ctx, 2180, 1310, 1.05);

  // 9. Maroon Contacts Banner (verified spelling: दाभाडे)
  const barX = 110;
  const barY = 1368;
  const barW = CANVAS_W - 220;
  const barH = 98;
  const barGrad = ctx.createLinearGradient(barX, barY, barX, barY + barH);
  barGrad.addColorStop(0, '#781418');
  barGrad.addColorStop(1, '#4b090c');
  ctx.fillStyle = barGrad;
  drawRoundedRect(ctx, barX, barY, barW, barH, 48);
  ctx.fill();
  ctx.strokeStyle = '#e6b13c';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Subtle gold pointed diamond end accents on contact banner
  ctx.fillStyle = '#e6b13c';
  ctx.beginPath();
  ctx.moveTo(barX - 18, barY + barH / 2);
  ctx.lineTo(barX + 6, barY + barH / 2 - 12);
  ctx.lineTo(barX + 6, barY + barH / 2 + 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(barX + barW + 18, barY + barH / 2);
  ctx.lineTo(barX + barW - 6, barY + barH / 2 - 12);
  ctx.lineTo(barX + barW - 6, barY + barH / 2 + 12);
  ctx.closePath();
  ctx.fill();

  const c1 = DARBAR_ACK_CONSTANTS.contacts[0];
  const c2 = DARBAR_ACK_CONSTANTS.contacts[1];
  const c1Text = `${c1.nameMr}  |  ${c1.phone}`;
  const c2Text = `${c2.nameMr}  |  ${c2.phone}`;
  const dividerX = barX + barW * 0.51;
  const maxHalfTextW = Math.min(dividerX - barX, barX + barW - dividerX) - 120;
  let contactFont = 34;
  ctx.font = `700 ${contactFont}px ${FONT_STACK}`;
  while (
    contactFont > 24 &&
    (ctx.measureText(c1Text).width > maxHalfTextW || ctx.measureText(c2Text).width > maxHalfTextW)
  ) {
    contactFont -= 1;
    ctx.font = `700 ${contactFont}px ${FONT_STACK}`;
  }
  const c1W = ctx.measureText(c1Text).width;
  const c2W = ctx.measureText(c2Text).width;
  const c1Center = (barX + dividerX) / 2 + 22;
  const c2Center = (dividerX + barX + barW) / 2 + 22;

  drawPhoneBadge(ctx, c1Center - c1W / 2 - 38, barY + barH / 2);
  drawPhoneBadge(ctx, c2Center - c2W / 2 - 38, barY + barH / 2);

  ctx.fillStyle = '#fff5dc';
  ctx.textAlign = 'center';
  ctx.fillText(c1Text, c1Center, barY + barH / 2 + 2);
  ctx.fillText(c2Text, c2Center, barY + barH / 2 + 2);

  ctx.strokeStyle = 'rgba(248, 217, 134, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dividerX, barY + 20);
  ctx.lineTo(dividerX, barY + barH - 20);
  ctx.stroke();

  // 10. Bottom Mandatory Disclaimer with info icon
  const discMrText = `सूचना : ${DARBAR_ACK_CONSTANTS.disclaimerMr}`;
  let discMrFont = 28;
  ctx.font = `700 ${discMrFont}px ${FONT_STACK}`;
  while (discMrFont > 20 && ctx.measureText(discMrText).width > CANVAS_W - 220) {
    discMrFont -= 1;
    ctx.font = `700 ${discMrFont}px ${FONT_STACK}`;
  }
  const discMrW = ctx.measureText(discMrText).width;
  drawInfoCircle(ctx, CANVAS_W / 2 - discMrW / 2 - 22, 1505);
  ctx.fillStyle = '#3b150e';
  ctx.textAlign = 'center';
  ctx.fillText(discMrText, CANVAS_W / 2 + 16, 1505);
  ctx.fillStyle = '#6d2f22';
  let discEnFont = 22;
  ctx.font = `600 ${discEnFont}px ${FONT_STACK}`;
  while (discEnFont > 16 && ctx.measureText(DARBAR_ACK_CONSTANTS.disclaimerEn).width > CANVAS_W - 180) {
    discEnFont -= 1;
    ctx.font = `600 ${discEnFont}px ${FONT_STACK}`;
  }
  ctx.fillText(DARBAR_ACK_CONSTANTS.disclaimerEn, CANVAS_W / 2, 1544);

  // 11. Clearly visible yet non-obstructive TEST / SAMPLE warning (never covers portrait, bells, or detail rows!)
  if (payload.isTestSample) {
    ctx.save();
    // Slim top edge outer strip centered between the corner flourishes
    const stripX = 280;
    const stripW = CANVAS_W - 560;
    const stripH = 44;
    ctx.fillStyle = 'rgba(153, 27, 27, 0.94)';
    drawRoundedRect(ctx, stripX, 0, stripW, stripH, 14);
    ctx.fill();
    ctx.fillStyle = '#fff5f5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 24px ${FONT_STACK}`;
    ctx.fillText('TEST / SAMPLE — NOT VALID  ·  केवळ चाचणी नमुना — वैध पावती नाही', CANVAS_W / 2, stripH / 2 + 1);
    ctx.restore();

    // Subtle crisp lower margin seal strictly in open cream space between temple (<=1770) and right diya (>=2120)
    ctx.save();
    const sealX = 1788;
    const sealY = 1254;
    const sealW = 312;
    const sealH = 46;
    ctx.fillStyle = 'rgba(254, 242, 242, 0.92)';
    drawRoundedRect(ctx, sealX, sealY, sealW, sealH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#991b1b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 18px ${FONT_STACK}`;
    ctx.fillText('TEST / SAMPLE · NOT VALID', sealX + sealW / 2, sealY + sealH / 2 + 1);
    ctx.restore();
  }

  return { canvas, ackNumber, ackId, generatedAtIst };
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Generates a print-ready downloadable A4 Landscape PDF entirely on-device via jsPDF,
 * along with an exact JPEG previewBlob so the UI can display the generated receipt before/after download.
 */
export async function generateDonationAcknowledgementPdf(
  payload: DonationAcknowledgementPayload
): Promise<GeneratedPdfResult> {
  const safePaymentDateTime = payload.paymentDateTime
    ? sanitizeUntrustedText(payload.paymentDateTime, 64)
    : payload.paymentDate && payload.paymentTime
      ? sanitizeUntrustedText(`${payload.paymentDate}, ${payload.paymentTime}`, 64)
      : '';

  // Reserve a unique provisional sequence atomically across same-origin tabs via IndexedDB
  // BEFORE rendering, committing ONLY after PDF output succeeds and releasing cleanly on error.
  let reserved: { ackNumber: string; token: string } | null = null;
  if (!payload.isTestSample && !payload.ackNumber?.trim() && safePaymentDateTime) {
    reserved = await reserveDonationAckAtomic(payload.paymentDate, safePaymentDateTime);
  }

  const effectivePayload: DonationAcknowledgementPayload = reserved
    ? { ...payload, ackNumber: reserved.ackNumber }
    : payload;

  let canvasRef: HTMLCanvasElement | null = null;
  try {
    const { canvas, ackNumber, ackId, generatedAtIst } =
      await renderDonationAcknowledgementCanvas(effectivePayload);
    canvasRef = canvas;

    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    const previewBlob = await new Promise<Blob>(resolve => {
      canvas.toBlob(
        blob => resolve(blob ?? dataUrlToBlob(imgData)),
        'image/jpeg',
        0.92
      );
    });
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    // Fit 3:2 canvas cleanly inside 297×210 mm A4 landscape with balanced 5 mm margins
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 5;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const ratio = CANVAS_W / CANVAS_H;
    let imgW = availW;
    let imgH = imgW / ratio;
    if (imgH > availH) {
      imgH = availH;
      imgW = imgH * ratio;
    }
    const x = (pageW - imgW) / 2;
    const y = (pageH - imgH) / 2;

    pdf.addImage(imgData, 'JPEG', x, y, imgW, imgH, undefined, 'FAST');
    const blob = pdf.output('blob');

    // Commit daily sequence counter atomically ONLY after successful PDF generation
    // and BEFORE exposing the generated PDF to the UI (never on preview/error/test samples).
    if (reserved) {
      const toCommit = reserved;
      await commitDonationAckAtomic(toCommit.ackNumber, toCommit.token);
      reserved = null;
    }
    const filename = `Swami-Darbar-${payload.isTestSample ? 'TEST-SAMPLE-' : ''}Acknowledgement-${ackNumber}.pdf`;
    return {
      blob,
      previewBlob,
      filename,
      ackNumber,
      ackId,
      generatedAtIst,
      isProvisionalLocalSequence: true,
      beneficiaryUnverified: Boolean(payload.beneficiaryUnverified),
    };
  } catch (err) {
    if (reserved) {
      const toRelease = reserved;
      try {
        await releaseDonationAckAtomic(toRelease.ackNumber, toRelease.token);
      } catch {
        // Best-effort lease cleanup must never mask the primary allocation/PDF error.
      }
      reserved = null;
    }
    throw err;
  } finally {
    if (canvasRef) {
      const ctx = canvasRef.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.width, canvasRef.height);
      canvasRef.width = 0;
      canvasRef.height = 0;
    }
  }
}
