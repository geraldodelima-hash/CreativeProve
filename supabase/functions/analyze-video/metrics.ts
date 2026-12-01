/**
 * Pure calculations for the video analysis. Nothing here calls a model or
 * the database, so every number can be traced back to its inputs.
 *
 * Rule for this module: a metric whose input is missing is reported as
 * `null`. It is never replaced by a plausible-looking default, and scores
 * built on top of it are re-weighted over the components that do exist.
 */

export const HEATMAP_GRID = 12;

export interface SaliencyPoint {
  x: number;
  y: number;
  weight: number;
}

export interface DetectedObject {
  label: string;
  confidence?: number;
  bbox?: { x: number; y: number; w: number; h: number };
}

/** What the vision model returns for one frame, before normalisation. */
export interface RawFrame {
  timestamp?: number;
  saliencyPoints?: SaliencyPoint[];
  objects?: DetectedObject[];
  text?: string;
  /** Model's 0-1 rating of how readable the on-screen text is; null without text. */
  textLegibility?: number | null;
}

export interface Frame {
  index: number;
  timestamp: number;
  heatmap: number[][];
  objects: DetectedObject[];
  ocr_text: string;
  /** 0-1 as rated by the vision model, null when the frame has no text. */
  text_legibility: number | null;
  text_boxes: unknown[];
  colors: unknown[];
  color_variance: number | null;
  object_density: number;
  avg_salience: number;
  max_salience: number;
  faces: DetectedObject[];
}

export interface AudioAnalysis {
  /** False when the audio track could not be analysed or does not exist. */
  available: boolean;
  transcript: string | null;
  sentiment: { valence: number; arousal: number; dominant_emotion: string } | null;
  words_per_second: number | null;
  verbal_density_score: number | null;
  visual_sync: number | null;
  /** Model's 0-1 rating of how well the audio tone matches the picture. */
  tonal_coherence: number | null;
  subtitle_readability: number | null;
  dominant_emotions: Array<{ emotion: string; duration: number }>;
}

export const UNAVAILABLE_AUDIO: AudioAnalysis = {
  available: false,
  transcript: null,
  sentiment: null,
  words_per_second: null,
  verbal_density_score: null,
  visual_sync: null,
  tonal_coherence: null,
  subtitle_readability: null,
  dominant_emotions: [],
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/**
 * Weighted mean over the parts that have a value. Returns null when none do,
 * so a missing input shrinks the basis of a score instead of dragging it down
 * (or propping it up) with an invented figure.
 */
export function weightedMean(parts: Array<[number | null | undefined, number]>): number | null {
  let sum = 0;
  let weight = 0;
  for (const [value, w] of parts) {
    if (!isNum(value)) continue;
    sum += value * w;
    weight += w;
  }
  return weight > 0 ? sum / weight : null;
}

/** Spreads the model's saliency points over a grid with a gaussian falloff. */
export function saliencyPointsToHeatmap(points: SaliencyPoint[]): number[][] | null {
  const valid = (points ?? []).filter((p) => isNum(p?.x) && isNum(p?.y) && isNum(p?.weight));
  if (valid.length === 0) return null;

  const heatmap = Array.from({ length: HEATMAP_GRID }, () => Array(HEATMAP_GRID).fill(0));
  for (const point of valid) {
    const gridX = Math.min(HEATMAP_GRID - 1, Math.max(0, Math.floor((point.x / 100) * HEATMAP_GRID)));
    const gridY = Math.min(HEATMAP_GRID - 1, Math.max(0, Math.floor((point.y / 100) * HEATMAP_GRID)));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const y = gridY + dy;
        const x = gridX + dx;
        if (y < 0 || y >= HEATMAP_GRID || x < 0 || x >= HEATMAP_GRID) continue;
        const falloff = Math.exp(-Math.sqrt(dx * dx + dy * dy) / 1.5);
        heatmap[y][x] = Math.min(1, heatmap[y][x] + clamp01(point.weight) * falloff);
      }
    }
  }
  return heatmap;
}

/**
 * Turns one model answer into a frame record. Returns null when the model
 * gave no usable saliency points: that frame counts as not analysed.
 */
