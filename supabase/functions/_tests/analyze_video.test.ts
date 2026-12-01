// End-to-end behaviour of analyze-video with the Gemini API replaced by
// canned answers. Run with `npm run test:functions`.
import assert from "node:assert/strict";
import { resetDb } from "./stubs/supabase.ts";

Deno.env.set("SUPABASE_URL", "http://localhost:1");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
Deno.env.set("GOOGLE_AI_STUDIO_API_KEY", "test-key");

await import(new URL("../analyze-video/index.ts", import.meta.url).href);
const handler = (globalThis as any).__handler as (req: Request) => Promise<Response>;

const FRAME = {
  saliencyPoints: [{ x: 50, y: 40, weight: 0.9 }, { x: 30, y: 70, weight: 0.5 }],
  objects: [{ label: "logo", confidence: 0.8 }, { label: "face", confidence: 0.9 }],
  text: "Compre agora",
  textLegibility: 0.8,
};
const AUDIO = {
  has_audio: true,
  transcript: "um dois três quatro cinco seis",
  sentiment: { valence: 0.4, arousal: 0.6, dominant_emotion: "joy" },
  dominant_emotions: [{ emotion: "joy", duration_seconds: 2 }],
  visual_sync: 0.7,
  tonal_coherence: 0.65,
  has_subtitles: false,
  subtitle_readability: null,
};

const gemini = (json: unknown) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] }));

interface Scenario {
  frame?: () => Response;
  video?: () => Response;
  download?: () => Response;
}

/** Replaces the network, records Gemini requests and silences the function's logs. */
async function run(scenario: Scenario, body: Record<string, unknown>) {
  const db = resetDb();
  db.rows.creatives = { id: "c1", file_url: "https://files.test/ad.mp4", file_type: "video/mp4" };
  const requests: Array<{ model: string; parts: any[] }> = [];

  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("generativelanguage.googleapis.com")) {
      const model = url.match(/models\/([^:]+):/)![1];
      const parts = JSON.parse(String(init!.body)).contents[0].parts;
      requests.push({ model, parts });
      const isVideoCall = parts.some((p: any) => p.fileData || p.inlineData?.mimeType?.startsWith("video/"));
      return isVideoCall ? (scenario.video ?? (() => gemini(AUDIO)))() : (scenario.frame ?? (() => gemini(FRAME)))();
    }
    return (scenario.download ?? (() => new Response(new Uint8Array(1024), { headers: { "content-type": "video/mp4" } })))();
  }) as typeof fetch;

  const log = console.log, warn = console.warn, error = console.error;
  console.log = console.warn = console.error = () => {};
  try {
    const response = await handler(new Request("http://test/analyze-video", {
      method: "POST",
      headers: { Authorization: "Bearer user-token", "Content-Type": "application/json" },
      body: JSON.stringify({ creative_id: "c1", ...body }),
    }));
    const analysis = db.writes.find((w) => w.table === "video_analysis" && w.op === "insert")?.payload;
    const frames = db.writes.find((w) => w.table === "video_frames" && w.op === "insert")?.payload;
    const score = db.writes.find((w) => w.table === "creative_base_scores")?.payload;
    return { status: response.status, json: await response.json(), analysis, frames, score, requests, writes: db.writes };
  } finally {
    globalThis.fetch = realFetch;
    console.log = log; console.warn = warn; console.error = error;
  }
}

const clientFrames = { video_url: "https://files.test/ad.mp4", frames: ["data:image/jpeg;base64,AAAA", "data:image/jpeg;base64,BBBB", "data:image/jpeg;base64,CCCC"], duration: 3 };
const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test({ ...opts, name: "browser frames: every still and the real audio track are analysed", fn: async () => {
  const r = await run({}, clientFrames);
  assert.equal(r.status, 200);
  assert.equal(r.requests.filter((q) => q.parts.some((p) => p.inlineData?.mimeType === "image/jpeg")).length, 3);
  const audioCall = r.requests.find((q) => q.parts.some((p) => p.inlineData?.mimeType === "video/mp4"));
  assert.ok(audioCall, "the video file itself is sent for the audio analysis");
  assert.equal(r.analysis.frame_analysis_summary.source, "client_frames");
  assert.equal(r.analysis.frame_analysis_summary.frames_analyzed, 3);
  assert.equal(r.analysis.frame_analysis_summary.audio_available, true);
  assert.equal(r.analysis.audio_transcript, AUDIO.transcript);
  assert.equal(r.analysis.words_per_second, 2); // 6 words over 3 seconds
  assert.equal(r.analysis.tonal_coherence, 0.65);
  assert.equal(r.frames.length, 3);
  assert.deepEqual(Object.keys(r.analysis.safezone_alignment).sort(), ["meta_feed", "stories", "youtube"]);
}});

