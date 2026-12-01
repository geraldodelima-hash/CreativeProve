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
    const { creative_id, target_id, platform, campaign_objective } = await req.json();

    if (!creative_id) {
      throw new Error('creative_id is required');
    }

    console.log('🎬 Starting CRS+ v13.1 video scoring for creative:', creative_id);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch creative
    const { data: creative, error: creativeError } = await supabase
      .from('creatives')
      .select('*')
      .eq('id', creative_id)
      .single();

    if (creativeError || !creative) {
      throw new Error('Creative not found');
    }

    // Fetch video analysis with eye_tracking_metrics (get the most recent one)
    const { data: videoAnalysis, error: analysisError } = await supabase
      .from('video_analysis')
      .select('*')
      .eq('creative_id', creative_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (analysisError) {
      console.error('Error fetching video analysis:', analysisError);
      throw new Error('Error fetching video analysis: ' + analysisError.message);
    }

    if (!videoAnalysis) {
      throw new Error('Video analysis not found - please analyze the video first');
    }

    console.log('✅ Video analysis fetched:', videoAnalysis.id);

    // Fetch target if provided
    let target = null;
    if (target_id) {
      const { data: targetData } = await supabase
        .from('targets')
        .select('*')
        .eq('id', target_id)
        .single();
      target = targetData;
    }

    // Build VertexAnalysis from video_analysis
    const vertexAnalysis = {
      emotionalAlignment: (videoAnalysis.emotion_product_alignment || 0.7) * 100,
      narrativeClarity: (videoAnalysis.narrative_clarity || 0.6) * 100,
      tonalCoherence: (videoAnalysis.tonal_coherence || 0.65) * 100,
      visualAudioSync: (videoAnalysis.visual_audio_sync || 0.7) * 100,
      dominantEmotions: (videoAnalysis.dominant_emotions || []).map((e: any) => e.emotion || 'neutral'),
      textLegibility: (videoAnalysis.text_legibility_avg || 0.75) * 100
    };

    // Calculate CRS+ score using crsPlusV13 logic
    const eyeTrackingMetrics = videoAnalysis.eye_tracking_metrics || {};
    const objectiveToUse = campaign_objective || creative.campaign_objective || 'brandformance';
    const platformToUse = platform || 'tiktok';

    // Calculate CRS+ v13.1 score
    const crsResult = await calculateCRSPlusForVideo({
      eyeTrackingMetrics,
      vertexAnalysis,
      objective: objectiveToUse,
      platform: platformToUse,
      mediaType: 'video',
      duration: videoAnalysis.duration_seconds,
      aspectRatio: creative.ratio || '9:16',
      target,
      lovableApiKey
    });

    console.log('✅ CRS+ score calculated:', crsResult.scores.CRS_plus);

    // Store adjusted score if target provided
    if (target_id) {
      const { error: scoreError } = await supabase
        .from('creative_adjusted_scores')
        .upsert({
          creative_id,
          target_id,
          adjusted_score: crsResult.scores.CRS_plus,
          explanation: crsResult.insights.join(' | '),
          top_contributors: crsResult.recommendations,
          target_vector_impact: {
            attention: crsResult.scores.attention,
            clarity: crsResult.scores.clarity,
            emotion: crsResult.scores.emotion,
            coherence: crsResult.scores.coherence,
            impact: crsResult.scores.impact
          },
          confidence_index: crsResult.confidenceIndex,
          updated_at: new Date().toISOString()
        });

      if (scoreError) {
        console.error('Error storing adjusted score:', scoreError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        creative_id,
        target_id,
        crs_plus_score: crsResult.scores.CRS_plus,
        confidence_index: crsResult.confidenceIndex,
        sub_scores: {
          attention: crsResult.scores.attention,
          clarity: crsResult.scores.clarity,
          emotion: crsResult.scores.emotion,
          coherence: crsResult.scores.coherence,
          impact: crsResult.scores.impact
        },
        alerts: crsResult.alerts,
        recommendations: crsResult.recommendations,
        insights: crsResult.insights,
        platform_estimates: crsResult.platformEstimates
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in score-video-crs-plus:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// Calculate CRS+ score for video with CRS+ v13.1 logic
async function calculateCRSPlusForVideo(input: any) {
  const {
    eyeTrackingMetrics,
    vertexAnalysis,
    objective,
    platform,
    mediaType,
    duration,
    aspectRatio,
    target,
    lovableApiKey
  } = input;

  // Adaptive weights by objective
  const OBJECTIVE_WEIGHTS: Record<string, any> = {
    awareness: {
      attention: 0.30,
      clarity: 0.15,
      emotion: 0.30,
      coherence: 0.15,
      impact: 0.10
    },
    conversion: {
      attention: 0.20,
      clarity: 0.35,
      emotion: 0.10,
      coherence: 0.20,
      impact: 0.15
    },
    brandformance: {
      attention: 0.25,
      clarity: 0.25,
      emotion: 0.20,
      coherence: 0.20,
      impact: 0.10
    }
  };

  const weights = OBJECTIVE_WEIGHTS[objective] || OBJECTIVE_WEIGHTS.brandformance;

  // Calculate sub-scores (0-100)
  const attentionScore = calculateAttentionScore(eyeTrackingMetrics);
  const clarityScore = calculateClarityScore(eyeTrackingMetrics, vertexAnalysis);
  const emotionScore = calculateEmotionScore(vertexAnalysis);
  const coherenceScore = calculateCoherenceScore(eyeTrackingMetrics, vertexAnalysis);
  const impactScore = calculateImpactScore(eyeTrackingMetrics);

  // Calculate weighted CRS+ score
  const rawScore = 
    attentionScore * weights.attention +
    clarityScore * weights.clarity +
    emotionScore * weights.emotion +
    coherenceScore * weights.coherence +
    impactScore * weights.impact;

  // Platform multipliers
  const PLATFORM_MULTIPLIERS: Record<string, number> = {
    tiktok: 1.05,
    meta: 1.00,
    youtube: 0.98,
    linkedin: 0.95,
    display: 0.95,
    x: 1.02,
    snapchat: 1.03,
    pinterest: 0.97,
    dooh: 0.90,
    spotify: 0.92,
    twitch: 1.00
  };

  const platformMultiplier = PLATFORM_MULTIPLIERS[platform.toLowerCase()] || 1.0;
  const finalScore = Math.min(100, rawScore * platformMultiplier);

  // Confidence index
  const confidenceIndex = calculateConfidenceIndex(eyeTrackingMetrics, vertexAnalysis);

  // Format validation
  const formatAlerts = validateFormat(mediaType, aspectRatio, duration, platform);

  // Generate insights
  const insights = generateInsights({
    attention: attentionScore,
    clarity: clarityScore,
    emotion: emotionScore,
    coherence: coherenceScore,
    impact: impactScore
  }, objective);

  // Generate recommendations
  const recommendations = generateRecommendations(
    {
      attention: attentionScore,
      clarity: clarityScore,
      emotion: emotionScore,
      coherence: coherenceScore,
      impact: impactScore
    },
    eyeTrackingMetrics,
    vertexAnalysis,
    objective
  );

  // Platform estimates
  const platformEstimates = Object.keys(PLATFORM_MULTIPLIERS).map(p => ({
    platform: p,
    score: Math.min(100, rawScore * PLATFORM_MULTIPLIERS[p]),
    label: p.charAt(0).toUpperCase() + p.slice(1)
  }));

  return {
    scores: {
      CRS_plus: Math.round(finalScore * 10) / 10,
      attention: Math.round(attentionScore * 10) / 10,
      clarity: Math.round(clarityScore * 10) / 10,
      emotion: Math.round(emotionScore * 10) / 10,
      coherence: Math.round(coherenceScore * 10) / 10,
      impact: Math.round(impactScore * 10) / 10
    },
    confidenceIndex: Math.round(confidenceIndex * 100) / 100,
    alerts: formatAlerts,
    insights,
    recommendations,
    platformEstimates
  };
}

// Sub-score calculations
function calculateAttentionScore(eyeMetrics: any): number {
  const focusEfficiency = eyeMetrics.focusEfficiency || 50;
  const hookVisibility = eyeMetrics.hookVisibility0_2s || 50;
  const eyePathCoherence = eyeMetrics.eyePathCoherence || 60;
  
  return (focusEfficiency * 0.4 + hookVisibility * 0.4 + eyePathCoherence * 0.2);
}

function calculateClarityScore(eyeMetrics: any, vertexAnalysis: any): number {
  const readability = eyeMetrics.readabilityRatio || 70;
  const narrativeClarity = vertexAnalysis.narrativeClarity || 60;
  const visualCompetition = 100 - (eyeMetrics.visualCompetitionIndex * 100 || 50);
  
  return (readability * 0.35 + narrativeClarity * 0.35 + visualCompetition * 0.30);
}

function calculateEmotionScore(vertexAnalysis: any): number {
  const emotionalAlignment = vertexAnalysis.emotionalAlignment || 70;
  const tonalCoherence = vertexAnalysis.tonalCoherence || 65;
  
  return (emotionalAlignment * 0.6 + tonalCoherence * 0.4);
}

function calculateCoherenceScore(eyeMetrics: any, vertexAnalysis: any): number {
  const eyePathCoherence = eyeMetrics.eyePathCoherence || 60;
  const visualAudioSync = vertexAnalysis.visualAudioSync || 70;
  const tonalCoherence = vertexAnalysis.tonalCoherence || 65;
  
  return (eyePathCoherence * 0.35 + visualAudioSync * 0.35 + tonalCoherence * 0.30);
}

function calculateImpactScore(eyeMetrics: any): number {
  const brandVisibility = eyeMetrics.brandVisibilityTime || 0;
  const ctaSalience = eyeMetrics.ctaSalience || 70;
  const hookVisibility = eyeMetrics.hookVisibility0_2s || 50;
  
  const brandScore = Math.min(100, brandVisibility * 10); // Scale 0-10s to 0-100
  return (brandScore * 0.4 + ctaSalience * 0.3 + hookVisibility * 0.3);
}

function calculateConfidenceIndex(eyeMetrics: any, vertexAnalysis: any): number {
  let confidence = 0.7; // Base confidence
  
  if (eyeMetrics.focusEfficiency > 0) confidence += 0.1;
  if (eyeMetrics.readabilityRatio > 0) confidence += 0.1;
  if (vertexAnalysis.narrativeClarity > 0) confidence += 0.1;
  
  return Math.min(1.0, confidence);
}

function validateFormat(mediaType: string, aspectRatio: string, duration: number, platform: string): any[] {
  const alerts: any[] = [];
  
  const PLATFORM_REQUIREMENTS: Record<string, any> = {
    tiktok: { mediaType: 'video', aspectRatio: '9:16', maxDuration: 60 },
    meta: { mediaType: 'video', aspectRatio: '9:16', maxDuration: 60 },
    youtube: { mediaType: 'video', aspectRatio: '16:9', maxDuration: 300 }
  };
  
  const req = PLATFORM_REQUIREMENTS[platform.toLowerCase()];
  if (req) {
    if (req.aspectRatio !== aspectRatio) {
      alerts.push({
        type: 'format_mismatch',
        active: true,
        severity: 'medium',
        message: `Format ${aspectRatio} non optimal pour ${platform} (recommandé: ${req.aspectRatio})`
      });
    }
    if (duration > req.maxDuration) {
      alerts.push({
        type: 'duration_exceeded',
        active: true,
        severity: 'high',
        message: `Durée ${duration}s dépasse la limite de ${req.maxDuration}s pour ${platform}`
      });
    }
  }
  
  return alerts;
}

function generateInsights(scores: any, objective: string): string[] {
  const insights: string[] = [];
  
  if (scores.attention > 75) {
    insights.push("Excellente captation d'attention - le hook fonctionne bien");
  } else if (scores.attention < 50) {
    insights.push("Attention faible - retravailler le hook 0-2s");
  }
  
  if (scores.clarity < 60) {
    insights.push("Message peu clair - simplifier la hiérarchie visuelle");
  }
  
  if (objective === 'awareness' && scores.emotion < 65) {
    insights.push("Pour l'awareness, renforcer la résonance émotionnelle");
  }
  
  return insights;
}

function generateRecommendations(scores: any, eyeMetrics: any, vertexAnalysis: any, objective: string): any[] {
  const recommendations: any[] = [];
  
  if (scores.attention < 70) {
    recommendations.push({
      action: "Renforcer le hook 0-2s avec un élément visuel ou verbal fort",
      expected_gain_pts: 8.5,
      priority: 'high'
    });
  }
  
  if (eyeMetrics.readabilityRatio < 60) {
    recommendations.push({
      action: "Augmenter le contraste texte/fond pour améliorer la lisibilité",
      expected_gain_pts: 6.2,
      priority: 'high'
    });
  }
  
  if (scores.emotion < 65 && objective === 'awareness') {
    recommendations.push({
      action: "Ajouter de la musique ou des visages pour renforcer l'émotion",
      expected_gain_pts: 7.5,
      priority: 'medium'
    });
  }
  
  if (eyeMetrics.brandVisibilityTime < 3) {
    recommendations.push({
      action: "Augmenter la durée de visibilité du logo (actuellement < 3s)",
      expected_gain_pts: 5.0,
      priority: 'medium'
    });
  }
  
  return recommendations.sort((a, b) => b.expected_gain_pts - a.expected_gain_pts);
}
