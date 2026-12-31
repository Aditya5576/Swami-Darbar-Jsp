import {
  validateDonationImageMeta,
  parseDonationOcrText,
  reconcileDonationOcrPasses,
  evaluateMarathiSafetyPass,
  normalizeDigits,
  type DonationOcrParseResult,
} from './donationOcrParser';

export interface OcrProgressUpdate {
  status: string;
  progress: number; // 0..100
}

export type ScreenshotThemeKind = 'light' | 'dark' | 'mixed';

const OCR_MAX_CANVAS_EDGE = 2000;
const OCR_TIMEOUT_MS = 55_000;

/**
 * Decodes an uploaded image into a transient bounded canvas (preventing excessive memory usage),
 * validates natural dimensions, and releases the temporary object URL immediately.
 */
async function decodeImageToCanvas(file: File): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const preCheck = validateDonationImageMeta({ type: file.type, size: file.size });
  if (!preCheck.valid) {
    throw Object.assign(new Error(preCheck.code), { code: preCheck.code });
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(Object.assign(new Error('decode_failed'), { code: 'decode_failed' }));
      img.src = objectUrl;
    });

    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }

    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;
    const dimCheck = validateDonationImageMeta({
      type: file.type,
      size: file.size,
      width: naturalWidth,
      height: naturalHeight,
    });
    if (!dimCheck.valid) {
      throw Object.assign(new Error(dimCheck.code), { code: dimCheck.code });
    }

    const scale = Math.min(1, OCR_MAX_CANVAS_EDGE / Math.max(naturalWidth, naturalHeight));
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw Object.assign(new Error('canvas_unavailable'), { code: 'canvas_unavailable' });
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return { canvas, width: naturalWidth, height: naturalHeight };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Creates a contrast-normalized grayscale canvas copy (optionally inverted for dark themes
 * or mixed dark/light receipt frames).
 */