export function toFrame(raw: RawFrame, index: number, timestamp: number): Frame | null {
  const points = (raw?.saliencyPoints ?? []).filter((p) => isNum(p?.weight));
  const heatmap = saliencyPointsToHeatmap(points);
  if (!heatmap) return null;

  const objects = Array.isArray(raw.objects) ? raw.objects.filter((o) => typeof o?.label === "string") : [];
  const weights = points.map((p) => clamp01(p.weight));
  const text = typeof raw.text === "string" ? raw.text : "";

  return {
    index,
    timestamp,
    heatmap,
    objects,
    ocr_text: text,
    text_legibility: text.trim() && isNum(raw.textLegibility) ? clamp01(raw.textLegibility) : null,
    text_boxes: [],
    colors: [],
    // Colour variance is not measured: the model is not asked for it.
    color_variance: null,
    object_density: objects.length / 100,
    avg_salience: weights.reduce((a, b) => a + b, 0) / weights.length,
    max_salience: Math.max(...weights),
    faces: objects.filter((o) => o.label === "face"),
  };
}

export function detectNarrativeStructure(frames: Frame[], duration: number) {
  const third = duration / 3;
  const clarityOf = (subset: Frame[]) => mean(subset.map((f) => f.avg_salience));

  const setup = clarityOf(frames.filter((f) => f.timestamp < third));
  const tension = clarityOf(frames.filter((f) => f.timestamp >= third && f.timestamp < third * 2));
  const resolution = clarityOf(frames.filter((f) => f.timestamp >= third * 2));

  return {
    story_arc: {
      setup: { start: 0, end: third, clarity: setup },
      tension: { start: third, end: third * 2, clarity: tension },
      resolution: { start: third * 2, end: duration, clarity: resolution },
    },
    clarity: mean([setup, tension, resolution].filter(isNum)),
  };
}

export function calculateAttentionMetrics(frames: Frame[]) {
  const hookPoints = [...frames]
    .sort((a, b) => b.avg_salience - a.avg_salience)
    .slice(0, 3)
    .map((f) => ({ frame_index: f.index, timestamp: f.timestamp, avg_salience: f.avg_salience }));

  const firstTwoSeconds = frames.filter((f) => f.timestamp < 2);
  const withBrandCue = firstTwoSeconds.filter((f) =>
    f.objects.some((o) => ["product", "logo", "cta", "text_cta"].includes(o.label))
  );

  return {
    hook_points: hookPoints,
    hook_visibility: firstTwoSeconds.length ? withBrandCue.length / firstTwoSeconds.length : null,
    // Average over the frames that actually show text; null when none do.
    text_legibility: mean(frames.map((f) => f.text_legibility).filter(isNum)),
    avg_salience: mean(frames.map((f) => f.avg_salience)),
  };
}

export function calculateBrandPresence(frames: Frame[]) {
  let logoFrames = 0;
  let logoConfidence = 0;
  let productFrames = 0;
  let productConfidence = 0;

  const logoTimeline = frames.map((f) => {
    const logo = f.objects.find((o) => o.label === "logo");
    if (logo) {
      logoFrames++;
      logoConfidence += isNum(logo.confidence) ? logo.confidence : 0.5;
    }
    const product = f.objects.find((o) => o.label === "product");
    if (product) {
      productFrames++;
      productConfidence += isNum(product.confidence) ? product.confidence : 0.5;
    }
    return { timestamp: f.timestamp, visible: !!logo, confidence: logo?.confidence ?? 0 };
  });

  return {
    logo_dwell: logoFrames * (logoConfidence / Math.max(logoFrames, 1)),
    brand_object_dwell: productFrames * (productConfidence / Math.max(productFrames, 1)),
    logo_timeline: logoTimeline,
  };
}

/**
 * Share of the frame each placement keeps clear of interface elements,
 * as margins measured from each edge.
 *
 * ASSUMPTIONS, to be tuned by whoever owns the methodology:
 * - stories: Meta asks advertisers to keep about 14% at the top and at the
 *   bottom of a 9:16 story free of text and logos.
 * - meta_feed / youtube: no published overlay, so the broadcast "title safe"
 *   convention (5% from every edge) is used.
 */
export const SAFE_ZONE_MARGINS: Record<string, { top: number; bottom: number; left: number; right: number }> = {
  meta_feed: { top: 0.05, bottom: 0.05, left: 0.05, right: 0.05 },
  stories: { top: 0.14, bottom: 0.14, left: 0, right: 0 },
  youtube: { top: 0.05, bottom: 0.05, left: 0.05, right: 0.05 },
};

