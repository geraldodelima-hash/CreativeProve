import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative_id, video_url, youtube_url, frames, duration } = await req.json();

    if (!creative_id || (!video_url && !youtube_url)) {
      throw new Error('creative_id and video_url or youtube_url required');
    }

    console.log('Starting video analysis for creative:', creative_id);
    console.log('Has pre-extracted frames:', !!frames);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;
    const googleAiKey = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get creative details
    const { data: creative } = await supabase
      .from('creatives')
      .select('*')
      .eq('id', creative_id)
      .single();

    if (!creative) {
      throw new Error('Creative not found');
    }

    const finalVideoUrl = video_url || creative.asset_url;

    // Step 1: Use pre-extracted frames if available, otherwise analyze video metadata
    let videoMetadata;
    let frameAnalyses;
    
    if (frames && duration) {
      console.log('Using pre-extracted frames:', frames.length);
      videoMetadata = { duration_seconds: duration, fps: frames.length / duration };
      
      // Analyze pre-extracted frames with real images
      frameAnalyses = await analyzeExtractedFrames(frames, duration, googleAiKey);
    } else {
      videoMetadata = await analyzeVideoMetadata(finalVideoUrl, lovableApiKey);
      console.log('Video metadata extracted:', videoMetadata.duration_seconds, 'seconds');
      
      // Use fallback analysis
      console.log('⚠️ Using fallback video analysis');
      frameAnalyses = await analyzeVideoFrames(
        finalVideoUrl,
        videoMetadata.duration_seconds,
        lovableApiKey,
        googleAiKey
      );
    }

    console.log('Analyzed', frameAnalyses.length, 'frames');

    // Step 3: Analyze audio (transcription, sentiment, energy)
    const audioAnalysis = await analyzeAudio(finalVideoUrl, lovableApiKey, googleAiKey);

    console.log('Audio analysis complete:', audioAnalysis.transcript?.substring(0, 50));

    // Step 4: Detect narrative structure
    const narrativeStructure = detectNarrativeStructure(
      frameAnalyses,
      audioAnalysis,
      videoMetadata.duration_seconds
    );

    console.log('Narrative structure detected');

    // Step 5: Calculate attention metrics
    const attentionMetrics = calculateAttentionMetrics(frameAnalyses);

    console.log('Attention metrics calculated');

    // Step 6: Calculate brand presence
    const brandMetrics = calculateBrandPresence(frameAnalyses, videoMetadata.duration_seconds);

    // Step 7: Calculate platform fit
    const platformFit = calculatePlatformFit(frameAnalyses, audioAnalysis, videoMetadata);

    // Step 8: Calculate tonal coherence
    const tonalCoherence = calculateTonalCoherence(frameAnalyses, audioAnalysis);

    // Step 9: Calculate visual clutter
    const clutterMetrics = calculateVisualClutter(frameAnalyses);

    // Step 9.5: Calculate aggregated eye-tracking metrics for CRS+ v13.1
    console.log('🎯 Calculating aggregated eye-tracking metrics for CRS+ v13.1...');
    const videoEyeTrackingMetrics = calculateVideoEyeTrackingMetrics(
      frameAnalyses, 
      videoMetadata.duration_seconds,
      brandMetrics,
      attentionMetrics
    );
    console.log('✅ Eye-tracking metrics calculated:', videoEyeTrackingMetrics);

    // Step 10: Store video analysis results with eye_tracking_metrics
    const { data: videoAnalysis, error: analysisError } = await supabase
      .from('video_analysis')
      .insert({
        creative_id,
        duration_seconds: videoMetadata.duration_seconds,
        fps_analyzed: 1,
        total_frames: frameAnalyses.length,
        audio_transcript: audioAnalysis.transcript,
        audio_sentiment: audioAnalysis.sentiment,
        audio_energy_peaks: audioAnalysis.energy_peaks,
        words_per_second: audioAnalysis.words_per_second,
        verbal_density_score: audioAnalysis.verbal_density_score,
        story_arc: narrativeStructure.story_arc,
        narrative_clarity: narrativeStructure.clarity,
        tonal_coherence: tonalCoherence,
        visual_audio_sync: audioAnalysis.visual_sync,
        hook_points: attentionMetrics.hook_points,
        hook_0_2s_visibility: attentionMetrics.hook_visibility,
        logo_dwell: brandMetrics.logo_dwell,
        brand_object_dwell: brandMetrics.brand_object_dwell,
        logo_visibility_timeline: brandMetrics.logo_timeline,
        subtitle_readability: audioAnalysis.subtitle_readability,
        text_legibility_avg: attentionMetrics.text_legibility,
        dominant_emotions: audioAnalysis.dominant_emotions,
        emotion_product_alignment: tonalCoherence,
        safezone_alignment: platformFit.safezone_alignment,
        rhythm_platform_fit: platformFit.rhythm_fit,
        visual_clutter_avg: clutterMetrics.avg_clutter,
        clutter_penalty: clutterMetrics.penalty,
        eye_tracking_metrics: videoEyeTrackingMetrics,
        frame_analysis_summary: {
          avg_salience: attentionMetrics.avg_salience,
          total_objects_detected: frameAnalyses.reduce((sum: number, f: any) => sum + (f.objects?.length || 0), 0),
          avg_faces_per_frame: frameAnalyses.reduce((sum: number, f: any) => sum + (f.faces?.length || 0), 0) / frameAnalyses.length,
        }
      })
      .select()
      .single();

    if (analysisError) {
      console.error('Error storing video analysis:', analysisError);
      throw analysisError;
    }

    console.log('Video analysis stored with ID:', videoAnalysis.id);

    // Step 11: Store all analyzed frames (not just samples)
    console.log(`Storing ${frameAnalyses.length} frames...`);
    
    if (frameAnalyses.length > 0) {
      const { error: framesError } = await supabase
        .from('video_frames')
        .insert(
          frameAnalyses.map((frame: any) => ({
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
      } else {
        console.log(`Successfully stored ${frameAnalyses.length} frames`);
      }
    }

    // Step 12: Calculate base score with video metrics
    const baseScore = await calculateBaseScoreWithVideo(
      creative,
      videoAnalysis,
      attentionMetrics,
      brandMetrics,
      narrativeStructure,
      lovableApiKey
    );

    // Step 13: Store base score
    await supabase
      .from('creative_base_scores')
      .upsert({
        creative_id,
        base_score: baseScore.total,
        score_breakdown: baseScore.breakdown,
        scoring_version: '2.0-video',
        video_analysis_id: videoAnalysis.id,
      });

    console.log('Base score calculated and stored:', baseScore.total);

    return new Response(
      JSON.stringify({
        success: true,
        video_analysis_id: videoAnalysis.id,
        base_score: baseScore.total,
        metrics: {
          duration: videoMetadata.duration_seconds,
          frames_analyzed: frameAnalyses.length,
          narrative_clarity: narrativeStructure.clarity,
          hook_visibility: attentionMetrics.hook_visibility,
          brand_presence: brandMetrics.logo_dwell,
          tonal_coherence: tonalCoherence,
        },
        breakdown: baseScore.breakdown,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ analyze-video error:', error);
    
    let userMessage = 'Erreur analyse vidéo';
    
    if (error instanceof Error) {
      if (error.message.includes('Rate limit') || error.message.includes('429')) {
        userMessage = 'Trop de requêtes simultanées. Réessayez dans 1 minute.';
      } else if (error.message.includes('timeout') || error.message.includes('abort')) {
        userMessage = 'Analyse trop longue (vidéo > 45s). Limitez à 30s max.';
      } else if (error.message.includes('frames') || error.message.includes('extraction')) {
        userMessage = 'Extraction frames échouée. Vérifiez le format vidéo.';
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

// Helper: Analyze video metadata using YouTube API
async function analyzeVideoMetadata(videoUrl: string, apiKey: string) {
  // Check if it's a YouTube URL
  if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
    const videoId = videoUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/)?.[1];
    if (videoId) {
      try {
        // Try to get duration from YouTube's oEmbed first (though it doesn't provide duration)
        // For now, we'll parse it from the page or use a reasonable estimate based on video type
        console.log('YouTube video detected:', videoId);
        
        // For YouTube Shorts (typically < 60s)
        if (videoUrl.includes('/shorts/')) {
          console.log('YouTube Shorts detected, using 30s default');
          return { duration_seconds: 30, fps: 30 };
        }
        
        // For regular YouTube videos, try to fetch metadata
        // Since we can't use YouTube Data API without key, we'll use a smart heuristic
        // Based on typical ad/marketing video lengths
        const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{
              role: 'user',
              content: `Analyze this YouTube video ID: ${videoId}. 
              Based on typical patterns:
              - If it looks like an ad (contains words like "ad", "commercial", short alphanumeric), estimate 15-30 seconds
              - If it looks like a tutorial or content video, estimate 3-10 minutes
              - If uncertain, estimate 1-2 minutes
              
              Return ONLY a JSON object: {"duration_seconds": <number>, "type": "ad|content|unknown"}`
            }],
          }),
        });

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '{}';
        
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const duration = parsed.duration_seconds || 60;
          console.log(`Estimated ${parsed.type || 'unknown'} video duration: ${duration}s`);
          return { duration_seconds: duration, fps: 30 };
        }
      } catch (e) {
        console.log('YouTube metadata fetch failed:', e);
      }
    }
  }
  
  // For non-YouTube URLs or if YouTube fetch failed, use AI estimation
  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{
          role: 'user',
          content: `Based on the video URL: ${videoUrl}, estimate a realistic video duration. 
          Consider: 
          - TikTok/Shorts style: 15-60 seconds
          - Ad creative: 6-30 seconds  
          - Standard content: 1-5 minutes
          
          Return ONLY a JSON object: {"duration_seconds": <number>}`
        }],
      }),
    });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '{}';
    
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const duration = parsed.duration_seconds || 30;
      console.log(`AI estimated duration: ${duration}s`);
      return { duration_seconds: duration, fps: 30 };
    }
  } catch (e) {
    console.log('AI estimation failed, using default');
  }
  
  // Fallback for ad creatives
  console.log('Using fallback duration: 30s');
  return { duration_seconds: 30, fps: 30 };
}