function buildPreprocessedCanvas(
  source: HTMLCanvasElement,
  options: { invert: boolean; boostContrast: boolean; softPreserve?: boolean }
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  ctx.drawImage(source, 0, 0);

  try {
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;

    if (options.softPreserve) {
      // Gentle luminance conversion (preserves colored headers & white-on-dark typography without clipping)
      for (let i = 0; i < d.length; i += 4) {
        let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (options.invert) lum = 255 - lum;
        const clamped = lum < 0 ? 0 : lum > 255 ? 255 : Math.round(lum);
        d[i] = clamped;
        d[i + 1] = clamped;
        d[i + 2] = clamped;
        d[i + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
      return out;
    }

    const hist = new Uint32Array(256);
    const stride = Math.max(1, Math.floor((d.length / 4) / 25000));
    let totalSamples = 0;
    for (let i = 0; i < d.length; i += 4 * stride) {
      let lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      if (options.invert) lum = 255 - lum;
      hist[lum]++;
      totalSamples++;
    }

    let low = 0;
    let high = 255;
    if (totalSamples > 0) {
      const lowTarget = totalSamples * 0.02;
      const highTarget = totalSamples * 0.98;
      let acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= lowTarget) {
          low = v;
          break;
        }
      }
      acc = 0;
      for (let v = 255; v >= 0; v--) {
        acc += hist[v];
        if (acc >= totalSamples - highTarget) {
          high = v;
          break;
        }
      }
    }
    const span = Math.max(40, high - low);

    for (let i = 0; i < d.length; i += 4) {
      let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (options.invert) lum = 255 - lum;
      let norm = ((lum - low) / span) * 255;
      if (options.boostContrast) {
        norm = norm < 115 ? norm * 0.55 : norm > 165 ? 255 : (norm - 115) * 5.1;
      }
      const clamped = norm < 0 ? 0 : norm > 255 ? 255 : Math.round(norm);
      d[i] = clamped;
      d[i + 1] = clamped;
      d[i + 2] = clamped;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Keep RGB copy if pixel readback is unavailable
  }
  return out;
}

/**
 * Extracts the upper status banner (top 28% of screenshot) and isolates bright light-on-dark
 * text (e.g. white Marathi "व्यवहार अयशस्वी" / "रक्कम परत केली" on solid red/orange headers)
 * onto a clean white-padded canvas for the mandatory Marathi safety scan.
 */
function buildInvertedBannerCanvas(
  source: HTMLCanvasElement,
  heightRatio = 0.36,
  topSkipRatio = 0,
  lumThreshold = 175
): HTMLCanvasElement {
  const sy = Math.max(0, Math.round(source.height * topSkipRatio));
  const bannerH = Math.max(40, Math.round(source.height * heightRatio) - sy);
  const margin = 24;
  const out = document.createElement('canvas');
  out.width = source.width + margin * 2;
  out.height = bannerH + margin * 2;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(source, 0, sy, source.width, bannerH, margin, margin, source.width, bannerH);

  try {
    const imgData = ctx.getImageData(margin, margin, source.width, bannerH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // White/bright text on colored/dark banner becomes crisp black ink on white paper
      const v = lum > lumThreshold ? 0 : 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, margin, margin);
  } catch {
    // Keep drawn strip if readback is unavailable
  }
  return out;
}

/**
 * Classifies a screenshot as predominantly dark, predominantly light, or mixed
 * (e.g. dark success header + white details card common on BHIM / PhonePe).
 * Mixed screenshots are read un-inverted in Pass 1 and inverted in Pass 2 so both regions decode cleanly.
 */
export function classifyScreenshotThemeFromLumaSamples(lumaSamples: number[]): ScreenshotThemeKind {
  if (lumaSamples.length === 0) return 'light';
  let darkCount = 0;
  let lightCount = 0;
  for (const l of lumaSamples) {
    if (l < 90) darkCount++;
    else if (l > 180) lightCount++;
  }
  const darkRatio = darkCount / lumaSamples.length;
  const lightRatio = lightCount / lumaSamples.length;
  if (darkRatio >= 0.62 && lightRatio <= 0.25) return 'dark';
  if (lightRatio >= 0.55) return 'light';
  return 'mixed';
}

function classifyScreenshotTheme(source: HTMLCanvasElement): ScreenshotThemeKind {
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 'light';
  try {
    const imgData = ctx.getImageData(0, 0, source.width, source.height);
    const d = imgData.data;
    const samples: number[] = [];
    const stride = Math.max(4, Math.floor((d.length / 4) / 10000));
    for (let i = 0; i < d.length; i += 4 * stride) {
      samples.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    }
    return classifyScreenshotThemeFromLumaSamples(samples);
  } catch {
    return 'light';
  }
}

/**
 * Inspects a cropped grayscale glyph box for the unmistakable Indian Rupee (₹) silhouette:
 * - Two horizontal bars spanning most of the glyph width in the upper half
 * - Hollow/open lower-left quadrant (diagonal tail goes bottom-right)
 * Returns true ONLY when geometry clearly matches ₹ rather than digits like 3, 2, 7, 8, or 5.
 */
export function hasRupeeDoubleBarSignature(
  data: Uint8ClampedArray,
  imgW: number,
  x0: number,
  y0: number,
  boxW: number,
  boxH: number
): boolean {
  if (boxW < 8 || boxH < 14) return false;

  const isInk = (x: number, y: number) => {
    const idx = (y * imgW + x) * 4;
    return data[idx] < 165;
  };

  // Measure horizontal row ink coverage across top 48% of glyph height
  const rowRatios: number[] = [];
  const topEnd = Math.min(y0 + Math.floor(boxH * 0.48), y0 + boxH);
  for (let y = y0; y < topEnd; y++) {
    let ink = 0;
    for (let x = x0; x < x0 + boxW; x++) {
      if (isInk(x, y)) ink++;
    }
    rowRatios.push(ink / boxW);
  }

  // Count distinct wide horizontal bar bands (>= 60% coverage) separated by a clear dip (< 50%)
  let barCount = 0;
  let inBar = false;
  for (const r of rowRatios) {
    if (!inBar && r >= 0.6) {
      barCount++;
      inBar = true;
    } else if (inBar && r < 0.48) {
      inBar = false;
    }
  }
  if (barCount < 2) return false;

  // Lower-right corner & bottom-left must reflect ₹'s diagonal leg (open bottom-left, not a closed loop)
  const blYStart = y0 + Math.floor(boxH * 0.72);
  const blXEnd = x0 + Math.floor(boxW * 0.36);
  let blTotal = 0;
  let blInk = 0;
  for (let y = blYStart; y < y0 + boxH; y++) {
    for (let x = x0; x < blXEnd; x++) {
      blTotal++;
      if (isInk(x, y)) blInk++;
    }
  }
  const blDensity = blTotal > 0 ? blInk / blTotal : 1;
  return blDensity < 0.28;
}

/**
 * Finds the tight vertical ink bounds of connected glyph columns inside a cropped line canvas
 * and returns the bounding box of the leftmost glyph ONLY if separated by clear whitespace.
 */
function findLeftmostGlyphBox(canvas: HTMLCanvasElement): {
  x0: number;
  y0: number;
  w: number;
  h: number;
  gapEnd: number;
} | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;

  const colHasInk = new Uint8Array(width);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (d[(y * width + x) * 4] < 165) {
        colHasInk[x] = 1;
        break;
      }
    }
  }

  let x0 = -1;
  let x1 = -1;
  for (let x = 0; x < width; x++) {
    if (colHasInk[x]) {
      x0 = x;
      break;
    }
  }
  if (x0 < 0) return null;
  for (let x = x0; x < width; x++) {
    if (!colHasInk[x]) {
      x1 = x;
      break;
    }
  }
  if (x1 < 0) return null;

  // Confirm there is a real subsequent glyph after a whitespace gap
  let gapEnd = -1;
  for (let x = x1; x < width; x++) {
    if (colHasInk[x]) {
      gapEnd = x;
      break;
    }
  }
  if (gapEnd < 0) return null;

  let y0 = height;
  let y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = x0; x < x1; x++) {
      if (d[(y * width + x) * 4] < 165) {
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (y1 <= y0) return null;
  return { x0, y0, w: x1 - x0, h: y1 - y0 + 1, gapEnd };
}

function clearCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx?.clearRect(0, 0, canvas.width, canvas.height);
  canvas.width = 0;
  canvas.height = 0;
}

