/**
 * Calls to Gemini for the video analysis. Every call sends the real picture
 * or the real video; when that is not possible the caller gets an error or an
 * explicit "unavailable" result, never an estimate made up from the URL.
 */
import { type AudioAnalysis, type RawFrame, UNAVAILABLE_AUDIO, verbalMetrics } from "./metrics.ts";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const FRAME_MODEL = "gemini-3-pro-preview";
const VIDEO_MODEL = "gemini-2.5-flash";

/** Gemini accepts about 20 MB per request; base64 adds a third on top. */
export const MAX_INLINE_VIDEO_BYTES = 14 * 1024 * 1024;
const MAX_FRAMES_FROM_VIDEO = 30;

/** Raised for videos the server cannot analyse; the handler maps it to a 422. */
export class VideoNotSupportedError extends Error {}

const OBJECT_LABELS = "product, logo, cta, text_cta, face, person, text, other";

const FRAME_SCHEMA = `{
  "saliencyPoints": [{"x": 0-100, "y": 0-100, "weight": 0-1}],
  "objects": [{"label": "one of: ${OBJECT_LABELS}", "confidence": 0-1, "bbox": {"x": 0-100, "y": 0-100, "w": 0-100, "h": 0-100}}],
  "text": "visible text, empty string if none",
  "textLegibility": 0-1 or null when there is no text
}`;

const AUDIO_SCHEMA = `{
  "has_audio": true or false,
  "transcript": "everything that is spoken or sung, empty string if nothing",
  "sentiment": {"valence": -1 to 1, "arousal": 0 to 1, "dominant_emotion": "one word"},
  "dominant_emotions": [{"emotion": "one word", "duration_seconds": number}],
  "visual_sync": 0-1, how well sound and picture are synchronised,
  "tonal_coherence": 0-1, how well the emotional tone of the audio matches the picture,
  "has_subtitles": true or false,
  "subtitle_readability": 0-1 or null when there are no subtitles
}`;

export function youTubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? match[1] : null;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** The video itself, as a request part Gemini can watch and listen to. */
export async function buildVideoPart(videoUrl: string): Promise<Record<string, unknown>> {
  const id = youTubeId(videoUrl);
  if (id) {
    return { fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` } };
  }

  const response = await fetch(videoUrl);
  if (!response.ok) {
    throw new VideoNotSupportedError(`Não foi possível baixar o vídeo (HTTP ${response.status}).`);
  }
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_INLINE_VIDEO_BYTES) {
    await response.body?.cancel();
    throw new VideoNotSupportedError("Vídeo grande demais para ser analisado no servidor (limite de 14 MB).");
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_INLINE_VIDEO_BYTES) {
    throw new VideoNotSupportedError("Vídeo grande demais para ser analisado no servidor (limite de 14 MB).");
  }
  const contentType = response.headers.get("content-type") ?? "";
  const mimeType = contentType.startsWith("video/") ? contentType.split(";")[0] : "video/mp4";
  return { inlineData: { mimeType, data: toBase64(bytes) } };
}

async function generateJson(
  model: string,
  apiKey: string,
  parts: unknown[],
  options: { maxOutputTokens: number; timeoutMs: number; retries: number },
): Promise<any> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= options.retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const response = await fetch(`${API}/${model}:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: options.maxOutputTokens,
            responseMimeType: "application/json",
          },
        }),
      });

      if (response.status === 429 && attempt < options.retries) {
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
        continue;
      }

      const data = await response.json();
      if (data.error) throw new Error(`Gemini API error: ${data.error.message}`);

      const text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
      if (!text) throw new Error("Gemini returned no content");
      return JSON.parse(text);
    } catch (error) {
      lastError = error;
      if (attempt < options.retries) await new Promise((resolve) => setTimeout(resolve, 1000));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini request failed");
}

/** Attention prediction for one still extracted from the video. */
export function analyzeFrameImage(base64Image: string, apiKey: string): Promise<RawFrame> {
  return generateJson(
    FRAME_MODEL,
    apiKey,
    [
      {
        text: `Analyze this video frame for eye-tracking prediction. Return JSON:
${FRAME_SCHEMA}

Focus saliency on: faces, text/CTA, logos, contrast elements. Use 12-20 points.
Use "logo" for brand marks, "product" for the advertised product, "cta" for buttons and "text_cta" for call-to-action copy.`,
      },
      { inlineData: { mimeType: "image/jpeg", data: base64Image } },
    ],
    { maxOutputTokens: 1500, timeoutMs: 15000, retries: 2 },
  );
}

