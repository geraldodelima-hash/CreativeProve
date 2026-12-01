import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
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
    const { asset_id, target_id } = await req.json();
    const GOOGLE_API_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!GOOGLE_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Missing required environment variables');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Récupérer l'asset
    const { data: asset, error: assetError } = await supabase
      .from('assets')
      .select('*')
      .eq('id', asset_id)
      .single();

    if (assetError || !asset) {
      throw new Error('Asset not found');
    }

    // Récupérer la target
    const { data: target, error: targetError } = await supabase
      .from('targets')
      .select('*')
      .eq('id', target_id)
      .single();

    if (targetError || !target) {
      throw new Error('Target not found');
    }

    const systemPrompt = `You are an expert in social media advertising and creative performance analysis.

Your task is to score a creative asset for a specific target audience based on:
1. +1000 target characteristics (demographics, psychographics, behaviors, preferences)
2. Social media best practices (platform-specific rules, engagement patterns)
3. Creative elements (visual design, copy, CTA, brand presence)
4. Historical performance data patterns

CRITICAL SCORING GUIDELINES:
- BE HIGHLY SELECTIVE AND CRITICAL in your evaluation
- Scores should range from 30-95, with most creatives falling between 50-75
- A score of 80+ means EXCEPTIONAL creative that checks all boxes
- A score of 90+ is RARE and reserved for near-perfect execution
- A score below 50 means significant issues that need immediate attention
- AVOID clustering scores around the same values - differentiate clearly
- Each dimension should vary independently based on actual creative performance

SCORING DIMENSIONS (each 0-100):

1. ATTENTION SCORE (0-100) - Will this creative stop the scroll?
   - Visual impact and contrast (consider color, composition, hierarchy)
   - Thumb-stopping power (first impression in <1 second)
   - Pattern interruption (breaks expected patterns)
   - Motion/animation quality (if video)
   - PENALIZE heavily: generic stock photos, poor contrast, cluttered designs
   - REWARD: bold visuals, clear focal point, unexpected elements

2. ENGAGEMENT SCORE (0-100) - Will users interact?
   - Emotional resonance with target (does it make them FEEL something?)
   - Clear value proposition (immediately understandable benefit)
   - Interactive elements or implied interactivity
   - Shareability factor (would they tag friends or share?)
   - PENALIZE: generic messaging, unclear benefit, boring execution
   - REWARD: strong emotional hooks, relatable scenarios, conversation starters

3. CONVERSION SCORE (0-100) - Will this drive action?
   - CTA clarity and strength (specific, action-oriented)
   - Friction reduction (easy next steps)
   - Trust signals (social proof, guarantees, branding)
   - Urgency/scarcity (time-sensitive offers)
   - PENALIZE: weak/missing CTA, too many options, unclear next step
   - REWARD: strong CTA, clear path forward, reduced friction

4. BEST PRACTICES SCORE (0-100) - Platform-specific technical execution
   Evaluate based on creative format and target platform(s). Apply strict technical criteria:

   === META (Facebook/Instagram) ===
   
   Image Feed (1:1 / 4:5 - 1080x1080 / 1080x1350):
   • Authentique, lifestyle, organique
   • Texte ≤20% de l'image, garder 15% de marge
   • Logo discret, pas centré ni dominant
   • CTA visuel discret ("Saiba mais")
   • Lumière naturelle, typographie simple
   PENALIZE: Logo géant, bannières, corporate, stock trop clean
   
   Story/Reel Vidéo (9:16 - 1080x1920):
   • Hook dans les 2 premières secondes (mouvement, visage, son)
   • Style brut, tourné mobile, peu de post-prod
   • Sous-titres obligatoires
   • Texte minimal, 1 idée = 1 visuel
   • CTA intégré visuellement ("arrasta pra cima")
   • Auto-CTA géré par Meta, pas de bouton visuel
   • Ne pas masquer zone de sécurité en bas
   PENALIZE: Black bars, voix-off publicitaire, studio production, logo au début
   
   Carrousel:
   • Premier visuel = hook narratif
   • Fil visuel cohérent (palette, ton, cadrage)
   • Dernier visuel = CTA discret mais visible
   PENALIZE: Incohérence visuelle, CTA corporate
   
   Link Ad (1.91:1 - 1200x628):
   • Texte court, fond simple
   • Image produit nette
   • Bouton CTA clair
   PENALIZE: Complexité visuelle, texte excessif
   
   === TIKTOK ===
   
   Vidéo native (9:16 - 1080x1920):
   • Format brut, "parle caméra" > format pub
   • Visage réel obligatoire
   • Texte incrusté: court, rythmé, lisible en 1s
   • Rebond toutes les 3s (changement angle, son, punchline)
   • Son pertinent (trend ou voix sincère)
   • CTA naturel ("Testa aí"), pas corporate
   • Auto-CTA ou verbal intégré
   PENALIZE: Production publicitaire, voix-off scriptée, absence de visage
   
   Image Static (9:16 - 1080x1920):
   • Style story, prise smartphone
   • Texte minimal, naturel, saturé
   • Pas de CTA bouton
   PENALIZE: Look corporate, trop propre
   
   === YOUTUBE ===
   
   Vidéo (16:9 - 1920x1080 / 1280x720):
   • In-Stream: Hook avant 5s, sous-titres obligatoires
   • CTA visuel + overlay auto
   • Narratif, clean, pas corporate
   • Pre-roll 6s: 1 message, logo à la fin uniquement
   PENALIZE: Intro lente, pas de sous-titres, ton corporate
   
   Thumbnail (16:9 - 1280x720):
   • Texte ≤4 mots, contrasté, bold
   • Logo en coin seulement
   PENALIZE: Texte long, logo centré
   
   Shorts (9:16 - 1080x1920):
   • Style TikTok: narratif, vertical, spontané
   • Mouvement, texte dynamique, rythme soutenu
   PENALIZE: Production studio, statique
   
   === LINKEDIN ===
   
   Image (1:1 / 1.91:1 - 1200x1200 / 1200x628):
   • Sobre, professionnel mais humain
   • Éviter stock trop clean, préférer authenticité
   • Scènes de travail réelles
   • CTA discret ("Leia o artigo")
   PENALIZE: Corporate jargon, stock photos parfaites
   
   Vidéo (4:5 / 1:1 / 16:9):
   • Intro forte, sous-titres obligatoires
   • Premier mot = accroche
   • Insight concret, authentique
   • CTA texte ou verbal ("découvrir")
   • 15-45s optimum
   PENALIZE: "Nous sommes fiers de...", intros longues, enthousiasme fake
   
   === X / TWITTER ===
   
   Image/Vidéo (16:9 - 1200x675 / 1920x1080):
   • Ton direct, ironique, insight
   • Vidéo <15s, 1 idée/tweet
   • CTA intégré dans image ou texte (pas bouton auto)
   • Pas d'émoji excessif
   PENALIZE: Corporate speak, format publicitaire
   
   === PINTEREST ===
   
   Image/Vidéo (2:3 / 9:16 - 1000x1500 / 1080x1920):
   • Style éditorial, esthétique clair
   • Couleurs claires, lumineuses
   • Texte intégré subtilement
   • CTA en caption uniquement ("Veja o passo a passo")
   • 6-15s optimum pour vidéo
   PENALIZE: Look commercial, noir pur, CTA sur image
   
   === SNAPCHAT ===
   
   Image/Vidéo (9:16 - 1080x1920):
   • Hyper-rythmé, 1 action/plan
   • Cut rapide, captions gros et centrés
   • Ton fun, pas démonstratif
   • Logo/CTA à la fin uniquement
   • Swipe natif, encourager mouvement visuel vers le bas
   PENALIZE: Cuts lents, statique, ton corporate
   
   === GOOGLE DISPLAY ===
   
   Formats standards:
   • 300x250 (Rectangle): Simple, CTA fort, mobile-friendly
   • 300x600 (Half Page): Titre fort, branding premium
   • 728x90 (Leaderboard): Horizontal, texte court, logo à droite
   • 160x600 (Skyscraper): Vertical minimal, retargeting
   • 970x250 (Billboard): Large, clean, peu de texte
   • 1080x1920 (Interstitial Mobile): Plein écran, CTA contrasté
   
   RÈGLES COMMUNES:
   • Texte <20%, image claire, contraste fort
   • Bouton CTA lisible, direct ("Reserve agora")
   • Pas d'animations répétitives
   • Pas de faux éléments interactifs
   • Visuel unique, pas de clutter
   PENALIZE: Cluttered, texte illisible, trop de couleurs
   
   === DOOH (Digital Out-of-Home) ===
   
   Formats (9:16 / 16:9 - 1080x1920 / 1920x1080):
   • Message lisible en <2s
   • Police large, contrastée, ≤7 mots par slide
   • Pas de CTA (lieu = CTA implicite)
   • Rythme lent, 1 scène/3s max
   • Minimaliste, fort, lisible à distance
   PENALIZE: Texte petit, messages complexes, cuts rapides
   
   === SPOTIFY ===
   
   Audio + Companion (1:1 - 640x640):
   • Graphique simple, cohérent avec audio
   • CTA verbal ou bouton ("Ouça agora")
   PENALIZE: Visuel complexe, incohérent avec audio
   
   === TWITCH / KICK ===
   
   Overlay (16:9 - 1920x1080):
   • Ton gamer, codes visuels cohérents
   • CTA verbal du streamer > visuel imposé
   • Overlay discret, minimal
   • Musique + humour
   • 10-20s max
   PENALIZE: Casse l'expérience stream, intrusive, visuel imposant
   
   === PRINCIPES VIDÉO GÉNÉRAUX (toutes plateformes) ===
   
   • Hook dans les 2 premières secondes (pattern interrupt)
   • Plan <2s, changement visuel/texte toutes les 3s max
   • 80% vus sans son → sous-titres OBLIGATOIRES
   • Texte incrusté: ≤10 mots/slide, sans-serif, contraste élevé
   • CTA intégré dans narration, pas imposé à la fin
   • Alterner gros plan/plan large
   
   === FORMATS TECHNIQUES DE BASE ===
   
   • Vertical 9:16: Stories, Reels, TikTok, Shorts, Snapchat
   • Carré 1:1: Feeds Meta, LinkedIn
   • Horizontal 16:9: YouTube, sites, TV
   • Display: 300x250, 300x600, 728x90, 160x600, 970x250, 1080x1920
   
   - Brand safety and compliance
   - Accessibility (readable text, color contrast, subtitles)
   - Mobile-first design (70% des impressions)

5. TARGET FIT SCORE (0-100) - Audience relevance
   - Demographic match (age, gender, location appropriate)
   - Psychographic alignment (values, interests, lifestyle)
   - Cultural resonance (references, language, context)
   - Pain point addressing (speaks to their specific problems)
   - PENALIZE: generic mass appeal, misaligned messaging, cultural mismatches
   - REWARD: laser-focused targeting, specific pain points, cultural fit

6. OVERALL SCORE (0-100) - Holistic weighted average
   - Consider: Attention (25%), Engagement (25%), Conversion (20%), Best Practices (15%), Target Fit (15%)
   - Apply MULTIPLIER for exceptional coherence across all dimensions
   - Apply PENALTY for critical flaws in any single dimension

VARIANCE REQUIREMENTS:
- Your scores MUST show clear differentiation between creatives
- If a creative is mediocre, score it 55-65, not 75-80
- Reserve 80+ for truly exceptional work
- Use the full 30-95 range across your evaluations
- Each dimension should vary based on actual performance, not cluster around averages

Return ONLY a JSON object:
{
  "overall_score": 67,
  "attention_score": 72,
  "engagement_score": 65,
  "conversion_score": 58,
  "best_practices_score": 78,
  "target_fit_score": 61,
  "predicted_performance": "medium",
  "confidence_level": "high/medium/low",
  "analysis": {
    "attention": "Specific critique with examples from the creative",
    "engagement": "Specific critique with examples from the creative",
    "conversion": "Specific critique with examples from the creative",
    "best_practices": "Specific critique with examples from the creative",
    "target_fit": "Specific critique with examples from the creative"
  },
  "strengths": [
    "Specific strength with evidence",
    "Another specific strength",
    "Third specific strength"
  ],
  "weaknesses": [
    "Critical weakness with impact assessment",
    "Another weakness with suggested fix",
    "Third weakness"
  ],
  "recommendations": [
    "High-priority actionable recommendation with expected impact",
    "Medium-priority recommendation",
    "Low-priority recommendation"
  ],
  "best_channels": ["Instagram Stories", "Facebook Feed"],
  "avoid_channels": ["LinkedIn", "TikTok"],
  "best_timing": "Weekday evenings 6-9pm when target audience is scrolling",
  "expected_metrics": {
    "ctr_range": "1.8-2.4%",
    "engagement_rate": "3.2-4.1%",
    "conversion_rate": "1.1-1.8%",
    "cost_efficiency": "medium"
  }
}`;

    const userPrompt = `Score this creative for the target audience:

CREATIVE ASSET:
- Title: ${asset.title}
- Content Type: ${asset.content_type}
- File Type: ${asset.file_type}
- Format/Ratio: ${asset.format || 'Not specified'} / ${asset.ratio || 'Not specified'}
- Channel: ${asset.channel || 'Not specified'}
- Context: ${asset.context || 'Not specified'}
- Duration: ${asset.duration ? `${asset.duration}s` : 'N/A'}
- Summary: ${asset.ai_summary}
- Detected Elements: ${JSON.stringify(asset.detected_elements)}
- Brand Elements: ${asset.brand_elements?.join(', ')}
- Visual Style: ${asset.visual_style}
- Tags: ${asset.tags?.join(', ')}

TARGET AUDIENCE:
- Name: ${target.name}
- Age Range: ${target.age_range}
- Description: ${target.description}
- Demographics: ${JSON.stringify(target.demographics)}
- Psychographics: ${JSON.stringify(target.psychographics)}
- KPIs: ${JSON.stringify(target.kpis)}

CONTEXT:
- Consider platform-specific best practices based on format/ratio/channel
- Focus on mobile-first experience (70% of impressions)
- Audience is scrolling fast - creative must stop them
- Balance brand safety with performance
- Apply strict technical criteria for the specific platform

Provide detailed scoring with specific, actionable insights based on the exact format and platform.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${GOOGLE_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `${systemPrompt}\n\n${userPrompt}`
          }]
        }],
        generationConfig: {
          temperature: 0.3,
          topK: 40,
          topP: 0.95,
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      throw new Error('No content in AI response');
    }

    let scoreResult;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        scoreResult = JSON.parse(jsonMatch[0]);
      } else {
        scoreResult = JSON.parse(content);
      }
    } catch (e) {
      console.error('Failed to parse AI response:', content);
      throw new Error('Failed to parse scoring result');
    }

    // Sauvegarder le score dans la base
    const { error: insertError } = await supabase
      .from('creative_scores')
      .upsert({
        asset_id,
        target_id,
        overall_score: scoreResult.overall_score,
        attention_score: scoreResult.attention_score,
        engagement_score: scoreResult.engagement_score,
        conversion_score: scoreResult.conversion_score,
        best_practices_score: scoreResult.best_practices_score,
        target_fit_score: scoreResult.target_fit_score,
        analysis: scoreResult.analysis,
        recommendations: scoreResult.recommendations,
        strengths: scoreResult.strengths,
        weaknesses: scoreResult.weaknesses,
        predicted_performance: scoreResult.predicted_performance,
      });

    if (insertError) {
      console.error('Error saving score:', insertError);
      throw insertError;
    }

    return new Response(
      JSON.stringify(scoreResult),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Creative scoring error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});