interface TesseractWordBox {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

interface TesseractLineBox {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  words?: TesseractWordBox[];
  confidence?: number;
}

function flattenLineBoxes(blocks: unknown): TesseractLineBox[] {
  if (!Array.isArray(blocks)) return [];
  const out: TesseractLineBox[] = [];
  for (const block of blocks as Array<{ paragraphs?: Array<{ lines?: TesseractLineBox[] }> }>) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        if (line?.bbox && typeof line.text === 'string') {
          out.push(line);
        }
      }
    }
  }
  return out;
}

function extractCleanNumberFromSingleLine(text: string): number | null {
  const cleaned = normalizeDigits(text).trim().replace(/^[₹Rs.\sINR?¥€£]+/i, '').replace(/\/-$/, '').trim();
  const m = cleaned.match(/^([\d,]{1,9}(?:\.\d{1,2})?)$/);
  if (!m) return null;
  const numStr = m[1].replace(/,/g, '');
  const val = Number(numStr);
  if (!Number.isFinite(val) || val <= 0 || val > 10_000_000) return null;
  return Math.round(val * 100) / 100;
}

/**
 * Isolated pixel + single-line OCR verification for an amount line whose leading ₹ glyph
 * may have been misclassified/fused as a digit or symbol (e.g., ₹1,000.00 -> 31,000.00 / *1000.00, ₹200 -> F200 / 3200).
 * Prefers the tight word bounding box so trailing UI badges/pills on the same row never contaminate the crop.
 * Never strips digits blindly: masks the leftmost glyph ONLY when its exact pixel profile
 * matches the double-horizontal-bar ₹ symbol AND re-reading confirms a clean numeric value.
 */
async function tryCropVerifyRupeeAmount(
  worker: import('tesseract.js').Worker,
  sourceCanvas: HTMLCanvasElement,
  lineBoxes: TesseractLineBox[],
  candidateAmount: number,
  psmSingleLine: import('tesseract.js').PSM
): Promise<{ value: number; replacedRawValue: number } | null> {
  const digitsNeedle = String(Math.trunc(candidateAmount));
  const targetLine = lineBoxes.find(lb => {
    const compact = normalizeDigits(lb.text).replace(/[,\s]/g, '');
    return compact.includes(digitsNeedle) && lb.bbox.x1 - lb.bbox.x0 > 20 && lb.bbox.y1 - lb.bbox.y0 > 12;
  });
  if (!targetLine) return null;

  // Prefer the exact matching word box so neighboring checkmarks / "People" pills are excluded from cropping
  const lineWords = targetLine.words ?? [];
  const targetWordIdx = lineWords.findIndex(wd => {
    if (!wd?.bbox || typeof wd.text !== 'string') return false;
    const wCompact = normalizeDigits(wd.text).replace(/[,\s]/g, '');
    return wCompact.includes(digitsNeedle) && wd.bbox.x1 - wd.bbox.x0 > 14 && wd.bbox.y1 - wd.bbox.y0 > 12;
  });
  const targetWord = targetWordIdx >= 0 ? lineWords[targetWordIdx] : undefined;
  let box = targetWord?.bbox ?? targetLine.bbox;
  // If Tesseract split a wide-tracked ₹ (or misread prefix glyph) into the immediately preceding word box, include it
  if (targetWord && targetWordIdx > 0) {
    const prevWord = lineWords[targetWordIdx - 1];
    const prevText = typeof prevWord?.text === 'string' ? prevWord.text.trim() : '';
    const wordH = Math.max(12, targetWord.bbox.y1 - targetWord.bbox.y0);
    const gapX = targetWord.bbox.x0 - (prevWord?.bbox?.x1 ?? -Infinity);
    const overlapY =
      Math.min(targetWord.bbox.y1, prevWord?.bbox?.y1 ?? 0) -
      Math.max(targetWord.bbox.y0, prevWord?.bbox?.y0 ?? 0);
    if (
      prevWord?.bbox &&
      prevText.length >= 1 &&
      prevText.length <= 2 &&
      gapX >= -4 &&
      gapX <= wordH * 1.25 &&
      overlapY >= wordH * 0.35
    ) {
      box = {
        x0: Math.min(prevWord.bbox.x0, targetWord.bbox.x0),
        y0: Math.min(prevWord.bbox.y0, targetWord.bbox.y0),
        x1: Math.max(prevWord.bbox.x1, targetWord.bbox.x1),
        y1: Math.max(prevWord.bbox.y1, targetWord.bbox.y1),
      };
    }
  }

  const pad = 12;
  const sx = Math.max(0, Math.floor(box.x0 - pad));
  const sy = Math.max(0, Math.floor(box.y0 - pad));
  const sw = Math.min(sourceCanvas.width - sx, Math.ceil(box.x1 - box.x0 + pad * 2));
  const sh = Math.min(sourceCanvas.height - sy, Math.ceil(box.y1 - box.y0 + pad * 2));
  if (sw < 24 || sh < 16) return null;

  const scale = Math.max(1, Math.min(4, Math.ceil(110 / sh)));
  const margin = 28;
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw * scale + margin * 2;
  cropCanvas.height = sh * scale + margin * 2;
  const ctx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, margin, margin, sw * scale, sh * scale);

    // Lightly sharpen ink contrast inside the isolated band
    const imgData = ctx.getImageData(0, 0, cropCanvas.width, cropCanvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const out = lum < 175 ? Math.max(0, lum * 0.5) : 255;
      d[i] = out;
      d[i + 1] = out;
      d[i + 2] = out;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    // Check leftmost glyph geometry for exact ₹ double-horizontal-bar signature
    const glyphBox = findLeftmostGlyphBox(cropCanvas);
    if (!glyphBox) return null;

    const latestData = ctx.getImageData(0, 0, cropCanvas.width, cropCanvas.height).data;
    const isRupeeGlyph = hasRupeeDoubleBarSignature(
      latestData,
      cropCanvas.width,
      glyphBox.x0,
      glyphBox.y0,
      glyphBox.w,
      glyphBox.h
    );
    if (!isRupeeGlyph) return null;

    // Mask ONLY the verified ₹ glyph width cleanly to white, leaving every real digit untouched
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, Math.max(0, glyphBox.gapEnd - 2), cropCanvas.height);

    await worker.setParameters({
      tessedit_pageseg_mode: psmSingleLine,
      tessedit_char_whitelist: '0123456789.,',
    });
    const croppedRun = await worker.recognize(cropCanvas);
    const parsedVal = extractCleanNumberFromSingleLine(croppedRun.data.text || '');
    const confidence = typeof croppedRun.data.confidence === 'number' ? croppedRun.data.confidence : 0;

    if (parsedVal !== null && confidence >= 72) {
      return { value: parsedVal, replacedRawValue: candidateAmount };
    }
    return null;
  } finally {
    // Restore default parameters safely
    await worker
      .setParameters({
        tessedit_char_whitelist: '',
      })
      .catch(() => {});
    clearCanvas(cropCanvas);
  }
}

