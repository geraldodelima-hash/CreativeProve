import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.75.0';
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders, { admin: true });
  if (caller instanceof Response) return caller;

  try {
    const { targetId, fileData } = await req.json();
    const GOOGLE_AI_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!GOOGLE_AI_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Missing required environment variables');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    console.log('Analyzing target with Google AI Studio (Gemini 2.0 Flash):', targetId);

    // Prepare prompt for Gemini
    const prompt = `Analise os seguintes dados de público-alvo e gere uma análise completa:

${fileData}

Retorne um JSON com a seguinte estrutura (APENAS JSON, sem markdown):
{
  "summary": "Resumo narrativo do público em tom natural (2-3 frases)",
  "demographics": {
    "age_range": "faixa etária predominante",
    "gender": "predominância de gênero",
    "social_class": "classe social",
    "location": "localização/região",
    "lifestyle": "estilo de vida"
  },
  "psychographics": {
    "interests": ["interesse1", "interesse2"],
    "values": ["valor1", "valor2"],
    "behaviors": ["comportamento1", "comportamento2"]
  },
  "media_consumption": {
    "channels": [
      {"name": "Instagram", "intensity": "Alta", "score": 90},
      {"name": "YouTube", "intensity": "Alta", "score": 85},
      {"name": "TikTok", "intensity": "Média", "score": 60},
      {"name": "LinkedIn", "intensity": "Baixa", "score": 30}
    ],
    "opportunities": ["oportunidade1", "oportunidade2"]
  },
  "emotional_profile": {
    "archetypes": ["Energético", "Confiável"],
    "emotions": {
      "joy": 85,
      "trust": 75,
      "desire": 60,
      "belonging": 80,
      "curiosity": 70
    }
  },
  "insights": [
    "insight específico 1",
    "insight específico 2",
    "insight específico 3"
  ],
  "creative_recommendations": [
    "recomendação criativa 1",
    "recomendação criativa 2"
  ]
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GOOGLE_AI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.3,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Google AI Studio error:', response.status, errorText);
      throw new Error(`Google AI Studio error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      throw new Error('No content in Google AI Studio response');
    }

    // Parse JSON response
    let analysisData;
    try {
      const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysisData = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', content);
      throw new Error('Invalid JSON response from Gemini');
    }

    // Update target with analysis
    const { error: updateError } = await supabase
      .from('targets')
      .update({
        ai_summary: analysisData.summary,
        demographics: analysisData.demographics,
        psychographics: analysisData.psychographics,
        media_consumption: analysisData.media_consumption,
        emotional_profile: analysisData.emotional_profile,
        archetypes: analysisData.emotional_profile.archetypes,
        status: 'active',
        updated_at: new Date().toISOString()
      })
      .eq('id', targetId);

    if (updateError) {
      console.error('Error updating target:', updateError);
      throw updateError;
    }

    // Start creative matching in background (non-blocking)
    const matchingPromise = (async () => {
      try {
        const { data: creatives, error: creativesError } = await supabase
          .from('creatives')
          .select('id, ai_analysis');

        if (!creativesError && creatives) {
          console.log(`Processing ${creatives.length} creatives for matching...`);
          
          await supabase
            .from('target_creative_matches')
            .delete()
            .eq('target_id', targetId);
          
          // Batch insert all matches at once
          const matchRows = creatives.map(creative => {
            const emotionalMatch = calculateEmotionalMatch(analysisData.emotional_profile, creative.ai_analysis);
            return {
              target_id: targetId,
              creative_id: creative.id,
              emotional_match: emotionalMatch,
              affinity_score: emotionalMatch,
              resonance_score: Math.max(20, Math.round(emotionalMatch * 0.92)),
              analysis: {
                insights: analysisData.insights,
                recommendations: analysisData.creative_recommendations
              }
            };
          });

          if (matchRows.length > 0) {
            const { error: insertError } = await supabase
              .from('target_creative_matches')
              .insert(matchRows);
            if (insertError) console.error('Error batch inserting matches:', insertError);
          }
          
          console.log('All creative matches updated successfully');
        }
      } catch (err) {
        console.error('Background matching error:', err);
      }
    })();

    // Use EdgeRuntime.waitUntil if available for true background processing
    if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) {
      EdgeRuntime.waitUntil(matchingPromise);
    } else {
      matchingPromise.catch(console.error);
    }

    console.log('Target analysis completed, matching in background');

    return new Response(
      JSON.stringify({ success: true, analysis: analysisData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-target:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

function calculateEmotionalMatch(targetProfile: any, creativeAnalysis: any): number {
  console.log('Calculating match for target:', targetProfile);
  console.log('Creative analysis:', creativeAnalysis);

  // Return default if no data
  if (!targetProfile || !creativeAnalysis) {
    console.log('Missing profile or analysis, returning default 35');
    return 35;
  }

  let emotionalScore = 0;
  let messageToneScore = 0;
  let hasEmotionalData = false;
  let hasMessageData = false;

  // 1. EMOTIONAL FIT (60% weight) - Principal factor
  if (targetProfile.emotions && creativeAnalysis.detected_elements?.main_emotion) {
    hasEmotionalData = true;
    const targetEmotions = targetProfile.emotions;
    const creativeEmotion = creativeAnalysis.detected_elements.main_emotion.toLowerCase();
    
    // Map creative emotion to target emotions
    const emotionMapping: Record<string, string[]> = {
      'joy': ['alegria', 'felicidade', 'conforto', 'otimismo'],
      'trust': ['confiança', 'segurança', 'confiável'],
      'desire': ['desejo', 'aspiração', 'ambição'],
      'belonging': ['pertencimento', 'conexão', 'comunidade'],
      'curiosity': ['curiosidade', 'descoberta', 'inovação'],
      'excitement': ['empolgação', 'energia', 'entusiasmo', 'oportunidade']
    };

    // Find matching emotion
    let matchedEmotion = false;
    let bestEmotionValue = 0;
    
    for (const [targetEmotion, keywords] of Object.entries(emotionMapping)) {
      if (keywords.some(kw => creativeEmotion.includes(kw))) {
        const targetValue = targetEmotions[targetEmotion] || 0;
        if (targetValue > bestEmotionValue) {
          bestEmotionValue = targetValue;
          matchedEmotion = true;
        }
      }
    }

    // Conservative scoring: only high target emotions (>70) get bonus
    if (matchedEmotion && bestEmotionValue >= 70) {
      emotionalScore = Math.min(85, bestEmotionValue); // Cap at 85
    } else if (matchedEmotion && bestEmotionValue >= 50) {
      emotionalScore = Math.min(65, bestEmotionValue - 5); // Moderate match
    } else if (matchedEmotion) {
      emotionalScore = 45; // Weak match
    } else {
      emotionalScore = 30; // No clear match
    }

    console.log('Emotional fit score:', emotionalScore, '(target emotion value:', bestEmotionValue, ')');
  }

  // 2. MESSAGE & TONE ALIGNMENT (40% weight) - Secondary factor
  if (creativeAnalysis.score_breakdown?.message_tone) {
    hasMessageData = true;
    const rawMessageScore = (creativeAnalysis.score_breakdown.message_tone.score / 
                             creativeAnalysis.score_breakdown.message_tone.max) * 100;
    
    // Check behavioral alignment for tone bonus
    let toneAlignment = 0;
    if (targetProfile.psychographics?.behaviors && creativeAnalysis.score_breakdown.message_tone.reason) {
      const behaviors = targetProfile.psychographics.behaviors.join(' ').toLowerCase();
      const messageReason = creativeAnalysis.score_breakdown.message_tone.reason.toLowerCase();
      
      // Bonus only for strong alignment
      if (behaviors.includes('digital') && messageReason.includes('informal')) toneAlignment = 8;
      if (behaviors.includes('conectado') && messageReason.includes('urgência')) toneAlignment = 8;
      if (behaviors.includes('jovem') && messageReason.includes('moderno')) toneAlignment = 8;
      if (behaviors.includes('profissional') && messageReason.includes('formal')) toneAlignment = 8;
    }

    // Be more conservative with message/tone scoring
    messageToneScore = Math.min(80, rawMessageScore * 0.85 + toneAlignment);
    console.log('Message/tone fit score:', messageToneScore, '(raw:', rawMessageScore, 'alignment bonus:', toneAlignment, ')');
  }

  // Calculate final score with conservative approach
  if (!hasEmotionalData && !hasMessageData) {
    console.log('No matching data available, returning 35');
    return 35;
  }

  // Weighted average: 60% emotional + 40% message/tone
  const finalScore = Math.round(
    (emotionalScore * 0.60) + (messageToneScore * 0.40)
  );
  
  console.log('Final match score:', finalScore, '(emotional:', emotionalScore, 'message:', messageToneScore, ')');
  
  // Apply conservative cap: maximum 85
  return Math.max(20, Math.min(85, finalScore));
}