/** Length of the overlap between a grid cell [i, i+1) and [from, to), in cells. */
function overlap(i: number, from: number, to: number): number {
  return Math.max(0, Math.min(i + 1, to) - Math.max(i, from));
}

/**
 * Fraction of the predicted attention that falls inside a safe zone.
 * 1 means nothing salient sits where the platform draws its interface.
 */
export function safeZoneShare(
  heatmap: number[][],
  margins: { top: number; bottom: number; left: number; right: number },
): number | null {
  const rows = heatmap.length;
  const cols = heatmap[0]?.length ?? 0;
  let inside = 0;
  let total = 0;
  for (let y = 0; y < rows; y++) {
    const rowShare = overlap(y, margins.top * rows, (1 - margins.bottom) * rows);
    for (let x = 0; x < cols; x++) {
      const colShare = overlap(x, margins.left * cols, (1 - margins.right) * cols);
      total += heatmap[y][x];
      inside += heatmap[y][x] * rowShare * colShare;
    }
  }
  return total > 0 ? inside / total : null;
}

export function calculatePlatformFit(frames: Frame[]) {
  const safezoneAlignment: Record<string, number | null> = {};
  for (const [platform, margins] of Object.entries(SAFE_ZONE_MARGINS)) {
    const shares = frames.map((f) => safeZoneShare(f.heatmap, margins)).filter(isNum);
    const avg = mean(shares);
    safezoneAlignment[platform] = avg === null ? null : Math.round(avg * 1000) / 1000;
  }

  // Proxy for editing pace: how much the average salience moves between
  // consecutive sampled frames. It is not a count of actual cuts.
  const salienceShift = frames.length > 1
    ? frames.reduce((sum, f, i) => (i === 0 ? 0 : sum + Math.abs(f.avg_salience - frames[i - 1].avg_salience)), 0) / frames.length
    : 0;
  const cutsPerMin = salienceShift * 60;

  return {
    safezone_alignment: safezoneAlignment,
    rhythm_fit: {
      meta: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin > 30 ? 0.9 : 0.7 },
      stories: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin > 40 ? 0.95 : 0.75 },
      youtube: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin < 25 ? 0.9 : 0.8 },
    },
  };
}

export function calculateVisualClutter(frames: Frame[]) {
  // Object density is the only measured input (colour variance is not
  // measured), with the original penalty threshold of 0.3.
  const avgClutter = mean(frames.map((f) => f.object_density)) ?? 0;
  return {
    avg_clutter: avgClutter,
    penalty: avgClutter > 0.3 ? (avgClutter - 0.3) * 0.5 : 0,
  };
}

/** Speech rate from the real transcript and the real duration. */
export function verbalMetrics(transcript: string | null, duration: number) {
  if (!transcript || !isNum(duration) || duration <= 0) {
    return { words_per_second: null, verbal_density_score: null };
  }
  const words = transcript.trim().split(/\s+/).filter(Boolean).length;
  const wps = words / duration;
  // 3.5 words per second (210 wpm) is treated as a saturated voice-over.
  return {
    words_per_second: Math.round(wps * 100) / 100,
    verbal_density_score: Math.round(clamp01(wps / 3.5) * 100) / 100,
  };
}

export interface BaseScoreInput {
  narrativeClarity: number | null;
  tonalCoherence: number | null;
  hookVisibility: number | null;
  textLegibility: number | null;
  clutterAvg: number;
  clutterPenalty: number;
  subtitleReadability: number | null;
  verbalDensity: number | null;
  logoDwell: number;
  brandObjectDwell: number;
  safezoneAlignment: Record<string, number | null>;
  rhythmToleranceMeta: number | null;
}