Deno.test({ ...opts, name: "the same model answers always produce the same stored numbers", fn: async () => {
  const a = await run({}, clientFrames);
  const b = await run({}, clientFrames);
  assert.deepEqual(a.analysis, b.analysis);
  assert.deepEqual(a.frames, b.frames);
  assert.deepEqual(a.score, b.score);
}});

Deno.test({ ...opts, name: "audio failure is reported as unavailable, never filled in", fn: async () => {
  const r = await run({ video: () => new Response(JSON.stringify({ error: { message: "quota" } })) }, clientFrames);
  assert.equal(r.status, 200);
  assert.equal(r.analysis.frame_analysis_summary.audio_available, false);
  for (const field of ["audio_transcript", "audio_sentiment", "words_per_second", "verbal_density_score", "tonal_coherence", "visual_audio_sync", "subtitle_readability"]) {
    assert.equal(r.analysis[field], null, field);
  }
  assert.deepEqual(r.score.score_breakdown.unavailable_inputs, ["tonal_coherence", "subtitle_readability", "verbal_density"]);
  assert.ok(Number.isFinite(r.score.base_score));
}});

Deno.test({ ...opts, name: "a silent video has no audio metrics", fn: async () => {
  const r = await run({ video: () => gemini({ has_audio: false, has_subtitles: true, subtitle_readability: 0.9 }) }, clientFrames);
  assert.equal(r.analysis.frame_analysis_summary.audio_available, false);
  assert.equal(r.analysis.audio_transcript, null);
  assert.equal(r.analysis.subtitle_readability, 0.9);
}});

Deno.test({ ...opts, name: "failed frames are dropped and counted", fn: async () => {
  let n = 0;
  const r = await run({ frame: () => (++n === 2 ? gemini({ saliencyPoints: [] }) : gemini(FRAME)) }, clientFrames);
  assert.equal(r.status, 200);
  assert.equal(r.analysis.frame_analysis_summary.frames_requested, 3);
  assert.equal(r.analysis.frame_analysis_summary.frames_analyzed, 2);
  assert.equal(r.frames.length, 2);
}});

Deno.test({ ...opts, name: "when no frame can be analysed the request fails and stores nothing", fn: async () => {
  const r = await run({ frame: () => new Response(JSON.stringify({ error: { message: "bad image" } })) }, clientFrames);
  assert.equal(r.status, 500);
  assert.equal(r.writes.length, 0);
}});

Deno.test({ ...opts, name: "without browser frames the video file itself is analysed", fn: async () => {
  const native = { duration_seconds: 2, frames: [{ timestamp: 0, ...FRAME }, { timestamp: 1, ...FRAME }], audio: AUDIO };
  const r = await run({ video: () => gemini(native) }, { video_url: "https://files.test/ad.mp4" });
  assert.equal(r.status, 200);
  assert.equal(r.requests.length, 1);
  assert.equal(r.analysis.frame_analysis_summary.source, "gemini_video");
  assert.equal(r.analysis.duration_seconds, 2);
  assert.equal(r.analysis.total_frames, 2);
  assert.equal(r.analysis.words_per_second, 3);
}});

Deno.test({ ...opts, name: "a YouTube link is passed to the model, not guessed from its id", fn: async () => {
  const native = { duration_seconds: 1, frames: [{ timestamp: 0, ...FRAME }], audio: { has_audio: false } };
  const r = await run({ video: () => gemini(native), download: () => { throw new Error("must not download YouTube pages"); } },
    { youtube_url: "https://www.youtube.com/shorts/abc123XYZ_-" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.requests[0].parts[0], { fileData: { fileUri: "https://www.youtube.com/watch?v=abc123XYZ_-" } });
}});

Deno.test({ ...opts, name: "a video too large for the server is refused with a clear code", fn: async () => {
  const r = await run({ download: () => new Response(null, { headers: { "content-length": String(50 * 1024 * 1024) } }) },
    { video_url: "https://files.test/big.mp4" });
  assert.equal(r.status, 422);
  assert.equal(r.json.code, "VIDEO_NOT_SUPPORTED");
  assert.equal(r.writes.length, 0);
}});

Deno.test({ ...opts, name: "a model answer without duration or frames is an error", fn: async () => {
  assert.equal((await run({ video: () => gemini({ frames: [] }) }, { video_url: "https://files.test/ad.mp4" })).status, 500);
  assert.equal((await run({ video: () => gemini({ duration_seconds: 5, frames: [] }) }, { video_url: "https://files.test/ad.mp4" })).status, 500);
}});
