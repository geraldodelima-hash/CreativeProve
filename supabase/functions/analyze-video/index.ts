import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { requireUser } from "../_shared/auth.ts";
import {
  analyzeAudioTrack,
  analyzeFrameImage,
  analyzeVideoNatively,
  VideoNotSupportedError,
} from "./gemini.ts";
import {
  type AudioAnalysis,
  calculateAttentionMetrics,
  calculateBaseScore,
  calculateBrandPresence,
  calculatePlatformFit,
  calculateVideoEyeTrackingMetrics,
  calculateVisualClutter,
  detectNarrativeStructure,
  type Frame,
  toFrame,
} from "./metrics.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Video analysis.
 *
 * Two sources of truth, both real:
 * - `client_frames`: stills extracted in the browser (1 per second), each
 *   analysed as an image; the audio track is analysed from the video file.
 * - `gemini_video`: no stills were sent, so the video file (or public YouTube
 *   link) is given to Gemini, which watches and listens to it.
 *
 * If neither works the request fails. There is no synthetic fallback.
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative_id, video_url, youtube_url, frames: clientFrames, duration: clientDuration } = await req.json();

    if (!creative_id || (!video_url && !youtube_url)) {
      throw new Error('creative_id and video_url or youtube_url required');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const googleAiKey = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    if (!googleAiKey) {
      throw new Error('GOOGLE_AI_STUDIO_API_KEY not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: creative } = await supabase
      .from('creatives')
      .select('*')
      .eq('id', creative_id)
      .single();

    if (!creative) {
      throw new Error('Creative not found');
    }

    const finalVideoUrl = video_url || youtube_url || creative.file_url;
    console.log('Starting video analysis for creative:', creative_id);

    let source: 'client_frames' | 'gemini_video';
    let duration: number;
    let framesRequested: number;
    let frames: Frame[];
    let audio: AudioAnalysis;

    if (Array.isArray(clientFrames) && clientFrames.length > 0 && Number(clientDuration) > 0) {
      source = 'client_frames';
      duration = Number(clientDuration);
      framesRequested = clientFrames.length;
      // Frames and audio do not depend on each other, so they run together.
      [frames, audio] = await Promise.all([
        analyzeExtractedFrames(clientFrames, duration, googleAiKey),
        analyzeAudioTrack(finalVideoUrl, duration, googleAiKey),
      ]);
    } else {
      source = 'gemini_video';
      const native = await analyzeVideoNatively(finalVideoUrl, googleAiKey);
      duration = native.duration;
      framesRequested = native.frames.length;
      frames = native.frames
        .map((f, i) => toFrame(f.raw, i, f.timestamp))
        .filter((f): f is Frame => f !== null);
      audio = native.audio;
    }

    if (frames.length === 0) {
      throw new Error('frames: no frame of this video could be analysed');
    }
    console.log(`Analysed ${frames.length}/${framesRequested} frames from ${source}; audio available: ${audio.available}`);

    const narrative = detectNarrativeStructure(frames, duration);
    const attention = calculateAttentionMetrics(frames);
    const brand = calculateBrandPresence(frames);
    const platformFit = calculatePlatformFit(frames);
    const clutter = calculateVisualClutter(frames);
    const eyeTrackingMetrics = calculateVideoEyeTrackingMetrics(frames, brand);

    const { data: videoAnalysis, error: analysisError } = await supabase
      .from('video_analysis')
      .insert({
        creative_id,
        duration_seconds: duration,
        fps_analyzed: Math.round((frames.length / duration) * 100) / 100,
        total_frames: frames.length,
        audio_transcript: audio.transcript,
        audio_sentiment: audio.sentiment,
        // Loudness peaks need signal processing that is not done here.
        audio_energy_peaks: [],
        words_per_second: audio.words_per_second,
        verbal_density_score: audio.verbal_density_score,
        story_arc: narrative.story_arc,
        narrative_clarity: narrative.clarity,
        tonal_coherence: audio.tonal_coherence,
        visual_audio_sync: audio.visual_sync,
        hook_points: attention.hook_points,
        hook_0_2s_visibility: attention.hook_visibility,
        logo_dwell: brand.logo_dwell,
        brand_object_dwell: brand.brand_object_dwell,
        logo_visibility_timeline: brand.logo_timeline,
        subtitle_readability: audio.subtitle_readability,
        text_legibility_avg: attention.text_legibility,
        dominant_emotions: audio.dominant_emotions,
        emotion_product_alignment: audio.tonal_coherence,
        safezone_alignment: platformFit.safezone_alignment,
        rhythm_platform_fit: platformFit.rhythm_fit,
        visual_clutter_avg: clutter.avg_clutter,
        clutter_penalty: clutter.penalty,
        eye_tracking_metrics: eyeTrackingMetrics,
        frame_analysis_summary: {
          avg_salience: attention.avg_salience,
          total_objects_detected: frames.reduce((sum, f) => sum + f.objects.length, 0),
          avg_faces_per_frame: frames.reduce((sum, f) => sum + f.faces.length, 0) / frames.length,
          // Provenance, so the interface can say what the numbers rest on.
          source,
          frames_requested: framesRequested,
          frames_analyzed: frames.length,
          audio_available: audio.available,
        }
      })
      .select()
      .single();

    if (analysisError) {
      console.error('Error storing video analysis:', analysisError);
      throw analysisError;
    }

    const { error: framesError } = await supabase
      .from('video_frames')
      .insert(
        frames.map((frame) => ({
          video_analysis_id: videoAnalysis.id,
          frame_index: frame.index,
          timestamp: frame.timestamp,
          heatmap: frame.heatmap,
          detected_objects: frame.objects,
          ocr_text: frame.ocr_text,
          text_boxes: frame.text_boxes,
          dominant_colors: frame.colors,
          color_variance: frame.color_variance,
          object_density: frame.object_density,
          avg_salience: frame.avg_salience,
          max_salience: frame.max_salience,
          faces: frame.faces,
        }))
      );

    if (framesError) {
      console.error('Error storing frames:', framesError);
    }

    const baseScore = calculateBaseScore({
      narrativeClarity: narrative.clarity,
      tonalCoherence: audio.tonal_coherence,
      hookVisibility: attention.hook_visibility,
      textLegibility: attention.text_legibility,
      clutterAvg: clutter.avg_clutter,
      clutterPenalty: clutter.penalty,
      subtitleReadability: audio.subtitle_readability,
      verbalDensity: audio.verbal_density_score,
      logoDwell: brand.logo_dwell,
      brandObjectDwell: brand.brand_object_dwell,
      safezoneAlignment: platformFit.safezone_alignment,
      rhythmToleranceMeta: platformFit.rhythm_fit.meta.tolerance,
    });

    await supabase
      .from('creative_base_scores')
      .upsert({
        creative_id,
        base_score: baseScore.total,
        score_breakdown: baseScore.breakdown,
        scoring_version: '2.1-video',
        video_analysis_id: videoAnalysis.id,
      });

    return new Response(
      JSON.stringify({
        success: true,
        video_analysis_id: videoAnalysis.id,
        base_score: baseScore.total,
        metrics: {
          duration,
          source,
          frames_requested: framesRequested,
          frames_analyzed: frames.length,
          audio_available: audio.available,
          narrative_clarity: narrative.clarity,
          hook_visibility: attention.hook_visibility,
          brand_presence: brand.logo_dwell,
          tonal_coherence: audio.tonal_coherence,
        },
        breakdown: baseScore.breakdown,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ analyze-video error:', error);

    if (error instanceof VideoNotSupportedError) {
      return new Response(
        JSON.stringify({ error: error.message, code: 'VIDEO_NOT_SUPPORTED' }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let userMessage = 'Erro na análise do vídeo';

    if (error instanceof Error) {
      if (error.message.includes('Rate limit') || error.message.includes('429')) {
        userMessage = 'Muitas requisições simultâneas. Tente novamente em 1 minuto.';
      } else if (error.message.includes('timeout') || error.message.includes('abort')) {
        userMessage = 'A análise demorou demais. Use vídeos de até 30 segundos.';
      } else if (error.message.includes('frames') || error.message.includes('extraction')) {
        userMessage = 'Não foi possível analisar os frames deste vídeo. Verifique o formato do arquivo.';
      }
    }

    return new Response(
      JSON.stringify({
        error: userMessage,
        technical_details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/** Analyses browser-extracted stills in small parallel batches. */
async function analyzeExtractedFrames(dataUrls: string[], duration: number, googleAiKey: string): Promise<Frame[]> {
  const BATCH_SIZE = 5; // stays under the model's rate limits
  const analysed: Frame[] = [];

  for (let i = 0; i < dataUrls.length; i += BATCH_SIZE) {
    const batch = dataUrls.slice(i, i + BATCH_SIZE);

    const results = await Promise.all(batch.map(async (dataUrl, offset) => {
      const index = i + offset;
      const timestamp = (index / dataUrls.length) * duration;
      try {
        const base64Image = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        return toFrame(await analyzeFrameImage(base64Image, googleAiKey), index, timestamp);
      } catch (e) {
        // A failed frame is left out; it is not replaced by a made-up one.
        console.error(`❌ Frame ${index} failed:`, e instanceof Error ? e.message : e);
        return null;
      }
    }));

    analysed.push(...results.filter((f): f is Frame => f !== null));

    if (i + BATCH_SIZE < dataUrls.length) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  return analysed;
}