export function calculateBaseScore(input: BaseScoreInput) {
  const pct = (n: number | null) => (n === null ? null : n * 100);
  const unavailable: string[] = [];

  const emotional = pct(weightedMean([
    [input.narrativeClarity, 0.4],
    [input.tonalCoherence, 0.6],
  ]));

  // The hook counts 1.5x, as in the original formula.
  const clarity = pct(weightedMean([
    [input.hookVisibility, 0.35 * 1.5],
    [input.textLegibility, 0.3],
    [1 - input.clutterPenalty, 0.25],
    [input.subtitleReadability, 0.1],
  ]));

  const brand = (Math.min(input.logoDwell / 10, 1) * 0.5 + Math.min(input.brandObjectDwell / 15, 1) * 0.5) * 100;

  const platform = pct(mean(Object.values(input.safezoneAlignment).filter(isNum)));

  const edge = pct(weightedMean([
    [input.tonalCoherence, 0.5],
    [input.rhythmToleranceMeta, 0.5],
  ]));

  const densityPenalty = isNum(input.verbalDensity) && input.verbalDensity > 0.8 ? 0.2 : 0;
  const fatigue = (1 - input.clutterAvg * 0.5 - densityPenalty) * 100;

  if (input.tonalCoherence === null) unavailable.push("tonal_coherence");
  if (input.subtitleReadability === null) unavailable.push("subtitle_readability");
  if (input.verbalDensity === null) unavailable.push("verbal_density");

  const performance = weightedMean([
    [emotional, 0.3],
    [clarity, 0.35],
    [brand, 0.15],
    [platform, 0.1],
    [edge, 0.1],
  ]);

  const total = weightedMean([
    [emotional, 0.25],
    [clarity, 0.25],
    [brand, 0.2],
    [platform, 0.15],
    [edge, 0.1],
    [fatigue, 0.05],
  ]);

  const round = (n: number | null) => (n === null ? null : Math.round(n));
  return {
    total: round(total),
    breakdown: {
      emotional_resonance: round(emotional),
      message_clarity: round(clarity),
      brand_integrity: round(brand),
      platform_fit: round(platform),
      creative_edge: round(edge),
      aging_fatigue: round(fatigue),
      performance_projection: round(performance),
      // Inputs that could not be measured and were left out of the weighting.
      unavailable_inputs: unavailable,
    },
  };
}

/** Aggregated attention metrics in the shape CRS+ v13.1 expects. */
export function calculateVideoEyeTrackingMetrics(
  frames: Frame[],
  brandMetrics: { logo_dwell: number },
) {
  const n = frames.length;

  const focusEfficiency = frames.reduce((sum, f) => {
    const hasFocus = f.faces.length > 0 || f.objects.some((o) => o.label === "cta" || o.label === "text_cta");
    return sum + f.max_salience * 100 * (hasFocus ? 1.2 : 1.0);
  }, 0) / (n * 1.2);

  const salienceMean = frames.reduce((sum, f) => sum + f.avg_salience, 0) / n;
  const salienceVariance = frames.reduce((sum, f) => sum + (f.avg_salience - salienceMean) ** 2, 0) / n;
  const eyePathCoherence = Math.max(0, 100 - Math.sqrt(salienceVariance) * 200);

  const hookFrames = frames.filter((f) => f.timestamp <= 2);
  const hookSalience = hookFrames.length
    ? (hookFrames.reduce((sum, f) => sum + f.max_salience, 0) / hookFrames.length) * 100
    : null;
  const temporalAttentionWeight = hookSalience === null ? focusEfficiency : (hookSalience * 2) / 3 + focusEfficiency / 3;

  const attentionWasteIndex = (frames.reduce((sum, f) => {
    const cells = f.heatmap.flat();
    return sum + cells.filter((v) => v < 0.2).length / cells.length;
  }, 0) / n) * 100;

  // A frame counts as readable when it has no text or its text is rated >= 0.7.
  const readableFrames = frames.filter((f) => f.text_legibility === null || f.text_legibility >= 0.7).length;
  const visualCompetitionIndex = frames.reduce((sum, f) => sum + f.object_density, 0) / n;

  const ctaFrames = frames.filter((f) => f.objects.some((o) => o.label === "cta" || o.label === "text_cta"));
  const ctaSalience = ctaFrames.length
    ? (ctaFrames.reduce((sum, f) => sum + f.max_salience, 0) / ctaFrames.length) * 100
    : null;

  const r1 = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
  return {
    focusEfficiency: r1(focusEfficiency),
    eyePathCoherence: r1(eyePathCoherence),
    temporalAttentionWeight: r1(temporalAttentionWeight),
    attentionWasteIndex: r1(attentionWasteIndex),
    brandVisibilityTime: r1(brandMetrics.logo_dwell),
    readabilityRatio: r1((readableFrames / n) * 100),
    visualCompetitionIndex: Math.round(visualCompetitionIndex * 100) / 100,
    // Peak salience over the first two seconds, on the same 0-100 scale as the rest.
    hookVisibility0_2s: r1(hookSalience),
    // Null when the video has no call to action, instead of a default score.
    ctaSalience: r1(ctaSalience),
    logoDwellTime: r1(brandMetrics.logo_dwell),
  };
}