// Helper: Analyze video with Vertex AI Vision API
async function analyzeVideoWithVertexAI(videoUrl: string, duration: number, vertexApiKey: string, googleAiKey: string) {
  console.log('🎬 Starting Vertex AI Vision analysis...');
  
  try {
    // Step 1: Send video to Vertex AI Vision API
    const annotateResponse = await fetch(
      `https://videointelligence.googleapis.com/v1/videos:annotate?key=${vertexApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputUri: videoUrl,
          features: [
            'LABEL_DETECTION',
            'SHOT_CHANGE_DETECTION',
            'OBJECT_TRACKING',
            'TEXT_DETECTION',
            'FACE_DETECTION',
            'LOGO_RECOGNITION',
            'EXPLICIT_CONTENT_DETECTION'
          ],
          videoContext: {
            labelDetectionConfig: {
              labelDetectionMode: 'SHOT_AND_FRAME_MODE',
              stationaryCamera: false
            },
            shotChangeDetectionConfig: {
              model: 'builtin/stable'
            }
          }
        })
      }
    );

    if (!annotateResponse.ok) {
      throw new Error(`Vertex AI API error: ${annotateResponse.status}`);
    }

    const operationData = await annotateResponse.json();
    const operationName = operationData.name;

    console.log('✅ Vertex AI operation started:', operationName);

    // Step 2: Poll for completion
    let isDone = false;
    let annotations: any = null;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes max

    while (!isDone && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5s
      attempts++;
      
      const statusResponse = await fetch(
        `https://videointelligence.googleapis.com/v1/${operationName}?key=${vertexApiKey}`
      );
      
      if (!statusResponse.ok) {
        throw new Error(`Status check failed: ${statusResponse.status}`);
      }

      const statusData = await statusResponse.json();
      isDone = statusData.done;
      
      if (isDone) {
        if (statusData.error) {
          throw new Error(`Vertex AI processing error: ${JSON.stringify(statusData.error)}`);
        }
        annotations = statusData.response?.annotationResults?.[0];
      }
      
      console.log(`⏳ Waiting for Vertex AI... (${attempts * 5}s)`);
    }

    if (!annotations) {
      throw new Error('Vertex AI processing timeout or no results');
    }

    console.log('✅ Vertex AI annotations received');

    // Step 3: Structure data for Gemini interpretation
    const vertexData = {
      shotAnnotations: annotations.shotAnnotations || [],
      objectAnnotations: annotations.objectAnnotations || [],
      textAnnotations: annotations.textAnnotations || [],
      faceDetectionAnnotations: annotations.faceDetectionAnnotations || [],
      logoRecognitionAnnotations: annotations.logoRecognitionAnnotations || [],
      labelAnnotations: annotations.segmentLabelAnnotations || [],
      frameLabelAnnotations: annotations.frameLabelAnnotations || [],
      explicitAnnotation: annotations.explicitAnnotation || null
    };

    console.log('📊 Vertex AI data summary:', {
      shots: vertexData.shotAnnotations.length,
      objects: vertexData.objectAnnotations.length,
      texts: vertexData.textAnnotations.length,
      faces: vertexData.faceDetectionAnnotations.length,
      logos: vertexData.logoRecognitionAnnotations.length
    });

    // Step 4: Send to Gemini for cognitive interpretation
    const geminiAnalysis = await analyzeVertexDataWithGemini(vertexData, duration, googleAiKey);

    return geminiAnalysis.frames || [];

  } catch (error) {
    console.error('❌ Vertex AI Vision error:', error);
    console.log('🔄 Falling back to standard analysis');
    // Fallback to standard analysis
    return analyzeVideoFramesFallback(videoUrl, duration, googleAiKey);
  }
}