function normalizeAudio(raw: any, duration: number): AudioAnalysis {
  if (!raw || raw.has_audio === false) {
    // A silent video can still carry subtitles worth rating.
    const subtitles = raw?.has_subtitles && typeof raw.subtitle_readability === "number" ? raw.subtitle_readability : null;
    return { ...UNAVAILABLE_AUDIO, subtitle_readability: subtitles };
  }

  const num = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null;
  const transcript = typeof raw.transcript === "string" ? raw.transcript.trim() : "";
  const valence = num(raw.sentiment?.valence, -1, 1);
  const arousal = num(raw.sentiment?.arousal, 0, 1);

  return {
    available: true,
    transcript,
    sentiment: valence !== null && arousal !== null
      ? { valence, arousal, dominant_emotion: String(raw.sentiment?.dominant_emotion ?? "") }
      : null,
    // Measured from the transcript, not asked from the model.
    ...verbalMetrics(transcript, duration),
    visual_sync: num(raw.visual_sync, 0, 1),
    tonal_coherence: num(raw.tonal_coherence, 0, 1),
    subtitle_readability: raw.has_subtitles ? num(raw.subtitle_readability, 0, 1) : null,
    dominant_emotions: Array.isArray(raw.dominant_emotions)
      ? raw.dominant_emotions
        .filter((e: any) => typeof e?.emotion === "string")
        .map((e: any) => ({ emotion: e.emotion, duration: num(e.duration_seconds, 0, duration) ?? 0 }))
      : [],
  };
}

/**
 * Listens to the real audio track. Used when the frames were extracted in
 * the browser. Any failure yields UNAVAILABLE_AUDIO rather than a guess.
 */
export async function analyzeAudioTrack(videoUrl: string, duration: number, apiKey: string): Promise<AudioAnalysis> {
  try {
    const video = await buildVideoPart(videoUrl);
    const raw = await generateJson(
      VIDEO_MODEL,
      apiKey,
      [video, { text: `Listen to the audio track of this video and watch it. Return JSON:\n${AUDIO_SCHEMA}\n\nIf the video has no audio track or is silent, set "has_audio" to false.` }],
      { maxOutputTokens: 8192, timeoutMs: 90000, retries: 1 },
    );
    return normalizeAudio(raw, duration);
  } catch (error) {
    console.warn("Audio analysis unavailable:", error instanceof Error ? error.message : error);
    return UNAVAILABLE_AUDIO;
  }
}

export interface NativeVideoAnalysis {
  duration: number;
  frames: Array<{ timestamp: number; raw: RawFrame }>;
  audio: AudioAnalysis;
}

/**
 * Full analysis from the video file itself, for the cases where the browser
 * could not extract frames (server-triggered runs, YouTube links).
 */
export async function analyzeVideoNatively(videoUrl: string, apiKey: string): Promise<NativeVideoAnalysis> {
  const video = await buildVideoPart(videoUrl);
  const raw = await generateJson(
    VIDEO_MODEL,
    apiKey,
    [
      video,
      {
        text: `Watch this video with its audio and analyze it for eye-tracking prediction. Return JSON:
{
  "duration_seconds": exact length of the video in seconds,
  "frames": [{"timestamp": seconds from the start, ...frame}],
  "audio": ${AUDIO_SCHEMA}
}

Each frame has this shape:
${FRAME_SCHEMA}

Describe one frame per second, starting at 0. If the video is longer than ${MAX_FRAMES_FROM_VIDEO} seconds, describe ${MAX_FRAMES_FROM_VIDEO} frames evenly spaced over the whole video.
Focus saliency on: faces, text/CTA, logos, contrast elements. Use 8-12 points per frame.
Use "logo" for brand marks, "product" for the advertised product, "cta" for buttons and "text_cta" for call-to-action copy.
If the video has no audio track or is silent, set "has_audio" to false.`,
      },
    ],
    { maxOutputTokens: 32768, timeoutMs: 120000, retries: 1 },
  );

  const duration = Number(raw?.duration_seconds);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("frames: the model did not report the video duration");
  }

  const frames = (Array.isArray(raw.frames) ? raw.frames : [])
    .filter((f: any) => typeof f?.timestamp === "number" && f.timestamp >= 0 && f.timestamp <= duration + 1)
    .sort((a: any, b: any) => a.timestamp - b.timestamp)
    .map((f: any) => ({ timestamp: f.timestamp, raw: f as RawFrame }));

  return { duration, frames, audio: normalizeAudio(raw.audio, duration) };
}