/**
 * Lazy-loads self-hosted Tesseract.js strictly on-device when invoked.
 * - Uses English-first (`eng`) LSTM recognition to prevent Devanagari model distortion of ₹ & digits.
 * - Captures bounding-box layout (`blocks: true`) so suspicious amounts are pixel-checked against ₹'s
 *   double-horizontal-bar signature and verified on an isolated white-padded crop.
 * - Runs opposite-polarity Pass 2 when any of the 4 essential fields (amount, UTR, date, time) is missing,
 *   and optional `eng+mar` Pass 3 only when needed for Marathi labels.
 * - Strictly enforces cross-pass consensus via `reconcileDonationOcrPasses` — never guesses on conflicts.
 */
export async function runOnDeviceDonationOcr(
  file: File,
  options: {
    signal?: AbortSignal;
    onProgress?: (update: OcrProgressUpdate) => void;
    timeoutMs?: number;
    /** Optional dependency overrides solely for deterministic lifecycle unit tests. */
    _deps?: {
      decodeImage?: (f: File) => Promise<{ canvas: HTMLCanvasElement; width: number; height: number }>;
      loadTesseract?: () => Promise<unknown>;
    };
  } = {}
): Promise<DonationOcrParseResult> {
  if (options.signal?.aborted) {
    throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
  }

  let aborted = false;
  let timedOut = false;
  let settled = false;

  const isOfflineNow = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  const rejectWithAbort = (code: 'cancelled' | 'timeout') =>
    Object.assign(new Error(code), { code });

  const isInactive = () => aborted || timedOut || settled || Boolean(options.signal?.aborted);

  const checkActive = () => {
    if (isInactive()) {
      throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
    }
  };

  const emitProgress = (update: OcrProgressUpdate) => {
    if (isInactive()) return;
    options.onProgress?.(update);
  };

  emitProgress({ status: 'validating', progress: 5 });
  const decodeFn = options._deps?.decodeImage ?? decodeImageToCanvas;
  const { canvas } = await decodeFn(file);
  if (options.signal?.aborted) {
    clearCanvas(canvas);
    throw rejectWithAbort('cancelled');
  }

  const workerRef: { current: import('tesseract.js').Worker | null } = { current: null };
  let workerErrorDetail: unknown = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let handleAbortRef: (() => void) | null = null;

  const terminateActiveWorker = () => {
    const active = workerRef.current;
    if (!active) return Promise.resolve();
    workerRef.current = null;
    return Promise.resolve(active.terminate()).catch(() => {});
  };

  const abortPromise = new Promise<never>((_, reject) => {
    const handleAbort = () => {
      aborted = true;
      void terminateActiveWorker();
      reject(rejectWithAbort('cancelled'));
    };
    handleAbortRef = handleAbort;
    if (options.signal) {
      if (options.signal.aborted) {
        handleAbort();
        return;
      }
      options.signal.addEventListener('abort', handleAbort, { once: true });
    }
    const limitMs = options.timeoutMs ?? OCR_TIMEOUT_MS;
    timeoutId = setTimeout(() => {
      timedOut = true;
      void terminateActiveWorker();
      reject(rejectWithAbort('timeout'));
    }, limitMs);
  });

  const makeWorker = async (
    createWorkerFn: typeof import('tesseract.js').createWorker,
    oemEnum: typeof import('tesseract.js').OEM,
    langs: string | string[]
  ) => {
    checkActive();
    const rawOrigin =
      typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    const origin = rawOrigin && rawOrigin !== 'null' ? rawOrigin : '';
    let w: import('tesseract.js').Worker;
    try {
      w = await createWorkerFn(langs, oemEnum.LSTM_ONLY, {
        workerPath: `${origin}/ocr/worker.min.js`,
        corePath: `${origin}/ocr/core`,
        langPath: `${origin}/ocr/lang`,
        gzip: true,
        workerBlobURL: false,
        cacheMethod: 'none',
        errorHandler: err => {
          workerErrorDetail = err;
        },
        logger: msg => {
          if (isInactive()) return;
          const p = typeof msg.progress === 'number' ? Math.max(0, Math.min(1, msg.progress)) : 0;
          if (msg.status === 'recognizing text') {
            emitProgress({ status: 'recognizing', progress: Math.round(40 + p * 50) });
          } else {
            emitProgress({ status: 'loading_engine', progress: Math.round(15 + p * 24) });
          }
        },
      });
    } catch (initErr) {
      if (isInactive()) {
        throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
      }
      if (isOfflineNow()) {
        throw Object.assign(new Error('offline'), { code: 'offline' });
      }
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        const msg = initErr instanceof Error ? initErr.message : String(initErr);
        console.warn('[OCR] Worker initialization failed:', msg);
      }
      throw Object.assign(new Error('engine_assets_unavailable'), {
        code: 'engine_assets_unavailable',
        cause: initErr,
      });
    }
    // Critical race guard: if cancelled/timed out/settled while createWorker was resolving,
    // immediately terminate the newly created worker so it can never leak as an orphan.
    if (isInactive()) {
      await Promise.resolve(w.terminate()).catch(() => {});
      throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
    }
    return w;
  };

  type TesseractLike = {
    createWorker?: typeof import('tesseract.js').createWorker;
    OEM?: typeof import('tesseract.js').OEM;
    PSM?: typeof import('tesseract.js').PSM;
    default?: unknown;
  };

  const resolveTesseractExports = (mod: unknown) => {
    let cursor: unknown = mod;
    for (let depth = 0; depth < 4 && cursor && (typeof cursor === 'object' || typeof cursor === 'function'); depth += 1) {
      const candidate = cursor as TesseractLike;
      if (typeof candidate.createWorker === 'function' && candidate.OEM && candidate.PSM) {
        return {
          createWorkerFn: candidate.createWorker,
          oemEnum: candidate.OEM,
          psmEnum: candidate.PSM,
        };
      }
      cursor = candidate.default;
    }
    return null;
  };

  const loadTesseractWithRetry = async (): Promise<unknown> => {
    if (options._deps?.loadTesseract) {
      return options._deps.loadTesseract();
    }
    try {
      return await import('tesseract.js');
    } catch (firstErr) {
      checkActive();
      if (isOfflineNow()) throw firstErr;
      // Single retry recovers from transient chunk / dev pre-bundle refresh hiccups.
      return import('tesseract.js');
    }
  };

  const runWork = async (): Promise<DonationOcrParseResult> => {
    emitProgress({ status: 'loading_engine', progress: 15 });
    let rawModule: unknown;
    try {
      rawModule = await loadTesseractWithRetry();
    } catch (loadErr) {
      checkActive();
      if (isOfflineNow()) {
        throw Object.assign(new Error('offline'), { code: 'offline' });
      }
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        const msg = loadErr instanceof Error ? loadErr.message : String(loadErr);
        console.warn('[OCR] Module import failed:', msg);
      }
      throw Object.assign(new Error('engine_load_failed'), { code: 'engine_load_failed', cause: loadErr });
    }
    checkActive();

    const resolved = resolveTesseractExports(rawModule);
    if (!resolved) {
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('[OCR] Loaded module did not expose createWorker/OEM/PSM exports');
      }
      throw Object.assign(new Error('engine_load_failed'), { code: 'engine_load_failed' });
    }
    const { createWorkerFn, oemEnum, psmEnum } = resolved;
    checkActive();

    // Pass 1: English-only LSTM (dramatically sharper ₹/digit/date/UTR recognition on UPI screenshots)
    const engWorker = await makeWorker(createWorkerFn, oemEnum, 'eng');
    if (isInactive()) {
      await Promise.resolve(engWorker.terminate()).catch(() => {});
      throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
    }
    workerRef.current = engWorker;
    if (workerErrorDetail) throw Object.assign(new Error('worker_error'), { code: 'worker_error' });

    const themeKind = classifyScreenshotTheme(canvas);
    const invertPass1 = themeKind === 'dark';
    let pass1Canvas: HTMLCanvasElement | null = null;
    let pass2Canvas: HTMLCanvasElement | null = null;
    const collectedPasses: DonationOcrParseResult[] = [];
    let cropVerified: { value: number; replacedRawValue: number } | null = null;

    /**
     * Mandatory fail-closed Marathi status safety check.
     * - ALWAYS executes before returning `status: 'ready'`.
     * - Uses `eng+mar` worker against the primary polarity canvas.
     * - If the worker fails, times out, returns empty text, OR detects ANY Marathi/English
     *   failed/pending/refunded/cancelled status phrase, blocks receipt generation immediately.
     */
    const runMandatoryMarathiSafetyCheck = async (
      candidate: DonationOcrParseResult
    ): Promise<DonationOcrParseResult> => {
      if (candidate.status !== 'ready' && candidate.status !== 'unreadable_essential') {
        return candidate;
      }
      if (!pass1Canvas) {
        return {
          status: 'unreadable_essential',
          missingFields: ['amount', 'upiRef', 'paymentDate', 'paymentTime'],
          partial: {
            amount: null,
            upiRef: null,
            paymentDate: null,
            paymentTime: null,
            paymentDateTime: null,
            beneficiaryName: null,
          },
        };
      }
      await terminateActiveWorker();
      checkActive();
      emitProgress({ status: 'recognizing', progress: 88 });
      const marWorker = await makeWorker(createWorkerFn, oemEnum, ['eng', 'mar']);
      if (isInactive()) {
        await Promise.resolve(marWorker.terminate()).catch(() => {});
        throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
      }
      workerRef.current = marWorker;
      if (workerErrorDetail) {
        throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
      }
      checkActive();
      const marRun = await marWorker.recognize(pass1Canvas, {}, { text: true });
      checkActive();
      if (workerErrorDetail) {
        throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
      }
      const marText = marRun.data.text || '';
      const safetyVerdict = evaluateMarathiSafetyPass(marText);
      if (!safetyVerdict.safe) {
        if (safetyVerdict.reason === 'failed_or_pending') {
          return {
            status: 'failed_or_pending',
            detectedStatus: safetyVerdict.detectedStatus,
          };
        }
        // Fail closed when Marathi safety scan returned empty/unreadable text!
        return {
          status: 'unreadable_essential',
          missingFields: ['amount', 'upiRef', 'paymentDate', 'paymentTime'],
          partial: {
            amount: null,
            upiRef: null,
            paymentDate: null,
            paymentTime: null,
            paymentDateTime: null,
            beneficiaryName: null,
          },
        };
      }

      // Secondary header-banner scan: catches white-on-red / white-on-orange Marathi failed/refunded
      // headers on predominantly light/mixed cards where full-page polarity misses the top banner.
      let bannerCanvas: HTMLCanvasElement | null = null;
      try {
        bannerCanvas = buildInvertedBannerCanvas(canvas);
        await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.SINGLE_BLOCK }).catch(() => {});
        const bannerRun = await workerRef.current.recognize(bannerCanvas, {}, { text: true });
        if (workerErrorDetail) {
          throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
        }
        const bannerVerdict = evaluateMarathiSafetyPass(bannerRun.data.text || '');
        if (!bannerVerdict.safe && bannerVerdict.reason === 'failed_or_pending') {
          return {
            status: 'failed_or_pending',
            detectedStatus: bannerVerdict.detectedStatus,
          };
        }
      } finally {
        await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.AUTO }).catch(() => {});
        clearCanvas(bannerCanvas);
      }

      // When candidate was still missing an essential field (e.g. Marathi date/month/UTR/time),
      // prefer complete `eng+mar` output on Devanagari-dominant cards so English-only hallucinations
      // on Devanagari glyphs (e.g. "सकाळी ०९:१५" -> "TFG 01:24") cannot overwrite real Marathi fields.
      if (candidate.status === 'unreadable_essential') {
        const marParsed = parseDonationOcrText(marText);
        if (marParsed.status === 'failed_or_pending') {
          return marParsed;
        }
        const devanagariCount = (marText.match(/[\u0900-\u097F]/g) || []).length;
        if (marParsed.status === 'ready' && devanagariCount >= 12) {
          const explicitEngConflict = collectedPasses.some(p => {
            if (p.status === 'ready' && p.amountMeta?.explicitCurrency && p.data.amount !== marParsed.data.amount) {
              return true;
            }
            if (
              p.status === 'unreadable_essential' &&
              p.amountMeta?.explicitCurrency &&
              p.partial.amount !== null &&
              p.partial.amount !== marParsed.data.amount
            ) {
              return true;
            }
            return false;
          });
          if (explicitEngConflict) {
            collectedPasses.push(marParsed);
            return reconcileDonationOcrPasses(collectedPasses, cropVerified);
          }
          return reconcileDonationOcrPasses([marParsed], null);
        }
        collectedPasses.push(marParsed);
        return reconcileDonationOcrPasses(collectedPasses, cropVerified);
      }
      return candidate;
    };

    try {
      // Soft luminance preservation for dark themes avoids clipping colored headers / white labels
      pass1Canvas = buildPreprocessedCanvas(canvas, {
        invert: invertPass1,
        boostContrast: false,
        softPreserve: themeKind === 'dark',
      });
      emitProgress({ status: 'recognizing', progress: 42 });
      const firstRun = await workerRef.current.recognize(pass1Canvas, {}, { text: true, blocks: true });
      if (workerErrorDetail) throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
      if (aborted || timedOut || options.signal?.aborted) {
        throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
      }

      const firstParsed = parseDonationOcrText(firstRun.data.text || '');
      collectedPasses.push(firstParsed);

      // Immediately stop on failed / pending / cancelled / refunded screenshots
      if (firstParsed.status === 'failed_or_pending') {
        emitProgress({ status: 'parsing', progress: 98 });
        return firstParsed;
      }

      // If Pass 1 parsed an amount that lacked an unmistakable ₹ glyph (or may have fused ₹ into a digit),
      // verify its leftmost glyph pixel geometry on an isolated white-padded crop!
      const firstAmountMeta =
        firstParsed.status === 'ready' || firstParsed.status === 'unreadable_essential'
          ? firstParsed.amountMeta
          : null;
      if (firstAmountMeta && (!firstAmountMeta.explicitCurrency || firstAmountMeta.needsGlyphVerification)) {
        const lineBoxes = flattenLineBoxes(firstRun.data.blocks);
        cropVerified = await tryCropVerifyRupeeAmount(
          workerRef.current,
          pass1Canvas,
          lineBoxes,
          firstAmountMeta.value,
          psmEnum.SINGLE_LINE
        );
        if (aborted || timedOut || options.signal?.aborted) {
          throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
        }
      }

      const afterPass1 = reconcileDonationOcrPasses(collectedPasses, cropVerified);

      // If Pass 1 got ALL 4 essentials cleanly with explicit/pixel-verified currency,
      // STILL run the mandatory fail-closed Marathi status safety check before returning `ready`!
      if (afterPass1.status === 'ready' && afterPass1.amountMeta?.explicitCurrency) {
        const safeResult = await runMandatoryMarathiSafetyCheck(afterPass1);
        emitProgress({ status: 'parsing', progress: 98 });
        return safeResult;
      }

      // Pass 2: Opposite polarity (or boosted-contrast inverted pass for dark themes like Google Pay dark mode)
      pass2Canvas = buildPreprocessedCanvas(canvas, {
        invert: themeKind === 'dark' ? true : !invertPass1,
        boostContrast: true,
      });
      await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.AUTO }).catch(() => {});
      emitProgress({ status: 'recognizing', progress: 68 });
      const secondRun = await workerRef.current.recognize(pass2Canvas, {}, { text: true, blocks: true });
      if (workerErrorDetail) throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
      if (aborted || timedOut || options.signal?.aborted) {
        throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
      }

      const secondParsed = parseDonationOcrText(secondRun.data.text || '');
      collectedPasses.push(secondParsed);

      if (secondParsed.status === 'failed_or_pending') {
        emitProgress({ status: 'parsing', progress: 98 });
        return secondParsed;
      }

      // Run crop verification on Pass 2 if Pass 1 didn't already confirm the ₹ glyph
      if (!cropVerified) {
        const secondMeta =
          secondParsed.status === 'ready' || secondParsed.status === 'unreadable_essential'
            ? secondParsed.amountMeta
            : null;
        if (secondMeta && (!secondMeta.explicitCurrency || secondMeta.needsGlyphVerification)) {
          const lineBoxes = flattenLineBoxes(secondRun.data.blocks);
          cropVerified = await tryCropVerifyRupeeAmount(
            workerRef.current,
            pass2Canvas,
            lineBoxes,
            secondMeta.value,
            psmEnum.SINGLE_LINE
          );
        }
      }

      let reconciled = reconcileDonationOcrPasses(collectedPasses, cropVerified);

      // Colored-banner recovery pass: catches white hero amounts on solid green/teal/purple/blue
      // top headers (e.g. BHIM dark mode) that full-page grayscale inversion turns into mid-gray.
      if (reconciled.status === 'unreadable_essential' && reconciled.missingFields.includes('amount')) {
        let amountBannerCanvas: HTMLCanvasElement | null = null;
        try {
          amountBannerCanvas = buildInvertedBannerCanvas(canvas, 0.36, 0.06);
          await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.SPARSE_TEXT }).catch(() => {});
          const bannerAmountRun = await workerRef.current.recognize(amountBannerCanvas, {}, { text: true, blocks: true });
          if (workerErrorDetail) throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
          if (aborted || timedOut || options.signal?.aborted) {
            throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
          }
          const bannerParsed = parseDonationOcrText(bannerAmountRun.data.text || '');
          collectedPasses.push(bannerParsed);
          if (bannerParsed.status === 'failed_or_pending') {
            emitProgress({ status: 'parsing', progress: 98 });
            return bannerParsed;
          }
          if (!cropVerified) {
            const bMeta =
              bannerParsed.status === 'ready' || bannerParsed.status === 'unreadable_essential'
                ? bannerParsed.amountMeta
                : null;
            if (bMeta && (!bMeta.explicitCurrency || bMeta.needsGlyphVerification)) {
              const bBoxes = flattenLineBoxes(bannerAmountRun.data.blocks);
              cropVerified = await tryCropVerifyRupeeAmount(
                workerRef.current,
                amountBannerCanvas,
                bBoxes,
                bMeta.value,
                psmEnum.SINGLE_LINE
              );
            }
          }
          reconciled = reconcileDonationOcrPasses(collectedPasses, cropVerified);
        } finally {
          await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.AUTO }).catch(() => {});
          clearCanvas(amountBannerCanvas);
        }
      }

      // Tall dark-mode centered-hero recovery strip (e.g. Google Pay dark mode on 20:9/21:9 phones
      // where the large hero amount sits between 22%-48% height below avatar + payee header).
      if (
        themeKind === 'dark' &&
        reconciled.status === 'unreadable_essential' &&
        reconciled.missingFields.includes('amount')
      ) {
        let heroStripCanvas: HTMLCanvasElement | null = null;
        try {
          heroStripCanvas = buildInvertedBannerCanvas(canvas, 0.56, 0.14, 155);
          await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.SPARSE_TEXT }).catch(() => {});
          const heroRun = await workerRef.current.recognize(heroStripCanvas, {}, { text: true, blocks: true });
          if (workerErrorDetail) throw Object.assign(new Error('worker_error'), { code: 'worker_error' });
          if (aborted || timedOut || options.signal?.aborted) {
            throw rejectWithAbort(timedOut ? 'timeout' : 'cancelled');
          }
          const heroParsed = parseDonationOcrText(heroRun.data.text || '');
          collectedPasses.push(heroParsed);
          if (heroParsed.status === 'failed_or_pending') {
            emitProgress({ status: 'parsing', progress: 98 });
            return heroParsed;
          }
          if (!cropVerified) {
            const hMeta =
              heroParsed.status === 'ready' || heroParsed.status === 'unreadable_essential'
                ? heroParsed.amountMeta
                : null;
            if (hMeta && (!hMeta.explicitCurrency || hMeta.needsGlyphVerification)) {
              const hBoxes = flattenLineBoxes(heroRun.data.blocks);
              cropVerified = await tryCropVerifyRupeeAmount(
                workerRef.current,
                heroStripCanvas,
                hBoxes,
                hMeta.value,
                psmEnum.SINGLE_LINE
              );
            }
          }
          reconciled = reconcileDonationOcrPasses(collectedPasses, cropVerified);
        } finally {
          await workerRef.current.setParameters({ tessedit_pageseg_mode: psmEnum.AUTO }).catch(() => {});
          clearCanvas(heroStripCanvas);
        }
      }

      // Mandatory fail-closed Marathi status check whenever `ready` OR `unreadable_essential`
      // (closes Marathi failed-header bypass AND recovers Marathi date/UTR labels safely)
      if (reconciled.status === 'ready' || reconciled.status === 'unreadable_essential') {
        reconciled = await runMandatoryMarathiSafetyCheck(reconciled);
      }

      emitProgress({ status: 'parsing', progress: 98 });
      return reconciled;
    } finally {
      clearCanvas(pass1Canvas);
      clearCanvas(pass2Canvas);
    }
  };

  try {
    const result = await Promise.race([runWork(), abortPromise]);
    checkActive();
    return result;
  } catch (err) {
    if (aborted || options.signal?.aborted) {
      throw rejectWithAbort('cancelled');
    }
    if (timedOut) {
      throw rejectWithAbort('timeout');
    }
    const existingCode = (err as { code?: string })?.code;
    if (existingCode) throw err;
    if (isOfflineNow()) {
      throw Object.assign(new Error('offline'), { code: 'offline' });
    }
    throw Object.assign(new Error('ocr_failed'), { code: 'ocr_failed' });
  } finally {
    settled = true;
    if (options.signal && handleAbortRef) {
      options.signal.removeEventListener('abort', handleAbortRef);
      handleAbortRef = null;
    }
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    await terminateActiveWorker();
    clearCanvas(canvas);
  }
}
