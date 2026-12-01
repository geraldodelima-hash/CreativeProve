import assert from "node:assert/strict";
import {
  calculateBaseScore,
  calculatePlatformFit,
  calculateVideoEyeTrackingMetrics,
  detectNarrativeStructure,
  type Frame,
  HEATMAP_GRID,
  safeZoneShare,
  saliencyPointsToHeatmap,
  SAFE_ZONE_MARGINS,
  toFrame,
  verbalMetrics,
  weightedMean,
} from "./metrics.ts";

const frameAt = (timestamp: number, y: number, extra: Record<string, unknown> = {}): Frame =>
  toFrame({ saliencyPoints: [{ x: 50, y, weight: 0.8 }], objects: [], text: "", ...extra }, timestamp, timestamp)!;

Deno.test("a frame without saliency points is not analysed, not invented", () => {
  assert.equal(toFrame({ saliencyPoints: [], objects: [] }, 0, 0), null);
  assert.equal(toFrame({}, 0, 0), null);
  assert.equal(saliencyPointsToHeatmap([]), null);
});

Deno.test("the same input always gives the same frame", () => {
  const raw = { saliencyPoints: [{ x: 20, y: 30, weight: 0.9 }, { x: 70, y: 60, weight: 0.4 }], objects: [{ label: "face" }], text: "Compre já", textLegibility: 0.9 };
  assert.deepEqual(toFrame(raw, 3, 3), toFrame(raw, 3, 3));
  const frame = toFrame(raw, 3, 3)!;
  assert.equal(frame.heatmap.length, HEATMAP_GRID);
  assert.equal(frame.faces.length, 1);
  assert.equal(frame.max_salience, 0.9);
  assert.equal(frame.text_legibility, 0.9);
  assert.equal(frame.color_variance, null);
});

Deno.test("text legibility is null when the frame has no text", () => {
  assert.equal(frameAt(0, 50, { textLegibility: 0.9 }).text_legibility, null);
});

Deno.test("weightedMean ignores missing parts and re-weights the rest", () => {
  assert.equal(weightedMean([[0.8, 0.5], [null, 0.5]]), 0.8);
  assert.equal(weightedMean([[null, 1], [undefined, 1]]), null);
  assert.equal(weightedMean([[1, 1], [0, 3]]), 0.25);
});

Deno.test("safe zone share is 1 in the centre and drops at the edges", () => {
  const centre = frameAt(0, 50).heatmap;
  const top = frameAt(0, 2).heatmap;
  const stories = SAFE_ZONE_MARGINS.stories;
  assert.ok(safeZoneShare(centre, stories)! > 0.99);
  assert.ok(safeZoneShare(top, stories)! < 0.6);
  // No margins means everything is inside.
  assert.equal(safeZoneShare(top, { top: 0, bottom: 0, left: 0, right: 0 }), 1);
});

Deno.test("platform fit is deterministic and penalises content under the story interface", () => {
  const centred = [frameAt(0, 50), frameAt(1, 50)];
  const atTop = [frameAt(0, 2), frameAt(1, 2)];
  assert.deepEqual(calculatePlatformFit(centred), calculatePlatformFit(centred));
  const a = calculatePlatformFit(centred).safezone_alignment;
  const b = calculatePlatformFit(atTop).safezone_alignment;
  assert.ok(a.stories! > b.stories!);
  assert.ok(b.stories! < b.meta_feed!);
});

Deno.test("narrative clarity only averages the thirds that have frames", () => {
  const n = detectNarrativeStructure([frameAt(0, 50)], 30);
  assert.equal(n.story_arc.tension.clarity, null);
  assert.equal(n.story_arc.resolution.clarity, null);
  assert.equal(n.clarity, 0.8);
});

Deno.test("speech rate comes from the transcript and the duration", () => {
  assert.deepEqual(verbalMetrics("um dois três quatro cinco seis", 3), { words_per_second: 2, verbal_density_score: 0.57 });
  assert.deepEqual(verbalMetrics(null, 10), { words_per_second: null, verbal_density_score: null });
  assert.deepEqual(verbalMetrics("", 10), { words_per_second: null, verbal_density_score: null });
});

const scoreInput = {
  narrativeClarity: 0.8,
  tonalCoherence: 0.6,
  hookVisibility: 1,
  textLegibility: 0.9,
  clutterAvg: 0.05,
  clutterPenalty: 0,
  subtitleReadability: 0.7,
  verbalDensity: 0.5,
  logoDwell: 5,
  brandObjectDwell: 15,
  safezoneAlignment: { meta_feed: 0.9, stories: 0.8, youtube: 0.9 },
  rhythmToleranceMeta: 0.7,
};

Deno.test("base score reproduces the original weighting when everything is measured", () => {
  const { total, breakdown } = calculateBaseScore(scoreInput);
  assert.equal(breakdown.emotional_resonance, 68); // 0.8*0.4 + 0.6*0.6
  assert.equal(breakdown.message_clarity, Math.round(((1 * 1.5 * 0.35 + 0.9 * 0.3 + 1 * 0.25 + 0.7 * 0.1) * 100) / 1.175));
  assert.equal(breakdown.brand_integrity, 75);
  assert.equal(breakdown.platform_fit, 87);
  assert.equal(breakdown.creative_edge, 65);
  assert.equal(breakdown.aging_fatigue, 98);
  assert.deepEqual(breakdown.unavailable_inputs, []);
  assert.ok(breakdown.performance_projection! > 1, "projection is on a 0-100 scale");
  assert.ok(total! > 0 && total! <= 100);
});

Deno.test("base score without audio drops those inputs instead of defaulting them", () => {
  const { total, breakdown } = calculateBaseScore({ ...scoreInput, tonalCoherence: null, subtitleReadability: null, verbalDensity: null });
  assert.equal(breakdown.emotional_resonance, 80); // narrative clarity alone
  assert.equal(breakdown.creative_edge, 70); // rhythm alone
  assert.deepEqual(breakdown.unavailable_inputs, ["tonal_coherence", "subtitle_readability", "verbal_density"]);
  assert.ok(Number.isFinite(total));
});

Deno.test("eye-tracking aggregate reports a missing CTA as null", () => {
  const frames = [frameAt(0, 50), frameAt(1, 50), frameAt(5, 50, { objects: [{ label: "logo", confidence: 0.9 }] })];
  const m = calculateVideoEyeTrackingMetrics(frames, { logo_dwell: 0.9 });
  assert.equal(m.ctaSalience, null);
  assert.equal(m.hookVisibility0_2s, 80);
  assert.equal(m.readabilityRatio, 100);
  const withCta = calculateVideoEyeTrackingMetrics([frameAt(0, 50, { objects: [{ label: "cta" }] })], { logo_dwell: 0 });
  assert.equal(withCta.ctaSalience, 80);
});