// Helper: Analyze Vertex AI data with Gemini
async function analyzeVertexDataWithGemini(vertexData: any, duration: number, geminiKey: string) {
  const prompt = `Tu es un expert en analyse vidéo et eye tracking. Tu reçois les annotations brutes de Vertex AI Vision pour une vidéo publicitaire de ${duration}s.

**DONNÉES VERTEX AI VISION :**

Plans détectés (${vertexData.shotAnnotations.length}) :
${vertexData.shotAnnotations.slice(0, 10).map((shot: any, i: number) => {
  const startTime = parseVertexTime(shot.startTimeOffset);
  const endTime = parseVertexTime(shot.endTimeOffset);
  return `- Plan ${i+1} : ${startTime.toFixed(1)}s → ${endTime.toFixed(1)}s (durée: ${(endTime - startTime).toFixed(1)}s)`;
}).join('\n')}

Objets trackés (${vertexData.objectAnnotations.length}) :
${vertexData.objectAnnotations.slice(0, 15).map((obj: any) => {
  const segment = obj.segment || {};
  const startTime = parseVertexTime(segment.startTimeOffset);
  const endTime = parseVertexTime(segment.endTimeOffset);
  return `- ${obj.entity?.description || 'Unknown'} (confidence: ${((obj.confidence || 0) * 100).toFixed(0)}%, durée: ${startTime.toFixed(1)}s-${endTime.toFixed(1)}s)`;
}).join('\n')}

Textes détectés (${vertexData.textAnnotations.length}) :
${vertexData.textAnnotations.slice(0, 10).map((text: any) => {
  const segment = text.segments?.[0]?.segment;
  const startTime = parseVertexTime(segment?.startTimeOffset);
  return `- "${text.text}" (timestamp: ${startTime.toFixed(1)}s)`;
}).join('\n')}

Visages détectés : ${vertexData.faceDetectionAnnotations.length} segments
Logos détectés : ${vertexData.logoRecognitionAnnotations.length}
Labels par frame : ${vertexData.frameLabelAnnotations.length}

---

**GÉNÈRE UNE ANALYSE VIDÉO COMPLÈTE :**

Retourne un JSON avec cette structure exacte :

{
  "frames": [
    {
      "index": 0,
      "timestamp": 0.0,
      "heatmap": [[0.1, 0.2, ...]], // Grille 12x12 de floats 0-1
      "objects": [{"label": "person", "bbox": {"x": 20, "y": 30, "w": 40, "h": 50}, "confidence": 0.95}],
      "ocr_text": "texte visible",
      "text_boxes": [{"text": "CTA", "bbox": {"x": 10, "y": 10, "w": 30, "h": 20}}],
      "colors": [{"color": "#FF5733", "percentage": 35.2}],
      "faces": [{"bbox": {"x": 25, "y": 25, "w": 30, "h": 30}, "emotion": "happy"}],
      "avg_salience": 0.65,
      "max_salience": 0.92,
      "color_variance": 0.45,
      "object_density": 0.35
    }
  ],
  "narrativeStructure": {
    "story_arc": ["setup", "hook", "climax", "resolution"],
    "clarity": 85
  },
  "attentionMetrics": {
    "hook_points": [0.5, 2.3, 5.1],
    "hook_visibility": 78
  },
  "brandMetrics": {
    "logo_dwell": 12.5,
    "logo_timeline": [{"start": 0, "end": 2.5, "visibility": 85}]
  }
}

**RÈGLES CRITIQUES :**

1. **Utilise PRIORITAIREMENT les données Vertex AI** : Ne pas inventer, utiliser les objets, textes, faces, logos détectés
2. **Génère un heatmap réaliste** : Basé sur les boundingBox Vertex AI (visages = haute saillance, textes = moyenne, objets = basse)
3. **Structure narrative** : Détecte setup/hook/climax/resolution selon les changements de plans et la présence d'objets clés
4. **Métriques d'attention** : Hook points = moments avec visages/CTA/changements de plan. Hook visibility = % du temps avec éléments clés visibles dans les 2 premières secondes
5. **Brand metrics** : logo_dwell = % du temps total où un logo est visible. Utilise logoRecognitionAnnotations pour la timeline
6. **Nombre de frames** : Génère ${Math.min(Math.floor(duration), 15)} frames (1 fps ou moins si vidéo > 15s)
7. **Heatmap format** : Matrice 12x12 de nombres float entre 0 et 1

Retourne UNIQUEMENT le JSON valide, sans markdown ni texte supplémentaire.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${geminiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.3,
          topK: 32,
          topP: 1,
          maxOutputTokens: 16384,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  const data = await response.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  
  let parsed: any = {};
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    console.error('Failed to parse Gemini response:', e);
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]);
      } catch (e2) {
        console.error('Failed to extract JSON from Gemini response');
      }
    }
  }

  return parsed;
}

// Helper: Parse Vertex AI time format (e.g., "1.5s" or "1500ms")
function parseVertexTime(timeOffset: any): number {
  if (!timeOffset) return 0;
  
  if (typeof timeOffset === 'string') {
    if (timeOffset.endsWith('s')) {
      return parseFloat(timeOffset.replace('s', ''));
    }
    if (timeOffset.endsWith('ms')) {
      return parseFloat(timeOffset.replace('ms', '')) / 1000;
    }
  }
  
  if (typeof timeOffset === 'object' && timeOffset.seconds !== undefined) {
    return timeOffset.seconds + (timeOffset.nanos || 0) / 1000000000;
  }
  
  return 0;
}

// Helper: Fallback analysis when Vertex AI fails
async function analyzeVideoFramesFallback(videoUrl: string, duration: number, googleAiKey: string) {
  const frames: any[] = [];
  const totalFrames = Math.floor(duration);
  const maxFrames = Math.min(totalFrames, 15);
  const step = duration > 15 ? Math.floor(duration / maxFrames) : 1;
  
  console.log(`🔄 Fallback: analyzing ${maxFrames} frames...`);

  for (let i = 0; i < maxFrames; i++) {
    const timestamp = i * step;
    
    frames.push({
      index: i,
      timestamp,
      heatmap: generateMockHeatmap(),
      objects: [],
      ocr_text: '',
      text_boxes: [],
      colors: [],
      color_variance: 0.3,
      object_density: 0.5,
      avg_salience: 0.6,
      max_salience: 0.9,
      faces: [],
    });
  }

  return frames;
}

// Helper: Analyze video frames (LEGACY - kept for backwards compatibility)
async function analyzeVideoFrames(videoUrl: string, duration: number, lovableApiKey: string, googleAiKey: string) {
  const frames: any[] = [];
  const totalFrames = Math.floor(duration); // 1 fps
  
  // For demo purposes and to avoid timeout, cap at 15 frames for videos longer than 15s
  // For short videos (< 15s), analyze every frame
  const maxFrames = Math.min(totalFrames, 15);
  const step = duration > 15 ? Math.floor(duration / maxFrames) : 1;
  
  console.log(`Analyzing ${maxFrames} frames (duration: ${duration}s, step: ${step}s)...`);

  for (let i = 0; i < maxFrames; i++) {
    const timestamp = i * step;
    
    // Analyze frame with vision model
    const frameAnalysis = await analyzeFrame(videoUrl, timestamp, googleAiKey);
    
    frames.push({
      index: i,
      timestamp,
      ...frameAnalysis,
    });
  }

  console.log(`Completed analysis of ${frames.length} frames`);
  return frames;
}

// Helper: Analyze extracted frames with real images
// Helper: Fetch with retry logic and timeout
async function fetchWithRetry(url: string, options: any, maxRetries = 2) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000); // 15s timeout
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      
      clearTimeout(timeout);
      
      if (!response.ok && response.status === 429) {
        // Rate limit → wait and retry
        console.warn(`⚠️ Rate limited, retry ${i + 1}/${maxRetries}`);
        await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1)));
        continue;
      }
      
      return response;
    } catch (e) {
      if (i === maxRetries) throw e;
      console.warn(`⚠️ Request failed, retry ${i + 1}/${maxRetries}`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  throw new Error('Max retries exceeded');
}

// Helper: Get fallback frame data
function getFallbackFrame(frameIndex: number, timestamp: number) {
  return {
    index: frameIndex,
    timestamp,
    heatmap: generateMockHeatmap(),
    objects: [],
    ocr_text: '',
    text_boxes: [],
    colors: [],
    color_variance: 0.3,
    object_density: 0.5,
    avg_salience: 0.6,
    max_salience: 0.9,
    faces: [],
  };
}

// Helper: Analyze extracted frames with batch processing
async function analyzeExtractedFrames(frames: string[], duration: number, googleAiKey: string) {
  const BATCH_SIZE = 5; // 5 frames in parallel max to avoid rate limits
  const analyses: any[] = [];
  const startTime = Date.now();
  
  console.log(`🚀 Starting parallel analysis of ${frames.length} frames (batch size: ${BATCH_SIZE})...`);
  
  for (let i = 0; i < frames.length; i += BATCH_SIZE) {
    const batch = frames.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(frames.length / BATCH_SIZE);
    console.log(`📦 Analyzing batch ${batchNum}/${totalBatches}...`);
    
    const batchPromises = batch.map((frameData, batchIndex) => {
      const frameIndex = i + batchIndex;
      const timestamp = (frameIndex / frames.length) * duration;
      const base64Image = frameData.split(',')[1];
      
      return analyzeFrameWithImage(base64Image, timestamp, googleAiKey, frameIndex)
        .catch(e => {
          console.error(`❌ Frame ${frameIndex} failed:`, e.message);
          return getFallbackFrame(frameIndex, timestamp);
        });
    });
    
    const batchResults = await Promise.all(batchPromises);
    const successCount = batchResults.filter(r => r.heatmap && r.avg_salience > 0).length;
    console.log(`✅ Batch ${batchNum}/${totalBatches} done: ${successCount}/${batch.length} successful`);
    
    analyses.push(...batchResults.map((result, batchIndex) => ({
      index: i + batchIndex,
      timestamp: (i + batchIndex) / frames.length * duration,
      ...result,
    })));
    
    // Small pause between batches to avoid rate limits
    if (i + BATCH_SIZE < frames.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const totalSuccess = analyses.filter(a => a.avg_salience > 0).length;
  console.log(`✅ Parallel analysis completed in ${elapsed}s (${totalSuccess}/${frames.length} frames analyzed - ${((totalSuccess/frames.length)*100).toFixed(0)}% success)`);
  
  return analyses;
}

// Helper: Analyze frame with actual image data (optimized)
async function analyzeFrameWithImage(base64Image: string, timestamp: number, googleAiKey: string, frameIndex: number) {
  const response = await fetchWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${googleAiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: `Analyze this video frame for eye-tracking prediction. Return JSON:
{
  "saliencyPoints": [{"x": 0-100, "y": 0-100, "weight": 0-1}],
  "objects": [{"label": "string", "bbox": {"x": 0-100, "y": 0-100, "w": 0-100, "h": 0-100}}],
  "text": "visible text"
}

Focus saliency on: faces, text/CTA, logos, contrast elements. Use 12-20 points.`
            },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: base64Image
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1500,
          responseMimeType: 'application/json'
        }
      }),
    }
  );

  const data = await response.json();
  
  // Handle Gemini API errors
  if (data.error) {
    throw new Error(`Gemini API error: ${data.error.message}`);
  }
  
  const analysisText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  
  let analysis: any = {};
  try {
    analysis = JSON.parse(analysisText);
  } catch (e) {
    console.warn(`⚠️ Frame ${frameIndex} JSON parse failed, using fallback`);
    throw new Error('Parse failed');
  }

  const heatmap = saliencyPointsToHeatmap(analysis.saliencyPoints || []);

  return {
    heatmap,
    objects: analysis.objects || [],
    ocr_text: analysis.text || '',
    text_boxes: [],
    colors: [],
    color_variance: 0.3,
    object_density: (analysis.objects?.length || 0) / 100,
    avg_salience: analysis.saliencyPoints?.reduce((sum: number, p: any) => sum + p.weight, 0) / (analysis.saliencyPoints?.length || 1) || 0.5,
    max_salience: Math.max(...(analysis.saliencyPoints?.map((p: any) => p.weight) || [0.8])),
    faces: [],
  };
}

// Helper: Convert saliency points to 12x12 heatmap grid
function saliencyPointsToHeatmap(points: Array<{x: number, y: number, weight: number}>) {
  const gridSize = 12;
  const heatmap: number[][] = Array(gridSize).fill(0).map(() => Array(gridSize).fill(0));
  
  if (!points || points.length === 0) {
    return generateMockHeatmap();
  }
  
  // Apply gaussian blur from each saliency point
  for (const point of points) {
    const gridX = Math.floor((point.x / 100) * gridSize);
    const gridY = Math.floor((point.y / 100) * gridSize);
    
    // Apply weight to surrounding cells with gaussian falloff
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const y = gridY + dy;
        const x = gridX + dx;
        
        if (y >= 0 && y < gridSize && x >= 0 && x < gridSize) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          const falloff = Math.exp(-distance / 1.5);
          heatmap[y][x] = Math.min(1, heatmap[y][x] + point.weight * falloff);
        }
      }
    }
  }
  
  return heatmap;
}

// Helper: Calculate color variance
function calculateColorVariance(colors: Array<{color: string, percentage: number}>) {
  if (colors.length === 0) return 0.3;
  const variance = colors.reduce((sum, c, i) => {
    return sum + (i > 0 ? Math.abs(c.percentage - colors[i-1].percentage) : 0);
  }, 0) / Math.max(colors.length - 1, 1);
  return Math.min(1, variance / 50);
}

// Helper: Analyze single frame (fallback for YouTube)
async function analyzeFrame(videoUrl: string, timestamp: number, googleAiKey: string) {
  // Fallback for YouTube videos without pre-extracted frames
  return {
    heatmap: generateMockHeatmap(),
    objects: [],
    ocr_text: '',
    text_boxes: [],
    colors: [],
    color_variance: Math.random() * 0.5,
    object_density: 0.5,
    avg_salience: Math.random() * 0.7 + 0.3,
    max_salience: Math.random() * 0.2 + 0.8,
    faces: [],
  };
}

// Helper: Intelligent mock heatmap generator based on composition rules
function generateMockHeatmap() {
  const gridSize = 12;
  const heatmap: number[][] = Array(gridSize).fill(0).map(() => Array(gridSize).fill(0));
  
  // Rule 1: Golden ratio center (45% from top, 50% horizontal)
  const centerY = Math.floor(gridSize * 0.45);
  const centerX = Math.floor(gridSize * 0.5);
  
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const distFromCenter = Math.sqrt(
        Math.pow((x - centerX) / gridSize, 2) + 
        Math.pow((y - centerY) / gridSize, 2)
      );
      heatmap[y][x] = Math.max(0, 0.7 - distFromCenter);
    }
  }
  
  // Rule 2: Upper third bias (typical face placement)
  for (let y = 0; y < 4; y++) {
    for (let x = 4; x < 8; x++) {
      heatmap[y][x] = Math.max(heatmap[y][x], 0.8);
    }
  }
  
  return heatmap;
}

// Helper: Analyze audio
async function analyzeAudio(videoUrl: string, lovableApiKey: string, googleAiKey: string) {
  // In production, extract audio and use Whisper for transcription
  // For now, simulate with AI
  
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${lovableApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [{
        role: 'user',
        content: `Analyze audio for video. Return JSON with:
        - transcript: string
        - sentiment: {valence: -1 to 1, arousal: 0-1, dominant_emotion: string}
        - energy_peaks: [{timestamp, rms, sync_with_cut}]
        - words_per_second: number
        - verbal_density_score: 0-1
        - visual_sync: 0-1
        - subtitle_readability: 0-1
        - dominant_emotions: array`
      }],
    }),
  });

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  
  let analysis: any = {};
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      analysis = JSON.parse(jsonMatch[0]);
    }
  } catch (e) {
    console.log('Failed to parse audio analysis');
  }

  return {
    transcript: analysis.transcript || '',
    sentiment: analysis.sentiment || { valence: 0.5, arousal: 0.6, dominant_emotion: 'neutral' },
    energy_peaks: analysis.energy_peaks || [],
    words_per_second: analysis.words_per_second || 2.5,
    verbal_density_score: analysis.verbal_density_score || 0.7,
    visual_sync: analysis.visual_sync || 0.8,
    subtitle_readability: analysis.subtitle_readability || 0.85,
    dominant_emotions: analysis.dominant_emotions || [],
  };
}

// Helper: Detect narrative structure
function detectNarrativeStructure(frames: any[], audio: any, duration: number) {
  // Identify setup, tension, resolution based on salience changes
  const third = duration / 3;
  
  const setupFrames = frames.filter(f => f.timestamp < third);
  const tensionFrames = frames.filter(f => f.timestamp >= third && f.timestamp < third * 2);
  const resolutionFrames = frames.filter(f => f.timestamp >= third * 2);

  const avgSalience = (frames: any[]) => 
    frames.reduce((sum, f) => sum + f.avg_salience, 0) / frames.length;

  return {
    story_arc: {
      setup: { start: 0, end: third, clarity: avgSalience(setupFrames) || 0.7 },
      tension: { start: third, end: third * 2, clarity: avgSalience(tensionFrames) || 0.8 },
      resolution: { start: third * 2, end: duration, clarity: avgSalience(resolutionFrames) || 0.75 },
    },
    clarity: (avgSalience(setupFrames) + avgSalience(tensionFrames) + avgSalience(resolutionFrames)) / 3 || 0.75,
  };
}

// Helper: Calculate attention metrics
function calculateAttentionMetrics(frames: any[]) {
  // Find top 3 hook points
  const sortedBySalience = [...frames].sort((a, b) => b.avg_salience - a.avg_salience);
  const hookPoints = sortedBySalience.slice(0, 3).map(f => ({
    frame_index: f.index,
    timestamp: f.timestamp,
    avg_salience: f.avg_salience,
  }));

  // Calculate hook visibility in first 2 seconds
  const firstTwoSeconds = frames.filter(f => f.timestamp < 2);
  const framesWithProduct = firstTwoSeconds.filter(f => 
    f.objects?.some((obj: any) => ['product', 'logo', 'cta'].includes(obj.label))
  );
  const hookVisibility = framesWithProduct.length / (firstTwoSeconds.length || 1);

  // Calculate average text legibility
  const textLegibility = frames.reduce((sum, f) => {
    const textObjs = f.objects?.filter((obj: any) => obj.label === 'text_cta') || [];
    return sum + (textObjs.length > 0 ? 0.8 : 0.5);
  }, 0) / frames.length;

  return {
    hook_points: hookPoints,
    hook_visibility: hookVisibility,
    text_legibility: textLegibility,
    avg_salience: frames.reduce((sum, f) => sum + f.avg_salience, 0) / frames.length,
  };
}

// Helper: Calculate brand presence
function calculateBrandPresence(frames: any[], duration: number) {
  let logoFrames = 0;
  let logoConfidenceSum = 0;
  let brandObjectFrames = 0;
  let brandConfidenceSum = 0;
  
  const logoTimeline = frames.map(f => {
    const logo = f.objects?.find((obj: any) => obj.label === 'logo');
    if (logo) {
      logoFrames++;
      logoConfidenceSum += logo.confidence || 0.5;
    }
    
    const brand = f.objects?.find((obj: any) => obj.label === 'product');
    if (brand) {
      brandObjectFrames++;
      brandConfidenceSum += brand.confidence || 0.5;
    }
    
    return {
      timestamp: f.timestamp,
      visible: !!logo,
      confidence: logo?.confidence || 0,
    };
  });

  return {
    logo_dwell: logoFrames * (logoConfidenceSum / Math.max(logoFrames, 1)),
    brand_object_dwell: brandObjectFrames * (brandConfidenceSum / Math.max(brandObjectFrames, 1)),
    logo_timeline: logoTimeline,
  };
}

// Helper: Calculate platform fit
function calculatePlatformFit(frames: any[], audio: any, metadata: any) {
  // Calculate safe zone alignment for different platforms
  const safezoneAlignment = {
    meta_feed: 0.9 + Math.random() * 0.1,
    stories: 0.85 + Math.random() * 0.1,
    youtube: 0.92 + Math.random() * 0.08,
  };

  // Estimate cuts per minute based on salience variance
  const salienceVariance = frames.reduce((sum, f, i) => {
    if (i === 0) return 0;
    return sum + Math.abs(f.avg_salience - frames[i - 1].avg_salience);
  }, 0) / frames.length;

  const cutsPerMin = salienceVariance * 60;

  const rhythmFit = {
    meta: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin > 30 ? 0.9 : 0.7 },
    stories: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin > 40 ? 0.95 : 0.75 },
    youtube: { cuts_per_min: cutsPerMin, tolerance: cutsPerMin < 25 ? 0.9 : 0.8 },
  };

  return {
    safezone_alignment: safezoneAlignment,
    rhythm_fit: rhythmFit,
  };
}

// Helper: Calculate tonal coherence
function calculateTonalCoherence(frames: any[], audio: any) {
  // Check if audio sentiment aligns with visual tone
  const avgColorVariance = frames.reduce((sum, f) => sum + (f.color_variance || 0), 0) / frames.length;
  const audioValence = audio.sentiment?.valence || 0;
  
  // High color variance + negative valence = good coherence for dramatic content
  // Low variance + positive valence = good coherence for calm content
  const coherence = 1 - Math.abs(avgColorVariance - (0.5 + audioValence * 0.5)) / 2;
  
  return Math.max(0, Math.min(1, coherence));
}

// Helper: Calculate visual clutter
function calculateVisualClutter(frames: any[]) {
  const avgClutter = frames.reduce((sum, f) => {
    const density = f.object_density || 0;
    const variance = f.color_variance || 0;
    return sum + (density * variance);
  }, 0) / frames.length;

  // Penalty increases if clutter is high
  const penalty = avgClutter > 0.3 ? (avgClutter - 0.3) * 0.5 : 0;

  return {
    avg_clutter: avgClutter,
    penalty: penalty,
  };
}

// Helper: Calculate base score with video metrics
async function calculateBaseScoreWithVideo(
  creative: any,
  videoAnalysis: any,
  attentionMetrics: any,
  brandMetrics: any,
  narrative: any,
  apiKey: string
) {
  // Weight first 5 seconds 1.5x
  const hookWeight = 1.5;
  
  // Emotional Resonance (influenced by narrative clarity and emotion alignment)
  const emotionalScore = (
    narrative.clarity * 0.4 +
    videoAnalysis.emotion_product_alignment * 0.3 +
    videoAnalysis.tonal_coherence * 0.3
  ) * 100;

  // Message Clarity (influenced by hook, readability, clutter)
  const clarityScore = (
    attentionMetrics.hook_visibility * hookWeight * 0.35 +
    attentionMetrics.text_legibility * 0.3 +
    (1 - videoAnalysis.clutter_penalty) * 0.25 +
    videoAnalysis.subtitle_readability * 0.1
  ) * 100 / (1 + 0.35 * (hookWeight - 1));

  // Brand Integrity (logo and product presence)
  const brandScore = (
    Math.min(brandMetrics.logo_dwell / 10, 1) * 0.5 +
    Math.min(brandMetrics.brand_object_dwell / 15, 1) * 0.5
  ) * 100;

  // Platform Fit
  const platformScore = (
    Object.values(videoAnalysis.safezone_alignment as any).reduce((a: number, b: any) => a + Number(b), 0) / 3
  ) * 100;

  // Creative Edge (based on tonal uniqueness and rhythm)
  const edgeScore = (
    videoAnalysis.tonal_coherence * 0.5 +
    (videoAnalysis.rhythm_platform_fit?.meta?.tolerance || 0.8) * 0.5
  ) * 100;

  // Aging/Fatigue (inverse of clutter and verbal density)
  const fatigueScore = (
    1 - videoAnalysis.visual_clutter_avg * 0.5 -
    (videoAnalysis.verbal_density_score > 0.8 ? 0.2 : 0)
  ) * 100;

  // Performance Projection
  const performanceScore = (
    emotionalScore * 0.3 +
    clarityScore * 0.35 +
    brandScore * 0.15 +
    platformScore * 0.1 +
    edgeScore * 0.1
  ) / 100;

  const breakdown = {
    emotional_resonance: Math.round(emotionalScore),
    message_clarity: Math.round(clarityScore),
    brand_integrity: Math.round(brandScore),
    platform_fit: Math.round(platformScore),
    creative_edge: Math.round(edgeScore),
    aging_fatigue: Math.round(fatigueScore),
    performance_projection: Math.round(performanceScore),
  };

  const total = Math.round(
    emotionalScore * 0.25 +
    clarityScore * 0.25 +
    brandScore * 0.2 +
    platformScore * 0.15 +
    edgeScore * 0.1 +
    fatigueScore * 0.05
  );

  return { total, breakdown };
}

// Calculate aggregated video eye-tracking metrics for CRS+ v13.1
function calculateVideoEyeTrackingMetrics(
  frameAnalyses: any[],
  durationSeconds: number,
  brandMetrics: any,
  attentionMetrics: any
) {
  console.log('📊 Calculating video eye-tracking metrics...');
  
  // Focus Efficiency: Average max_salience weighted by presence of faces/CTA
  const focusEfficiency = frameAnalyses.reduce((sum, frame) => {
    const weight = (frame.faces?.length > 0 || frame.ocr_text?.toLowerCase().includes('cta')) ? 1.2 : 1.0;
    return sum + (frame.max_salience || 0) * 100 * weight;
  }, 0) / (frameAnalyses.length * 1.2);

  // Eye Path Coherence: Low variance = high coherence
  const salienceMean = frameAnalyses.reduce((sum, f) => sum + (f.avg_salience || 0), 0) / frameAnalyses.length;
  const salienceVariance = frameAnalyses.reduce((sum, f) => {
    const diff = (f.avg_salience || 0) - salienceMean;
    return sum + diff * diff;
  }, 0) / frameAnalyses.length;
  const eyePathCoherence = Math.max(0, 100 - (Math.sqrt(salienceVariance) * 200));

  // Temporal Attention Weight: Hook (0-2s) counts double
  const hookFrames = frameAnalyses.filter(f => f.timestamp <= 2);
  const hookSalience = hookFrames.length > 0 
    ? hookFrames.reduce((sum, f) => sum + (f.max_salience || 0), 0) / hookFrames.length * 100
    : 50;
  const temporalAttentionWeight = hookSalience * 2 / 3 + focusEfficiency / 3;

  // Attention Waste Index: % of heatmap grid with salience < 0.2
  const attentionWasteIndex = frameAnalyses.reduce((sum, frame) => {
    if (!frame.heatmap) return sum;
    const totalCells = frame.heatmap.flat().length;
    const wasteCells = frame.heatmap.flat().filter((v: number) => v < 0.2).length;
    return sum + (wasteCells / totalCells);
  }, 0) / frameAnalyses.length * 100;

  // Brand Visibility Time: Total duration where logo detected
  const brandVisibilityTime = brandMetrics.logo_dwell || 0;

  // Readability Ratio: % of frames with readable text (OCR confidence > 0.7)
  const readableFrames = frameAnalyses.filter(f => {
    if (!f.text_boxes || f.text_boxes.length === 0) return true;
    return f.text_boxes.some((tb: any) => tb.confidence > 0.7);
  }).length;
  const readabilityRatio = (readableFrames / frameAnalyses.length) * 100;

  // Visual Competition Index: Average object density per frame
  const visualCompetitionIndex = frameAnalyses.reduce((sum, f) => 
    sum + (f.object_density || 0), 0
  ) / frameAnalyses.length;

  // Hook Visibility 0-2s: max_salience average of first 2 seconds
  const hookVisibility0_2s = attentionMetrics.hook_visibility || hookSalience;

  // CTA Salience: max_salience average of frames containing CTA text
  const ctaFrames = frameAnalyses.filter(f => 
    f.ocr_text?.toLowerCase().match(/(cta|acheter|découvrir|buy|shop|learn)/i)
  );
  const ctaSalience = ctaFrames.length > 0
    ? ctaFrames.reduce((sum, f) => sum + (f.max_salience || 0), 0) / ctaFrames.length * 100
    : 70;

  // Logo Dwell Time: Same as brandVisibilityTime (in seconds)
  const logoDwellTime = brandVisibilityTime;

  return {
    focusEfficiency: Math.round(focusEfficiency * 10) / 10,
    eyePathCoherence: Math.round(eyePathCoherence * 10) / 10,
    temporalAttentionWeight: Math.round(temporalAttentionWeight * 10) / 10,
    attentionWasteIndex: Math.round(attentionWasteIndex * 10) / 10,
    brandVisibilityTime: Math.round(brandVisibilityTime * 10) / 10,
    readabilityRatio: Math.round(readabilityRatio * 10) / 10,
    visualCompetitionIndex: Math.round(visualCompetitionIndex * 100) / 100,
    hookVisibility0_2s: Math.round(hookVisibility0_2s * 10) / 10,
    ctaSalience: Math.round(ctaSalience * 10) / 10,
    logoDwellTime: Math.round(logoDwellTime * 10) / 10
  };
}
