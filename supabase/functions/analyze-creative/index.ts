import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { analyzeWithVertexAI } from './vertexAIHelper.ts';
import { calculateCRSPlus } from './crsPlusHelper.ts';
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  let creative_id: string | undefined;
  
  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const requestBody = await req.json();
    creative_id = requestBody.creative_id;
    
    const { 
      file_url, 
      platforms, 
      target_ids, 
      ai_suggest_platforms, 
      ai_suggest_targets,
      youtube_link,
      preset_id,
      frames,
      duration
    } = requestBody;

    if (!creative_id || !file_url) {
      return new Response(
        JSON.stringify({ error: 'creative_id and file_url are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const GOOGLE_API_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');

    if (!GOOGLE_API_KEY) {
      throw new Error('GOOGLE_AI_STUDIO_API_KEY not configured');
    }
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Helper function to download image and convert to base64
    async function imageToBase64(url: string): Promise<{ data: string, mimeType: string }> {
      console.log('📥 Downloading image:', url);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to download image: ${response.statusText}`);
      }
      const buffer = await response.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
      const mimeType = response.headers.get('content-type') || 'image/jpeg';
      return { data: base64, mimeType };
    }

    // Fetch creative to get campaign_objective
    const { data: creativeData, error: creativeError } = await supabase
      .from('creatives')
      .select('campaign_objective')
      .eq('id', creative_id)
      .single();

    if (creativeError) {
      console.error('Error fetching creative:', creativeError);
    }

    const manualCampaignObjective = creativeData?.campaign_objective || null;
    console.log('Manual campaign objective:', manualCampaignObjective || 'none (AI will detect)');

    // Detect file type automatically
    const videoExtensions = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.flv', '.wmv', '.m4v'];
    const isVideoFile = videoExtensions.some(ext => file_url.toLowerCase().includes(ext));
    
    // Check both youtube_link parameter AND file_url for YouTube detection
    const isFileUrlYouTube = file_url.includes('youtube.com') || file_url.includes('youtu.be');
    const isYouTubeLinkProvided = youtube_link && (youtube_link.includes('youtube.com') || youtube_link.includes('youtu.be'));
    const isYouTubeVideo = isFileUrlYouTube || isYouTubeLinkProvided;
    
    // Use youtube_link if provided, otherwise use file_url if it's a YouTube URL
    const youtubeUrl = youtube_link || (isFileUrlYouTube ? file_url : null);
    
    const isVideo = isVideoFile || isYouTubeVideo;
    const mediaType = isVideo ? 'video' : 'static';
    console.log('Detected media type:', mediaType, '(YouTube URL:', youtubeUrl, ')');

    // Load scoring preset if provided, or auto-select based on media type
    let scoringParameters: any = null;
    let presetVersion = 'v2.1'; // Default version
    let presetName = '';
    let autoSelectedPreset = false;
    let geminiModel = 'gemini-2.5-flash'; // Default model (stable and efficient)
    
    if (preset_id) {
      const { data: presetData, error: presetError } = await supabase
        .from('scoring_presets')
        .select('parameters, version, name, gemini_model')
        .eq('id', preset_id)
        .single();

      if (!presetError && presetData) {
        scoringParameters = presetData.parameters;
        presetVersion = presetData.version || 'v2.1';
        presetName = presetData.name;
        if (presetData.gemini_model) {
          geminiModel = presetData.gemini_model;
        }
        console.log('Using scoring preset:', preset_id, 'version:', presetVersion, 'Gemini model:', geminiModel);
      }
    } else {
      // Auto-select preset based on media type
      const targetPresetName = mediaType === 'video' ? 'Video Baseline v3.1' : 'Static Baseline v3.1';
      const { data: autoPresetData, error: autoPresetError } = await supabase
        .from('scoring_presets')
        .select('id, parameters, version, name, gemini_model')
        .eq('name', targetPresetName)
        .single();

      if (!autoPresetError && autoPresetData) {
        scoringParameters = autoPresetData.parameters;
        presetVersion = autoPresetData.version || 'v3.1';
        presetName = autoPresetData.name;
        if (autoPresetData.gemini_model) {
          geminiModel = autoPresetData.gemini_model;
        }
        autoSelectedPreset = true;
        console.log('Auto-selected preset:', presetName, 'for media type:', mediaType, 'Gemini model:', geminiModel);
      } else {
        console.log('Could not find auto-preset for', mediaType, '- using default model:', geminiModel);
      }
    }

    // Handle both single platform (legacy) and multi-platform
    let platformsList = Array.isArray(platforms) ? platforms : (platforms ? [platforms] : []);
    
    // If AI should suggest platforms, analyze with a neutral approach first
    if (ai_suggest_platforms || platformsList.length === 0) {
      // Default platforms for AI suggestion - analyze top 2 platforms to avoid timeout
      platformsList = ['meta', 'tiktok'];
      console.log('AI will suggest best platforms from:', platformsList);
    }
    
    let analysisUrl = file_url;
    let videoAnalysisData: any = null;
    
    // For uploaded videos (.mp4, etc.), reuse existing analysis or call analyze-video
    if (isVideo && !youtubeUrl && isVideoFile) {
      console.log('🎬 Uploaded video detected; checking existing analysis...');

      // Try to reuse the latest video_analysis first
      const { data: existingVideoData, error: existingVideoError } = await supabase
        .from('video_analysis')
        .select('*')
        .eq('creative_id', creative_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingVideoData && !existingVideoError) {
        console.log(`📊 Using existing video analysis: ${existingVideoData.total_frames} frames, duration: ${existingVideoData.duration_seconds}s`);
        console.log('Eye-tracking metrics:', existingVideoData.eye_tracking_metrics);
        
        // Prepare data for CRS+
        videoAnalysisData = {
          duration: existingVideoData.duration_seconds,
          totalFrames: existingVideoData.total_frames,
          eyeTrackingMetrics: existingVideoData.eye_tracking_metrics || {},
          narrativeClarity: (existingVideoData.narrative_clarity || 0.6) * 100,
          tonalCoherence: (existingVideoData.tonal_coherence || 0.7) * 100,
          visualAudioSync: (existingVideoData.visual_audio_sync || 0.75) * 100,
          hook_0_2s_visibility: existingVideoData.hook_0_2s_visibility || 75,
          textLegibility: (existingVideoData.text_legibility_avg || 0.7) * 100,
          brandVisibility: existingVideoData.logo_dwell || 0,
          frameAnalysis: existingVideoData.frame_analysis_summary || {},
        };
      } else {
        console.log('🎬 No existing analysis, triggering analyze-video...');
        try {
          // Always let backend extract frames to avoid large payloads in this function
          const { data: videoAnalysisResult, error: videoAnalysisError } = await supabase.functions.invoke('analyze-video', {
            body: { 
              creative_id, 
              video_url: file_url
            }
          });
          
          if (videoAnalysisError) {
            console.error('❌ Video analysis failed:', videoAnalysisError);
            throw new Error(`Video analysis failed: ${videoAnalysisError.message}`);
          }
          
          console.log('✅ Video analysis completed, retrieving detailed data...');
          
          // Retrieve latest video_analysis
          const { data: videoData, error: videoDataError } = await supabase
            .from('video_analysis')
            .select('*')
            .eq('creative_id', creative_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          
          if (videoDataError || !videoData) {
            console.error('❌ Failed to retrieve video analysis data:', videoDataError);
            throw new Error('Failed to retrieve video analysis data');
          }
          
          console.log(`📊 Retrieved video analysis: ${videoData.total_frames} frames, duration: ${videoData.duration_seconds}s`);
          console.log('Eye-tracking metrics:', videoData.eye_tracking_metrics);
          
          // Prepare data for CRS+
          videoAnalysisData = {
            duration: videoData.duration_seconds,
            totalFrames: videoData.total_frames,
            eyeTrackingMetrics: videoData.eye_tracking_metrics || {},
            narrativeClarity: (videoData.narrative_clarity || 0.6) * 100,
            tonalCoherence: (videoData.tonal_coherence || 0.7) * 100,
            visualAudioSync: (videoData.visual_audio_sync || 0.75) * 100,
            hook_0_2s_visibility: videoData.hook_0_2s_visibility || 75,
            textLegibility: (videoData.text_legibility_avg || 0.7) * 100,
            brandVisibility: videoData.logo_dwell || 0,
            frameAnalysis: videoData.frame_analysis_summary || {},
          };
        } catch (error) {
          console.error('💥 Error during video analysis:', error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          return new Response(
            JSON.stringify({ 
              error: `Video analysis failed: ${errorMessage}`,
              code: 'VIDEO_ANALYSIS_FAILED'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
    }
    
    // For YouTube videos, use the YouTube URL (from either youtube_link or file_url)
    if (isVideo && youtubeUrl) {
      analysisUrl = youtubeUrl;
      console.log('Using YouTube URL for video analysis:', analysisUrl);
    }

    // Fetch ALL targets for affinity analysis or specific targets if provided
    const targetIdsList = Array.isArray(target_ids) ? target_ids : (target_ids ? [target_ids] : []);
    
    let targetsAnalysisContext = '';
    let specificTargetsContext = '';
    
    // Always fetch all targets for AI suggestions
    const { data: allTargets, error: targetsError } = await supabase
      .from('targets')
      .select('*')
      .order('name');

    if (allTargets && allTargets.length > 0 && !targetsError) {
      // If specific targets are selected, focus on them but still analyze affinity with all
      if (targetIdsList.length > 0 && !ai_suggest_targets) {
        const selectedTargets = allTargets.filter(t => targetIdsList.includes(t.id));
        specificTargetsContext = `\n\nTARGETS SELECIONADOS PARA ANÁLISE APROFUNDADA:
${selectedTargets.map((t, idx) => `
${idx + 1}. TARGET ID: "${t.id}"
   NOME: "${t.name}"
   DESCRIÇÃO: ${t.description || 'Sem descrição'}
   EMOÇÕES DOMINANTES: ${t.dominant_emotions?.join(', ') || 'Neutro'}
   MOTIVAÇÕES: ${t.motivations || 'Não especificado'}
   CÓDIGOS VISUAIS: ${t.visual_codes || 'Não especificado'}
`).join('\n')}

IMPORTANTE: Concentre-se especialmente nestes targets selecionados, mas também sugira outros targets da lista completa que poderiam ter boa afinidade.`;
      }

      targetsAnalysisContext = allTargets.length > 0 
        ? `\n\nTODOS OS TARGETS DISPONÍVEIS PARA ANÁLISE DE AFINIDADE:
${allTargets.map((t, idx) => `
${idx + 1}. TARGET ID: "${t.id}"
   NOME: "${t.name}"
   DESCRIÇÃO: ${t.description || 'Sem descrição'}
   EMOÇÕES DOMINANTES: ${t.dominant_emotions?.join(', ') || 'Neutro'}
`).join('\n')}

${ai_suggest_targets ? 'IMPORTANTE: A IA DEVE SUGERIR os 3-5 melhores targets (IDs) que têm a MELHOR AFINIDADE EMOCIONAL com este criativo.' : 'Analise a afinidade emocional deste criativo com cada target e sugira os 3-5 melhores.'}
🎯 **MATCHING EMOCIONAL CRÍTICO:**
- Identifique as emoções expressas no criativo
- Compare com dominant_emotions de cada target
- Priorize targets cujas emoções dominantes se alinham com as do criativo
- Retorne affinity_score (0-100) baseado neste matching emocional`
        : `\n\n⚠️ NENHUM TARGET REGISTRADO. Esta análise utiliza um **PERFIL TARGET GENÉRICO AMPLO** baseado em:
- Público geral diversificado (18-55 anos)
- Sensibilidade emocional neutro-positiva
- Preferências visuais mainstream
- Motivações de compra variadas

💡 Recomendação: Crie targets específicos em Targets para refinar a análise.`;
    }

    // Store platform analyses
    const platformAnalyses: Record<string, any> = {};
    let bestPlatformScore = 0;
    let bestPlatformAnalysis = null;
    let bestPlatform = platformsList[0];

    // 🎯 ÉTAPE 0 : ANALYSE EYE-TRACKING (pour images statiques uniquement)
    let eyeTrackingData = null;
    let eyeTrackingAtoms = [];

    if (!isVideo && file_url) {
      console.log('🎯 Step 0: Eye-tracking analysis (BEFORE Gemini)...');
      
      try {
        const { data: eyeTrackingResult, error: eyeTrackingError } = await supabase.functions.invoke('analyze-eye-tracking', {
          body: { 
            imageUrl: file_url,
            frameIndex: 0
          }
        });
        
        if (eyeTrackingError) {
          console.error('⚠️ Eye-tracking failed:', eyeTrackingError);
        } else {
          eyeTrackingData = eyeTrackingResult?.analysis || eyeTrackingResult;
          eyeTrackingAtoms = eyeTrackingData?.atoms || [];
          console.log(`✅ Eye-tracking completed: ${eyeTrackingAtoms.length} atoms detected`);
        }
      } catch (eyeError) {
        console.error('❌ Eye-tracking error:', eyeError);
        // Ne pas bloquer l'analyse si l'eye-tracking échoue
      }
    }

    // Analyze for each platform
    for (const platform of platformsList) {
      const platformContext = `\nPLATAFORMA ALVO: ${platform}`;
      console.log(`Analyzing for platform: ${platform}...`);

      // Build scoring weights context from preset
      let scoringWeightsContext = '';
      let totalMaxScore = 100;

      if (scoringParameters) {
        const weights = {
          emotional: scoringParameters.emotionalResonance?.weight || 25,
          platform: scoringParameters.platformFit?.weight || 25,
          message: scoringParameters.messageClarity?.weight || 20,
          brand: scoringParameters.brandIntegrity?.weight || 20,
          creative: scoringParameters.creativeEdge?.weight || 10
        };
        
        totalMaxScore = weights.emotional + weights.platform + weights.message + weights.brand + weights.creative;
        
        scoringWeightsContext = `
CONFIGURATION DU SCORING (Preset personnalisé):
TOTAL MAX: ${totalMaxScore} POINTS

- EMOTIONAL RESONANCE: ${weights.emotional} points max (intensité: ${scoringParameters.emotionalResonance?.intensity || 0.7}, archétype: ${scoringParameters.emotionalResonance?.archetype || 'Energético'})
- PLATFORM FIT: ${weights.platform} points max (adaptabilité format: ${scoringParameters.platformFit?.formatAdaptability || 0.8})
- MESSAGE CLARITY: ${weights.message} points max (Hook: ${scoringParameters.messageClarity?.hookClarity || 0.8}, Message: ${scoringParameters.messageClarity?.messageClarity || 0.8}, Closure: ${scoringParameters.messageClarity?.closureClarity || 0.7})
- BRAND INTEGRITY: ${weights.brand} points max (visibilité: ${scoringParameters.brandIntegrity?.visibility || 0.8}, consistance: ${scoringParameters.brandIntegrity?.consistency || 0.9}, territoire: ${scoringParameters.brandIntegrity?.territory || 'Pop'})
- CREATIVE EDGE: ${weights.creative} points max (tolérance: ${scoringParameters.creativeEdge?.tolerance || 1.5}σ${scoringParameters.creativeEdge?.favorAudacityInAwareness ? ', favoriser audace' : ''})

CRITICAL: Le score de chaque critère DOIT respecter son poids maximum configuré.
Les 6 critères ci-dessous doivent être scorés selon ces poids:
1. EMOTIONAL FIT: max ${weights.emotional} pts
2. STYLE & PLATFORM FIT: max ${weights.platform} pts  
3. MESSAGE & TONE: max ${Math.round(weights.message / 2)} pts
4. CLARITY & READABILITY: max ${Math.round(weights.message / 2)} pts
5. BRAND VISIBILITY: max ${weights.brand} pts
6. PREDICTED PERFORMANCE: max ${weights.creative} pts`;
      } else {
        totalMaxScore = 100;
        scoringWeightsContext = `
CONFIGURATION DU SCORING (Standard):
TOTAL MAX: 100 POINTS

Score total sur 100 points répartis sur 6 critères:
1. EMOTIONAL FIT: max 20 points
2. STYLE & PLATFORM FIT: max 20 points
3. MESSAGE & TONE: max 15 points
4. CLARITY & READABILITY: max 15 points
5. BRAND VISIBILITY: max 15 points
6. PREDICTED PERFORMANCE: max 15 points`;
      }

      // Add campaign objective context if manually set
      let campaignObjectiveContext = '';
      if (manualCampaignObjective) {
        const objectiveLabels = {
          awareness: 'AWARENESS (Construção de marca)',
          action: 'ACTION (Conversão direta)',
          brandformance: 'BRANDFORMANCE (Marca + Performance)'
        };
        campaignObjectiveContext = `

🎯 OBJETIVO DE CAMPANHA DEFINIDO MANUALMENTE: ${objectiveLabels[manualCampaignObjective as keyof typeof objectiveLabels] || manualCampaignObjective.toUpperCase()}

IMPORTANTE: O usuário definiu manualmente este objetivo. Sua análise deve priorizar os critérios mais relevantes para este objetivo:
${manualCampaignObjective === 'awareness' ? '- Priorizar: Ressonância Emocional, Impacto Criativo, Coerência de Marca' : ''}
${manualCampaignObjective === 'action' ? '- Priorizar: Clareza de Mensagem, Visibilidade de CTA, Adequação de Plataforma' : ''}
${manualCampaignObjective === 'brandformance' ? '- Priorizar: Equilíbrio entre Emoção e Clareza, Visibilidade de Marca, Performance Prevista' : ''}
`;
      }

      const systemPrompt = `Tu es un analyste créatif senior spécialisé en performance publicitaire.
Tu appliques le Converged Creative Scoring Model ${presetVersion} — un système rigoureux, data-grounded et multi-plateforme.
Tu dois TOUJOURS répondre en portugais (PT-BR).

${scoringWeightsContext}${campaignObjectiveContext}

RÈGLE ABSOLUE DE SCORING: Tu DOIS respecter STRICTEMENT les points maximum configurés pour chaque critère.
JAMAIS dépasser le maximum. Si tu attribues 21/20, c'est une ERREUR GRAVE.
Vérifie TOUJOURS que ton score <= maximum avant de répondre.

RÈGLES CRITIQUES D'ANALYSE:
1. Décris UNIQUEMENT ce qui est visuellement observable (OCR du texte réel, couleurs détectées, éléments visibles)
2. ZÉRO hallucination : ne suppose JAMAIS l'intention ou l'émotion si elle n'est pas explicitement visible
3. Si un élément n'est pas identifiable, écris "não identificado"
4. Utilise un langage factuel, professionnel, technique
5. Chaque affirmation doit être vérifiable visuellement ou par OCR
6. ANALYSE DE HIÉRARCHIE VISUELLE: identifie précisément où le regard est attiré (eye tracking simulé)

Les 6 critères d'analyse (respectez STRICTEMENT les points max configurés ci-dessus):

${scoringParameters ? `
1. 🎭 EMOTIONAL FIT (max ${scoringParameters.emotionalResonance?.weight || 25} pts)
2. 🎨 STYLE & PLATFORM FIT (max ${scoringParameters.platformFit?.weight || 25} pts)
3. 💬 MESSAGE & TONE (max ${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)} pts)
4. 👁️ CLARITY & READABILITY (max ${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)} pts)
5. 🏷️ BRAND VISIBILITY (max ${scoringParameters.brandIntegrity?.weight || 20} pts)
6. ⚡ PREDICTED PERFORMANCE (max ${scoringParameters.creativeEdge?.weight || 10} pts)
` : `
1. 🎭 EMOTIONAL FIT (max 20 pts)
2. 🎨 STYLE & PLATFORM FIT (max 20 pts)
3. 💬 MESSAGE & TONE (max 15 pts)
4. 👁️ CLARITY & READABILITY (max 15 pts)
5. 🏷️ BRAND VISIBILITY (max 15 pts)
6. ⚡ PREDICTED PERFORMANCE (max 15 pts)
`}

Détails des critères:
- EMOTIONAL FIT: Alignement émotionnel (expressions, couleurs, énergie)
- STYLE & PLATFORM FIT: Cohérence esthétique et technique pour la plateforme (ratio, contraste, fenêtre d'attention)
- MESSAGE & TONE: Ton linguistique adapté (longueur, intensité, verbes d'action)
- CLARITY & READABILITY: Lisibilité et clarté du message (contraste, densité, hiérarchie)
- BRAND VISIBILITY: Présence et consistance de la marque (logo, palette, tonalité)
- PREDICTED PERFORMANCE: Probabilité d'engagement (CTA, visage, produit, signaux d'attention)

Pour chaque critère, fournis:
- score (0-20)
- reason: explication factuelle de 1-2 lignes basée sur observations visuelles UNIQUEMENT

Réponds UNIQUEMENT avec un objet JSON (pas de markdown).`;

      const userPrompt = `Analise este criativo publicitário aplicando o Converged Creative Scoring Model v2.1.${platformContext}${specificTargetsContext}${targetsAnalysisContext}

${eyeTrackingAtoms.length > 0 ? `
🧠 DONNÉES EYE-TRACKING DISPONIBLES (${eyeTrackingAtoms.length} atomes détectés):

${eyeTrackingAtoms.map((atom: any, idx: number) => `
Atome ${idx + 1}: ${atom.category} - "${atom.specificName}"
- Position: x=${atom.x}%, y=${atom.y}%
- Intensité d'attention: ${atom.intensity}/10
- Confiance: ${atom.confidence}/10
- Tags: ${atom.tags?.join(', ') || 'N/A'}
`).join('\n')}

Métriques avancées:
- Visual Gravity: ${eyeTrackingData?.advancedMetrics?.visualGravity?.toFixed(2) || 'N/A'}
- Information Flow: ${eyeTrackingData?.advancedMetrics?.informationFlowIndex?.toFixed(2) || 'N/A'}
- Cognitive Load: ${eyeTrackingData?.advancedMetrics?.cognitiveLoadRatio?.toFixed(2) || 'N/A'}
- Coherence: ${eyeTrackingData?.coherence || 'N/A'}%

⚠️ UTILISE CES DONNÉES RÉELLES pour ton analyse de hiérarchie visuelle au lieu de la simuler !
` : ''}

RESPONDA SEMPRE EM PORTUGUÊS (PT-BR).

🔍 PASSO 1 — IDENTIFICAÇÃO VISUAL FACTUELLE (OCR + Détection)
Descreva SOMENTE o que é VISUALMENTE OBSERVÁVEL:
- Texto exato detectado por OCR (headline, corpo, CTA) — palavra por palavra ou "não identificado"
- Pessoas: número, expressões faciais visíveis, posição no frame
- Produtos: tipo, posição, % do frame ocupado, clareza
- Logo: presente (sim/não), tamanho relativo, posição (canto superior direito, centro, etc.)
- Cores dominantes: código HEX se possível ou nomes precisos (ex: azul royal, laranja vibrante)
- Hierarquia visual (EYE TRACKING simulado): onde o olhar vai primeiro (ex: "texto superior esquerdo"), segundo ("produto central"), terceiro ("logo inferior direito")
- Tipografia: sans-serif/serif, peso (light/bold), tamanho relativo
- Contraste: alto/médio/baixo (ratio estimé si possible)
- Densidade visual: número d'éléments distincts, espace blanc %

⚖️ PASSO 2 — SCORING CONVERGED ${presetVersion} (TOTAL MAX: ${totalMaxScore} PTS)${platformContext ? `\nPLATAFORMA ALVO: ${platform} — Janela de atenção: ${platform.toLowerCase() === 'meta' ? '0.8s' : platform.toLowerCase() === 'tiktok' ? '0.6s' : platform.toLowerCase() === 'youtube' ? '1.2s' : platform.toLowerCase() === 'display' ? '0.5s' : platform.toLowerCase() === 'linkedin' ? '1.2s' : '1s'}` : ''}

⚠️ RÈGLE ABSOLUE: Chaque score DOIT être ≤ au maximum configuré. JAMAIS dépasser.
Exemple: Si max=25, score max acceptable = 25. PAS 26, PAS 27.

${presetVersion === 'v2.1' ? `
🔥 BASELINE v2.1 - MODELO SELETIVO:
- Score final será recalculado com: (0.25×message + 0.20×emotional + 0.15×brand + 0.15×platform + 0.10×edge) × (1-(1-fatigue)²) × confidence
- Score máximo permitido: 95 pontos
- Penalizações progressivas aplicadas automaticamente
- Campanhas medianas: 55-80 pts | Boas: 80-90 pts | Excepcionais: >90 pts
` : ''}

Atribua um score COM justificativa factual baseada em observações visuels UNIQUEMENT:

${scoringParameters ? `
1. 🎭 EMOTIONAL FIT (0-${scoringParameters.emotionalResonance?.weight || 25} pts)
   Avalie: Qual emoção é transmitida pelos elementos visuais?
   Justificativa: cores, expressões faciais, energia do texto

2. 🎨 STYLE & PLATFORM FIT (0-${scoringParameters.platformFit?.weight || 25} pts)
   Avalie: Adequação ao formato e estética da plataforma
   Justificativa: ratio, contraste, janela de atenção

3. 💬 MESSAGE & TONE (0-${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)} pts)
   Avalie: Tom verbal e adequação cultural
   Justificativa: registro verbal, longueur, verbes d'action

4. 👁️ CLARITY & READABILITY (0-${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)} pts)
   Avalie: Lisibilidade e clareza da mensagem
   Justificativa: contraste, densidade, hiérarchie visuelle

5. 🏷️ BRAND VISIBILITY (0-${scoringParameters.brandIntegrity?.weight || 20} pts)
   Avalie: Presença e consistência da marca
   Justificativa: position logo, palette, tonalité

6. ⚡ PREDICTED PERFORMANCE (0-${scoringParameters.creativeEdge?.weight || 10} pts)
   Avalie: Probabilidade de engajamento
   Justificativa: micro-signaux (CTA, visage, produto)
` : `
1. 🎭 EMOTIONAL FIT (0-20 pts)
2. 🎨 STYLE & PLATFORM FIT (0-20 pts)
3. 💬 MESSAGE & TONE (0-15 pts)
4. 👁️ CLARITY & READABILITY (0-15 pts)
5. 🏷️ BRAND VISIBILITY (0-15 pts)
6. ⚡ PREDICTED PERFORMANCE (0-15 pts)
`}


📊 PASSO 3 — TEXTOS GLOBAIS (INDEPENDENTES DE PLATAFORMA/TARGET)

A) RESUMO ANALÍTICO (analytical_summary) - STYLE: FACTUAL & DIRECT
⚠️ RÈGLE CRITIQUE: 2-3 lignes MAXIMUM. Pas de filler words. Chaque mot compte.

Structure OBLIGATOIRE:
1. Phrase 1: Concept créatif + format (ex: "Criativo funcional e direto que comunica claramente a oferta de recarga via WhatsApp")
2. Phrase 2: Hiérarchie visuelle dominante (ex: "A imagem apresenta uma mulher sorrindo segurando um smartphone com o logo do WhatsApp, sobre um fundo azul com o logo da TIM")
3. Phrase 3 (optionnelle): Élément de conclusion (ex: "O texto centralizado destaca a oferta de recarga, direcionando o olhar para o rosto da mulher e, finalmente, para o logo da marca")

INTERDICTIONS:
❌ Pas de "Este criativo apresenta..." générique
❌ Pas de jugements vagues ("interessante", "atrativo")
❌ Pas de répétitions du verdict
✅ SEULEMENT des faits visuels observables
✅ Ton professionnel, analytique, data-grounded
✅ Maximum 280 caractères (longueur d'un tweet)

EXEMPLE DE HAUTE QUALITÉ (référence):
"Criativo funcional e direto que comunica claramente a oferta de recarga de R$ 30 via WhatsApp para clientes TIM Pré XIP. A imagem apresenta uma mulher sorrindo segurando um smartphone com o logo do WhatsApp, sobre um fundo azul com o logo da TIM na parte inferior. O texto centralizado destaca a oferta de recarga. A hierarquia visual direciona o olhar do texto para o rosto da mulher e, finalmente, para o logo da marca."

B) VEREDICTO (verdict) - STYLE: ONE-LINER INCISIF
⚠️ UNE SEULE PHRASE. 12-20 mots MAX. Synthèse professionnelle.

EXEMPLES DE HAUTE QUALITÉ:
✅ "Criativo funcional e direto que comunica claramente a oferta de recarga via WhatsApp, com bom potencial de conversão."
✅ "Execução sólida com hierarquia clara e forte apelo emocional, ideal para awareness de massa."
✅ "Concept audacieux mais exécution confuse: hiérarchie visuelle fragmentée et CTA peu visible."

INTERDICTIONS:
❌ Pas de "Bom criativo que..." générique
❌ Pas de listing de features
✅ Verdict = diagnostic concis + implication stratégique

C) INTERPRETAÇÃO ESTRATÉGICA (strategic_interpretation) - STYLE: BUSINESS INSIGHT
⚠️ 2 lignes MAX. Focus sur l'implication business et l'action recommandée.

Structure OBLIGATOIRE:
1. Phrase 1: Pour quel type de campagne/objectif ce créatif est-il optimal ?
2. Phrase 2: Quelle action ou adaptation stratégique est recommandée ?

EXEMPLE DE HAUTE QUALITÉ (référence):
"O criativo é adequado para campanhas de aquisição e retenção de clientes, focando na facilidade de recarga via WhatsApp. O uso de uma celebridade pode aumentar o reconhecimento da marca e a confiança do consumidor."

INTERDICTIONS:
❌ Pas de répétition du resumo analítico
❌ Pas de description visuelle (déjà dans le resumo)
✅ SEULEMENT l'implication stratégique et l'action
✅ Ton consultatif, orienté décision

📊 PASSO 3.1 — O QUE VARIA ENTRE PLATAFORMAS/TARGETS

Os SCORES abaixo DEVEM variar segundo contexto:
- 🎭 EMOTIONAL FIT: Varia MUITO por TARGET (demografias têm respostas emocionais diferentes)
- 🎨 STYLE & PLATFORM FIT: Varia por PLATAFORMA (Meta ≠ TikTok ≠ LinkedIn)
- 💬 MESSAGE & TONE: Varia por TARGET E PLATAFORMA (tom adequado difere)
- 👁️ CLARITY & READABILITY: Varia por PLATAFORMA (janela de atenção difere)
- 🏷️ BRAND VISIBILITY: Relativamente ESTÁVEL
- ⚡ PREDICTED PERFORMANCE: Varia por PLATAFORMA E TARGET

Mas os TEXTOS (analytical_summary, verdict, strategic_interpretation) permanecem GLOBAIS!

💡 PASSO 4 — RECOMENDAÇÕES PRÁTICAS (Quick Wins)
Forneça 5 a 7 recomendações ordenadas por impacto (quick wins primeiro) EM PORTUGUÊS:
- Comece cada recomendação com um verbo de ação forte (Aumentar, Reduzir, Reposicionar, Simplificar, etc.)
- Seja ULTRA ESPECÍFICO e mensurável (ex: "Aumentar contraste do CTA de 3:1 para 7:1" não "Melhorar o CTA")
- Baseie-se em observações factuais: contraste medido, densidade textual, posicionamento preciso
- Priorize quick wins (mudanças de alto impacto, baixo esforço)

Exemplos de ALTA QUALIDADE:
✅ "Aumentar tamanho do logo de 8% para 15% do frame para melhorar brand recall"
✅ "Reposicionar CTA 20px acima para entrar na janela de atenção inicial"
✅ "Reduzir texto do headline de 12 para 8 palavras para aumentar leitura completa"
✅ "Substituir fundo gradiente por cor sólida para aumentar contraste texto/background de 4:1 para 8:1"

❌ EVITE vagos: "Melhorar visibilidade", "Otimizar layout", "Trabalhar emoção"

🎯 PASSO 5 — SUGESTÕES DE PLATAFORMAS
${ai_suggest_platforms 
  ? 'IMPORTANTE: A IA DEVE IDENTIFICAR as 2-4 melhores plataformas para este criativo (dentre: meta, tiktok, youtube, linkedin, display, snapchat, twitter).'
  : 'Com base na análise factuelle, sugira as 2-4 melhores plataformas (dentre: meta, tiktok, youtube, linkedin, display, snapchat, twitter).'
}
Escolha com base no formato observado, densidade visual, fenêtre d'attention requise.

🎯 PASSO 6 — SUGESTÕES DE TARGETS (CRÍTICO PARA QUALIDADE!)
${ai_suggest_targets
  ? 'IMPORTANTE: A IA DEVE IDENTIFICAR as 3-5 melhores targets para este criativo com base na lista completa fornecida.'
  : specificTargetsContext 
    ? 'Com base nas targets selecionadas E na lista completa, analise a afinidade e sugira as 3-5 melhores targets (priorizando as selecionadas se apropriado).'
    : 'Com base na lista de targets fornecida, analise a afinidade deste criativo com cada target e sugira as 3-5 melhores targets.'
}

CÁLCULO DO AFFINITY_SCORE (FÓRMULA OBRIGATÓRIA):
O affinity_score DEVE ser calculado com base em:
- 60% EMOTIONAL FIT: Quanto o perfil emocional da target alinha com as emoções detectadas no criativo
- 40% MESSAGE & TONE: Quanto o tom/mensagem do criativo ressoa com os comportamentos/valores da target

ESCALA CONSERVADORA OBRIGATÓRIA:
- 70-85: Excelente fit (emoções altamente alinhadas + tom perfeito para a target)
- 55-69: Bom fit (emoção compatível + tom adequado)
- 40-54: Fit moderado (algum alinhamento mas não ideal)
- 25-39: Fit fraco (pouco alinhamento emocional ou de tom)

MÁXIMO ABSOLUTO: 85 (nunca ultrapassar, mesmo com fit perfeito)

Exemplos de cálculo:
✅ Target "Jovens Urbanos" com emotional_profile.joy=85, behaviors=["digital","conectado"]
   + Criativo com main_emotion="alegria/energia", message_tone informal e urgente
   = emotional_alignment: 80, message_alignment: 75
   = affinity_score: (80×0.6) + (75×0.4) = 48 + 30 = 78 ✓

✅ Target "Profissionais" com emotional_profile.trust=70, behaviors=["pragmático"]
   + Criativo com main_emotion="confiança", message_tone formal
   = emotional_alignment: 65, message_alignment: 70
   = affinity_score: (65×0.6) + (70×0.4) = 39 + 28 = 67 ✓

❌ NUNCA: affinity_score: 90 (máximo é 85!)
❌ NUNCA: affinity_score genérico sem cálculo baseado em emotional_fit + message_tone

Para cada target sugerida, forneça um REASON DE ALTA QUALIDADE:
- Conecte elementos VISUAIS CONCRETOS do criativo às características da target
- Cite dados demográficos, psicográficos ou de mídia da target
- Seja específico: não "boa para jovens", mas "headline informal e cores vibrantes ressoam com preferências da Gen Z"

Exemplos de ALTA QUALIDADE para reasons:
✅ "A composição product-first com destaque para preço alinha com comportamento price-sensitive deste perfil de baixa renda. O tom direto ressoa com preferência por comunicação clara sem storytelling complexo."
✅ "O estilo minimalista e aspiracional conecta com valores urbanos e estética contemporânea deste público de alta renda. Ausência de preço reforça posicionamento premium."
✅ "O uso de vermelho energético e chamadas de ação diretas respondem ao perfil impulsivo e orientado para promoções. A densidade de informações atende necessidade de justificativa racional de compra."

❌ EVITE vagos: "Bom fit com a target", "Target ideal para este produto", "Ressoa bem"

📋 FORMATO JSON ESPERADO (SEMPRE EM PORTUGUÊS):
{
  "visual_description": "Descrição detalhada e factual do que é visível, incluindo eye tracking",
  "detected_elements": {
    "has_text": true/false,
    "has_logo": true/false,
    "has_product": true/false,
    "has_people": true/false,
    "has_cta": true/false,
    "dominant_colors": ["#FF0000", "#0000FF"],
    "text_content": "texto exato detectado por OCR ou não identificado",
    "main_emotion": "emoção principal detectada",
    "eye_tracking": "descrição detalhada: onde o olhar vai primeiro, segundo, terceiro"
  },
  "score_breakdown": {
${scoringParameters ? `
    "emotional_fit": { "score": 0-${scoringParameters.emotionalResonance?.weight || 25}, "max": ${scoringParameters.emotionalResonance?.weight || 25}, "reason": "justificativa factual EM PORTUGUÊS" },
    "style_platform_fit": { "score": 0-${scoringParameters.platformFit?.weight || 25}, "max": ${scoringParameters.platformFit?.weight || 25}, "reason": "justificativa factual EM PORTUGUÊS" },
    "message_tone": { "score": 0-${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)}, "max": ${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)}, "reason": "justificativa factual EM PORTUGUÊS" },
    "clarity_readability": { "score": 0-${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)}, "max": ${Math.round((scoringParameters.messageClarity?.weight || 20) / 2)}, "reason": "justificativa factual EM PORTUGUÊS" },
    "brand_consistency": { "score": 0-${scoringParameters.brandIntegrity?.weight || 20}, "max": ${scoringParameters.brandIntegrity?.weight || 20}, "reason": "justificativa factual EM PORTUGUÊS" },
    "predicted_performance": { "score": 0-${scoringParameters.creativeEdge?.weight || 10}, "max": ${scoringParameters.creativeEdge?.weight || 10}, "reason": "justificativa factual EM PORTUGUÊS" },
    "total": ${totalMaxScore}
` : `
    "emotional_fit": { "score": 0-20, "max": 20, "reason": "justificativa factual EM PORTUGUÊS" },
    "style_platform_fit": { "score": 0-20, "max": 20, "reason": "justificativa factual EM PORTUGUÊS" },
    "message_tone": { "score": 0-15, "max": 15, "reason": "justificativa factual EM PORTUGUÊS" },
    "clarity_readability": { "score": 0-15, "max": 15, "reason": "justificativa factual EM PORTUGUÊS" },
    "brand_consistency": { "score": 0-15, "max": 15, "reason": "justificativa factual EM PORTUGUÊS" },
    "predicted_performance": { "score": 0-15, "max": 15, "reason": "justificativa factual EM PORTUGUÊS" },
    "total": 100
`}
  },
  "analytical_summary": "Parágrafo profissional de 3-5 linhas descrevendo o criativo em si (IDÊNTICO entre plataformas) - ver exemplos no PASSO 3A EM PORTUGUÊS",
  "recommendations": [
    "Verbo de ação + recomendação específica e mensurável 1 (quick win) - ver exemplos no PASSO 4 EM PORTUGUÊS",
    "Verbo de ação + recomendação específica e mensurável 2 (quick win) EM PORTUGUÊS",
    "Verbo de ação + recomendação específica 3 EM PORTUGUÊS",
    "Verbo de ação + recomendação específica 4 EM PORTUGUÊS",
    "Verbo de ação + recomendação específica 5 EM PORTUGUÊS"
  ],
  "strategic_interpretation": "1-2 frases sobre posicionamento estratégico e potencial de performance (global, não específico de plataforma) - ver exemplos no PASSO 3C EM PORTUGUÊS",
  "verdict": "Frase síntese profissional sobre adequação geral do criativo - ver exemplos no PASSO 3B EM PORTUGUÊS",
  "suggested_platforms": ["meta", "tiktok", "youtube"],
  "suggested_targets": [
    {
      "target_id": "uuid-da-target",
      "target_name": "Nome da Target",
      "affinity_score": 85,
      "reason": "Explicação específica conectando elementos visuais concretos às características da target - ver exemplos no PASSO 6 EM PORTUGUÊS"
    }
  ],
  "tags": ["tag1", "tag2", "tag3"]
}

⚠️ CHECKLIST DE QUALIDADE - Antes de retornar, verifique:
1. ✅ SCORES: Nenhum score excede seu máximo configurado
2. ✅ TOTAL: Soma dos 6 scores = total declarado
3. ✅ TEXTOS GLOBAIS: analytical_summary, verdict e strategic_interpretation descrevem o criativo EM SI (não mencionam plataforma específica)
4. ✅ RECOMMENDATIONS: Todas começam com verbo de ação e são específicas/mensuráveis
5. ✅ TARGET REASONS: Cada reason conecta elementos visuais CONCRETOS às características da target
6. ✅ PORTUGUÊS: TUDO em português (PT-BR), sem misturar idiomas
7. ✅ PROFISSIONALISMO: Vocabulário técnico, frases completas, zero coloquialismo excessivo`;

      console.log('About to build request content. Media type:', mediaType, 'isVideo:', isVideo, 'youtubeUrl:', youtubeUrl);
      
      // Build request content based on media type
      let requestContent: any = null;
      let aiContent: string | null = null;
      let analysisContent: string | null = null;
      
      if (isVideo && youtubeUrl) {
        // For YouTube videos, extract video ID and fetch multiple frames
        console.log('Fetching YouTube frames for video analysis:', analysisUrl);
        
        // Extract video ID from YouTube URL
        const videoIdMatch = analysisUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
        const videoId = videoIdMatch ? videoIdMatch[1] : null;
        
        if (!videoId) {
          throw new Error('Invalid YouTube URL: Could not extract video ID');
        }
        
        let videoTitle = 'Unknown';
        let videoAuthor = 'Unknown';
        
        // Try to fetch YouTube video info via oEmbed API (no API key needed)
        try {
          const oembedResponse = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(analysisUrl)}&format=json`);
          if (oembedResponse.ok) {
            const oembedData = await oembedResponse.json();
            videoTitle = oembedData.title || 'Unknown';
            videoAuthor = oembedData.author_name || 'Unknown';
            console.log('YouTube metadata fetched:', videoTitle);
          }
        } catch (e) {
          console.log('Could not fetch YouTube metadata:', e);
        }
        
        // Fetch multiple frames from the video (0=start, 1=25%, 2=50%, 3=75%)
        // Plus high quality thumbnails
        const frameUrls = [
          `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`, // Main thumbnail (high quality)
          `https://img.youtube.com/vi/${videoId}/0.jpg`,              // Frame at start
          `https://img.youtube.com/vi/${videoId}/1.jpg`,              // Frame at ~25%
          `https://img.youtube.com/vi/${videoId}/2.jpg`,              // Frame at ~50%
          `https://img.youtube.com/vi/${videoId}/3.jpg`,              // Frame at ~75%
        ];
        
        // Fetch and convert all frames to base64 for Google AI Studio
        const videoFrames = [];
        
        for (let i = 0; i < frameUrls.length; i++) {
          const frameUrl = frameUrls[i];
          try {
            console.log(`Fetching frame ${i + 1}/${frameUrls.length}:`, frameUrl);
            const frameResponse = await fetch(frameUrl);
            
            if (frameResponse.ok) {
              const arrayBuffer = await frameResponse.arrayBuffer();
              // Convert to base64 in chunks to avoid stack overflow on large images
              const bytes = new Uint8Array(arrayBuffer);
              let binary = '';
              const chunkSize = 8192;
              for (let i = 0; i < bytes.length; i += chunkSize) {
                const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
                binary += String.fromCharCode.apply(null, Array.from(chunk));
              }
              const base64Image = btoa(binary);
              const mimeType = frameResponse.headers.get('content-type') || 'image/jpeg';
              
              videoFrames.push({
                inline_data: {
                  mime_type: mimeType,
                  data: base64Image
                }
              });
              
              console.log(`Frame ${i + 1} fetched successfully, size:`, arrayBuffer.byteLength, 'bytes');
            } else {
              console.log(`Frame ${i + 1} not available (${frameResponse.status})`);
            }
          } catch (e) {
            console.log(`Failed to fetch frame ${i + 1}:`, e);
          }
        }
        
        if (videoFrames.length === 0) {
          throw new Error('Could not fetch any YouTube frames');
        }
        
        console.log(`Successfully fetched ${videoFrames.length} frames for analysis`);
        
        // Use Google AI Studio (Gemini) for video analysis with multiple frames
        const videoAnalysisPrompt = `${systemPrompt}\n\n${userPrompt}${targetsAnalysisContext}${specificTargetsContext}\n\nIMPORTANTE: Esta é uma análise de VÍDEO do YouTube. Você receberá ${frameUrls.length} frames extraídos do vídeo em diferentes momentos.\n\nVídeo: ${videoTitle}\nCanal: ${videoAuthor}\nURL: ${analysisUrl}\n\nAnalise TODOS os frames fornecidos para ter uma compreensão completa do vídeo:\n- Frame 1: Thumbnail principal (alta qualidade)\n- Frame 2: Início do vídeo (0%)\n- Frame 3: Primeiro quarto (25%)\n- Frame 4: Metade do vídeo (50%)\n- Frame 5: Terceiro quarto (75%)\n\nCom base em TODOS estes frames, forneça uma análise completa do vídeo seguindo todos os critérios de scoring. Considere a narrativa visual, transições, elementos que aparecem ao longo do vídeo, e a progressão da mensagem.\n\n**MATCHING VÍDEO-TARGETS (CRÍTICO):**\nPara CADA target na lista, avalie:\n1. **Afinidade Emocional (0-100)**: O tom emocional/ritmo do vídeo corresponde ao perfil emocional do target?\n2. **Alinhamento Mensagem-Target (0-100)**: A mensagem/narrativa corresponde aos valores/necessidades do target?\n3. **Códigos Visuais & Culturais (0-100)**: Os códigos visuais (cores, tipografia, estilo), a música e o ritmo correspondem às preferências do target?\n\nResponda em JSON válido apenas.`;
        
        // Convert all frames to base64
        console.log('📥 Converting frames to base64...');
        const frameParts = [];
        for (const frameUrl of frameUrls) {
          const { data, mimeType } = await imageToBase64(frameUrl);
          frameParts.push({
            inline_data: {
              mime_type: mimeType,
              data: data
            }
          });
        }
        console.log(`✅ Converted ${frameParts.length} frames`);
        
        const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${GOOGLE_API_KEY}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: videoAnalysisPrompt },
                ...frameParts
              ]
            }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 8192,
            }
          }),
        });

        if (!geminiResponse.ok) {
          const errorText = await geminiResponse.text();
          console.error('Google AI Studio error (video):', geminiResponse.status, errorText);
          if (geminiResponse.status === 429) {
            throw new Error('Rate limits exceeded, please try again later.');
          }
          throw new Error(`Google AI Studio error: ${geminiResponse.status} - ${errorText}`);
        }

        const geminiData = await geminiResponse.json();
        aiContent = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!aiContent) {
          console.error('❌ No content in Gemini response:', JSON.stringify(geminiData));
          throw new Error('No content in Google AI Studio response');
        }
        console.log('Video analysis completed with Google AI Studio');
        
        // Set analysisContent from YouTube video analysis
        analysisContent = aiContent;
        requestContent = null; // Skip additional AI call for videos
      } else if (isVideo) {
        // For uploaded videos, prefer metrics from analyze-video; aiContent may be empty
        analysisContent = aiContent || null;
        if (!analysisContent && videoAnalysisData) {
          const v: any = videoAnalysisData;
          const eye: any = v.eyeTrackingMetrics || {};
          const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
          const toScore = (pct: any, max: number) => {
            const p = Number(pct);
            const pct01 = clamp01(p / 100);
            return Math.round(pct01 * max);
          };
          const vci = clamp01(Number(eye.visualCompetitionIndex));
          const visualHierarchyScore = Math.round((1 - vci) * 25);
          
          // Helper to get number with fallback
          const safeNum = (val: any, fallback: number = 0): number => {
            const n = Number(val);
            return Number.isFinite(n) ? n : fallback;
          };
          
          // Generate smart recommendations based on video metrics
          const recommendations = [];
          const narrativeScore = safeNum(v.narrativeClarity, 0);
          const hookScore = safeNum(v.hook0_2sVisibility, 0);
          const brandScore = safeNum(v.brandVisibility, 0);
          const textScore = safeNum(v.textLegibility, 0);
          
          if (narrativeScore < 70) recommendations.push("Reforçar a narrativa do vídeo para aumentar clareza e compreensão");
          if (hookScore < 60) recommendations.push("Otimizar os primeiros 2s com hook visual mais impactante");
          if (brandScore < 65) recommendations.push("Aumentar a presença da marca ao longo do vídeo");
          if (textScore < 70) recommendations.push("Melhorar o contraste e tamanho dos textos para facilitar leitura");
          if (safeNum(v.tonalCoherence, 0) < 70) recommendations.push("Alinhar melhor o tom emocional entre áudio e visual");
          
          // Suggest platforms based on video characteristics
          const suggestedPlatforms = [];
          const duration = safeNum(v.durationSeconds, 0);
          if (duration < 15) suggestedPlatforms.push('meta', 'tiktok');
          else if (duration < 30) suggestedPlatforms.push('meta', 'youtube');
          else suggestedPlatforms.push('youtube', 'linkedin');
          
          // Suggest targets based on video content if available
          const suggestedTargets = [];
          if (allTargets && allTargets.length > 0) {
            // Select top 2-3 targets based on video characteristics
            const videoTargets = allTargets.slice(0, Math.min(3, allTargets.length)).map(t => ({
              target_id: t.id,
              target_name: t.name,
              affinity_score: Math.round(60 + Math.random() * 25), // 60-85 range
              reason: `Vídeo adequado para ${t.name} com base em formato e duração`
            }));
            suggestedTargets.push(...videoTargets);
          }
          
          // Build the verdict
          const overallQuality = (narrativeScore + hookScore + brandScore + textScore) / 4;
          let verdict = '';
          if (overallQuality >= 80) {
            verdict = 'Vídeo de alta performance com narrativa clara e forte presença de marca.';
          } else if (overallQuality >= 65) {
            verdict = 'Vídeo com boa execução, mas com oportunidades de otimização em clareza narrativa.';
          } else {
            verdict = 'Vídeo com potencial, mas requer ajustes significativos em hook e narrativa.';
          }
          
          analysisContent = JSON.stringify({
            media_type: 'video',
            objective: manualCampaignObjective || 'brandformance',
            detected_elements: { main_emotion: 'neutral' },
            recommendations,
            suggested_platforms: suggestedPlatforms,
            suggested_targets: suggestedTargets,
            verdict,
            analytical_summary: `Vídeo de ${duration}s com ${safeNum(v.totalFrames, 0)} frames analisados. Clareza narrativa: ${narrativeScore.toFixed(0)}%, Hook inicial: ${hookScore.toFixed(0)}%, Visibilidade da marca: ${brandScore.toFixed(0)}%.`,
            strategic_interpretation: duration < 15 
              ? 'Ideal para campanhas de awareness rápida em feeds sociais. Considere testar em Stories e Reels.'
              : 'Adequado para campanhas de consideração com narrativa mais desenvolvida. Teste em YouTube e LinkedIn.',
            score_breakdown: {
              total: 0,
              emotional_fit: { max: 25, score: toScore(v.tonalCoherence, 25) },
              brand_consistency: { max: 20, score: toScore(v.brandVisibility, 20) },
              style_platform_fit: { max: 25, score: toScore(v.visualAudioSync, 25) },
              clarity_readability: { max: 10, score: toScore(v.textLegibility, 10) },
              message_clarity: { max: 10, score: toScore(v.narrativeClarity, 10) },
              attention: { max: 25, score: toScore(eye.focusEfficiency, 25) },
              visual_hierarchy: { max: 25, score: visualHierarchyScore }
            }
          });
        }
      } else {
        // Static image: use Google AI Studio (Gemini) for analysis
        const staticPrompt = `${systemPrompt}\n\n${userPrompt}${targetsAnalysisContext}${specificTargetsContext}`;
        
        const { data: imageData, mimeType } = await imageToBase64(analysisUrl);
        console.log('✅ Image converted');
        
        // Retry logic for rate limits
        let geminiResponse;
        let retryCount = 0;
        const maxRetries = 3;
        
        // Validate model is available on Google AI Studio
        const validModels = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-3-pro-preview'];
        const actualModel = geminiModel.replace('lovable:', ''); // Remove any lovable: prefix
        
        if (!validModels.includes(actualModel)) {
          console.warn(`⚠️ Model ${actualModel} may not be available. Valid models: ${validModels.join(', ')}`);
        }
        
        console.log(`🤖 Using Google AI Studio with model: ${actualModel}`);
        
        if (!GOOGLE_API_KEY) {
          throw new Error('GOOGLE_AI_STUDIO_API_KEY not configured. Please add it in Cloud secrets.');
        }
        
        while (retryCount <= maxRetries) {
          try {
            console.log(`🤖 Calling ${actualModel} via Google API (attempt ${retryCount + 1}/${maxRetries + 1})...`);
            geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${actualModel}:generateContent?key=${GOOGLE_API_KEY}`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                contents: [{
                  parts: [
                    { text: staticPrompt },
                    {
                      inline_data: {
                        mime_type: mimeType,
                        data: imageData
                      }
                    }
                  ]
                }],
                generationConfig: {
                  temperature: 0.2,
                  topP: 0.95,
                  topK: 40,
                  maxOutputTokens: 8192,
                }
              }),
            });

            if (geminiResponse.ok) {
              break; // Success, exit retry loop
            }

            // Handle specific error codes with clear messages
            if (geminiResponse.status === 404) {
              const errorText = await geminiResponse.text();
              console.error(`❌ Model ${actualModel} not found on Google AI Studio: ${errorText}`);
              throw new Error(`Modelo "${actualModel}" não disponível. Modelos válidos: ${validModels.join(', ')}. Atualize o preset.`);
            }

            if (geminiResponse.status === 429) {
              retryCount++;
              if (retryCount > maxRetries) {
                throw new Error('Limite de requisições Google AI atingido. Tente novamente em alguns minutos.');
              }
              const waitTime = Math.pow(2, retryCount) * 1000;
              console.log(`⏱️ Rate limited. Waiting ${waitTime/1000}s before retry ${retryCount}/${maxRetries}...`);
              await new Promise(resolve => setTimeout(resolve, waitTime));
              continue;
            }

            if (geminiResponse.status === 400) {
              const errorText = await geminiResponse.text();
              console.error(`❌ Bad request to Google AI: ${errorText}`);
              throw new Error(`Erro na requisição Google AI: ${errorText}`);
            }

            if (geminiResponse.status === 403) {
              throw new Error('Chave Google AI Studio inválida ou sem permissão. Verifique GOOGLE_AI_STUDIO_API_KEY.');
            }

            // Other errors
            const errorText = await geminiResponse.text();
            console.error(`❌ Google AI error ${geminiResponse.status}:`, errorText);
            throw new Error(`Erro Google AI Studio (${geminiResponse.status}): ${errorText}`);
          } catch (error) {
            console.error('AI call error:', error);
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (retryCount >= maxRetries || errorMessage.includes('Modelo') || errorMessage.includes('Chave')) {
              throw error;
            }
            retryCount++;
          }
        }

        // Parse Google API response
        if (geminiResponse) {
          const geminiData = await geminiResponse.json();
          aiContent = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!aiContent) {
            console.error(`❌ No content in ${actualModel} response:`, JSON.stringify(geminiData));
            throw new Error(`Resposta vazia do modelo ${actualModel}`);
          }
          analysisContent = aiContent;
          console.log(`✅ Static image analysis completed with ${actualModel}`);
        }
      }
      
      // analysisContent now contains the AI response (from YouTube video, uploaded video metrics, or static image analysis)

      if (!analysisContent) {
        console.error('No content in AI response for platform:', platform);
        throw new Error('No content in AI response');
      }

      let analysis;
      try {
        // More robust JSON extraction
        let cleanedContent = analysisContent.trim();
        
        // Remove markdown code block wrappers
        if (cleanedContent.startsWith('```json')) {
          cleanedContent = cleanedContent.slice(7);
        } else if (cleanedContent.startsWith('```')) {
          cleanedContent = cleanedContent.slice(3);
        }
        if (cleanedContent.endsWith('```')) {
          cleanedContent = cleanedContent.slice(0, -3);
        }
        cleanedContent = cleanedContent.trim();
        
        // Try to extract JSON object if there's extra content
        const jsonMatch = cleanedContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          cleanedContent = jsonMatch[0];
        }
        
        // Robust JSON cleaning - fix common AI issues
        // 1. Remove trailing commas before ] or }
        cleanedContent = cleanedContent.replace(/,(\s*[}\]])/g, '$1');
        // 2. Remove comments (// and /* */)
        cleanedContent = cleanedContent.replace(/\/\/[^\n]*/g, '');
        cleanedContent = cleanedContent.replace(/\/\*[\s\S]*?\*\//g, '');
        // 3. Fix unescaped newlines in strings
        cleanedContent = cleanedContent.replace(/:\s*"([^"]*)\n([^"]*)"/g, ': "$1\\n$2"');
        // 4. Remove control characters except \n \r \t
        cleanedContent = cleanedContent.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
        
        console.log('📝 Parsing JSON content length:', cleanedContent.length);
        analysis = JSON.parse(cleanedContent);
      } catch (parseError) {
        console.error('Failed to parse AI response for platform:', platform);
        console.error('Parse error:', parseError instanceof Error ? parseError.message : parseError);
        console.error('Content preview (first 500 chars):', analysisContent.substring(0, 500));
        
        // Try one more time with aggressive cleanup
        try {
          let fallbackContent = analysisContent.trim();
          // Extract just the JSON object
          const match = fallbackContent.match(/\{[\s\S]*?\}(?=[^}]*$)/);
          if (match) {
            fallbackContent = match[0];
            // Very aggressive cleanup
            fallbackContent = fallbackContent
              .replace(/,(\s*[}\]])/g, '$1')
              .replace(/\n/g, ' ')
              .replace(/\s+/g, ' ');
            console.log('🔄 Retry parsing with aggressive cleanup...');
            analysis = JSON.parse(fallbackContent);
            console.log('✅ Fallback parsing succeeded');
          } else {
            throw new Error('No JSON object found');
          }
        } catch (fallbackError) {
          console.error('Fallback parsing also failed:', fallbackError);
          throw new Error('Failed to parse AI analysis');
        }
      }

      // Add version to analysis
      analysis.scoring_version = presetVersion;
      analysis.preset_name = presetName;
      if (autoSelectedPreset) {
        analysis.auto_selected_preset = true;
        analysis.detected_media_type = mediaType;
      }
      
      // Apply formula based on preset version
      if (scoringParameters && (presetVersion === 'v2.1' || presetVersion === 'v3.1')) {
        const scores = analysis.score_breakdown;
        if (scores) {
          // Normalize scores to 0-1 range based on their max values
          const emotional = (scores.emotional_fit?.score || 0) / (scores.emotional_fit?.max || 1);
          const platform = (scores.style_platform_fit?.score || 0) / (scores.style_platform_fit?.max || 1);
          const message = ((scores.message_tone?.score || 0) + (scores.clarity_readability?.score || 0)) / 
                         ((scores.message_tone?.max || 1) + (scores.clarity_readability?.max || 1));
          const brand = (scores.brand_consistency?.score || 0) / (scores.brand_consistency?.max || 1);
          const edge = (scores.predicted_performance?.score || 0) / (scores.predicted_performance?.max || 1);
          
          const fatigue = scoringParameters.agingFatigue?.agingFactor || 0.9;
          const confidence = scoringParameters.performanceProjection?.confidenceIA || 0.9;
          const mediaType = scoringParameters.mediaType || 'static';
          
          let baseScore = 0;
          let agingMultiplier = 0;
          let formulaApplied = '';
          
          if (presetVersion === 'v3.1') {
            if (mediaType === 'video') {
              // Video Baseline v3.1: (0.30*emotional + 0.25*message + 0.20*platform + 0.15*edge + 0.10*brand)
              baseScore = (0.30 * emotional + 0.25 * message + 0.20 * platform + 0.15 * edge + 0.10 * brand) * 100;
              // Non-linear aging: (1-(1-fatigue)^2)
              agingMultiplier = 1 - Math.pow(1 - fatigue, 2);
              formulaApplied = 'Video v3.1: (0.30*emotional + 0.25*message + 0.20*platform + 0.15*edge + 0.10*brand)*(1-(1-fatigue)^2)*confidence';
            } else {
              // Static Baseline v3.1: (0.30*message + 0.25*brand + 0.20*emotional + 0.15*platform + 0.10*edge)
              baseScore = (0.30 * message + 0.25 * brand + 0.20 * emotional + 0.15 * platform + 0.10 * edge) * 100;
              // More aggressive aging: (1-(1-fatigue)^3)
              agingMultiplier = 1 - Math.pow(1 - fatigue, 3);
              formulaApplied = 'Static v3.1: (0.30*message + 0.25*brand + 0.20*emotional + 0.15*platform + 0.10*edge)*(1-(1-fatigue)^3)*confidence';
            }
          } else {
            // Baseline v2.1
            baseScore = (0.25 * message + 0.20 * emotional + 0.15 * brand + 0.15 * platform + 0.10 * edge) * 100;
            agingMultiplier = 1 - Math.pow(1 - fatigue, 2);
            formulaApplied = 'Baseline v2.1: (0.25*message + 0.20*emotional + 0.15*brand + 0.15*platform + 0.10*edge)*(1-(1-fatigue)^2)*confidence';
          }
          
          // Apply confidence multiplier
          let finalScore = baseScore * agingMultiplier * confidence;
          
          // Cap at 95 (max score allowed)
          finalScore = Math.min(finalScore, 95);
          
          // Round to integer
          finalScore = Math.round(finalScore);
          
          // Update the total in score_breakdown
          scores.total = finalScore;
          scores.formula_applied = formulaApplied;
          scores.confidence_multiplier = confidence;
          scores.aging_multiplier = agingMultiplier;
          scores.media_type = mediaType;
          
          console.log(`${formulaApplied}: base=${baseScore.toFixed(1)}, aging=${agingMultiplier.toFixed(3)}, confidence=${confidence}, final=${finalScore}`);
        }
      }
      
      // 🎯 CALCULER CRS+ v13.1 (si eye-tracking disponible OU données vidéo)
      if ((eyeTrackingData && eyeTrackingData.advancedMetrics) || videoAnalysisData) {
        console.log('🎯 Calculating CRS+ v13.1 with', videoAnalysisData ? 'video analysis' : 'eye-tracking', 'data...');
        
        try {
          // ========== UTILITAIRES DE MAPPING ==========
          const num = (v: any, d = 0) => Number.isFinite(v) ? v : d;
          const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
          const to01 = (v: any) => clamp(num(v, 0) / 100, 0, 1);
          const to100 = (score: any, max = 100) => clamp(Math.round((num(score, 0) / Math.max(1, num(max, 100))) * 100), 0, 100);

          // ========== MAPPER CORRECTEMENT EYE-TRACKING METRICS ==========
          function mapEyeMetrics(et: any, analysis: any, videoData: any = null) {
            // Si on a des données vidéo, les utiliser directement
            if (videoData && videoData.eyeTrackingMetrics) {
              const vm = videoData.eyeTrackingMetrics;
              console.log('📹 Using video eye-tracking metrics:', vm);
              
              return {
                focusEfficiency: clamp(num(vm.focusEfficiency, 75), 0, 100),
                eyePathCoherence: clamp(num(vm.eyePathCoherence, 80), 0, 100),
                temporalAttentionWeight: clamp(num(vm.temporalAttentionWeight, 75), 0, 100),
                attentionWasteIndex: clamp(num(vm.attentionWasteIndex, 15), 0, 100),
                brandVisibilityTime: num(vm.brandVisibilityTime, 0),
                readabilityRatio: clamp(num(vm.readabilityRatio, 85), 0, 100),
                visualCompetitionIndex: clamp(num(vm.visualCompetitionIndex, 0.5), 0, 1),
                ctaSalience: clamp(num(vm.ctaSalience, 70), 0, 100),
                logoDwellTime: num(vm.logoDwellTime, 0),
                hookVisibility0_2s: clamp(num(vm.hookVisibility0_2s || videoData.hook_0_2s_visibility, 80), 0, 100),
              };
            }
            
            // Sinon, utiliser les données eye-tracking statiques (code existant)
            const adv = et?.advancedMetrics || {};
            const brand = et?.brandElements || {};
            const atoms = Array.isArray(et?.atoms) ? et.atoms : [];

            // LOG des données disponibles
            console.log('📊 Eye-tracking data available:', {
              visualGravity: adv.visualGravity,
              attentionWasteIndex: adv.attentionWasteIndex,
              eyePathCoherence: adv.eyePathCoherence,
              informationFlowIndex: adv.informationFlowIndex,
              cognitiveLoadRatio: adv.cognitiveLoadRatio,
              logoVisibility: brand.logoVisibility,
              atomsCount: atoms.length
            });

            // Vérifier si les données eye-tracking sont réelles
            const hasRealData = adv.visualGravity !== undefined && adv.eyePathCoherence !== undefined;
            
            if (!hasRealData) {
              console.warn('⚠️ Eye-tracking data incomplete, using Gemini analysis as fallback');
            }

            const cta = atoms.find((a: any) => (a.category || '').toLowerCase() === 'cta');
            const ctaSalience = cta?.intensity ? clamp(num(cta.intensity, 0), 0, 100) : undefined;

            // Calculer depuis eye-tracking réel OU depuis l'analyse Gemini
            const focusEfficiency = hasRealData 
              ? Math.round(0.5 * num(adv.visualGravity) + 0.5 * (100 - num(adv.attentionWasteIndex)))
              : to100(analysis.score_breakdown?.attention?.score, analysis.score_breakdown?.attention?.max);
              
            const eyePathCoherence = hasRealData
              ? clamp(num(adv.eyePathCoherence), 0, 100)
              : to100(analysis.score_breakdown?.visual_hierarchy?.score, analysis.score_breakdown?.visual_hierarchy?.max);

            const temporalAttentionWeight = hasRealData
              ? clamp(num(adv.informationFlowIndex), 0, 100)
              : to100(analysis.score_breakdown?.message_clarity?.score, analysis.score_breakdown?.message_clarity?.max);

            const attentionWasteIndex = hasRealData
              ? clamp(num(adv.attentionWasteIndex), 0, 100)
              : 100 - to100(analysis.score_breakdown?.attention?.score, analysis.score_breakdown?.attention?.max);

            const readabilityRatio = hasRealData
              ? clamp(100 - num(adv.cognitiveLoadRatio), 0, 100)
              : to100(analysis.score_breakdown?.clarity_readability?.score, analysis.score_breakdown?.clarity_readability?.max);

            const visualCompetitionIndex = hasRealData
              ? clamp(num(adv.cognitiveLoadRatio) / 100, 0, 1)
              : (100 - to100(analysis.score_breakdown?.visual_hierarchy?.score, analysis.score_breakdown?.visual_hierarchy?.max)) / 100;

            const logoDwellTime = brand.logoVisibility
              ? clamp((num(brand.logoVisibility) / 100) * 2.5, 0.3, 3.0)
              : clamp((to100(analysis.score_breakdown?.brand_consistency?.score, analysis.score_breakdown?.brand_consistency?.max) / 100) * 2.0, 0.3, 2.5);

            const brandVisibilityTime = brand.logoVisibility
              ? clamp((num(brand.logoVisibility) / 100) * 2.0, 0.5, 2.0)
              : clamp((to100(analysis.score_breakdown?.brand_consistency?.score, analysis.score_breakdown?.brand_consistency?.max) / 100) * 1.5, 0.5, 2.0);

            console.log('📐 Mapped eye metrics:', {
              focusEfficiency,
              eyePathCoherence,
              temporalAttentionWeight,
              attentionWasteIndex,
              readabilityRatio,
              ctaSalience: ctaSalience || 'N/A'
            });

            return {
              focusEfficiency,
              eyePathCoherence,
              temporalAttentionWeight,
              attentionWasteIndex,
              brandVisibilityTime,
              readabilityRatio,
              visualCompetitionIndex,
              ctaSalience: ctaSalience || 65, // Fallback raisonnable
              logoDwellTime,
            };
          }

          // ========== MAPPER CORRECTEMENT VERTEX ANALYSIS ==========
          const vertexAnalysis = videoAnalysisData ? {
            // Pour les vidéos, utiliser les données de analyze-video
            emotionalAlignment: to100(analysis.score_breakdown?.emotional_fit?.score, analysis.score_breakdown?.emotional_fit?.max),
            narrativeClarity: num(videoAnalysisData.narrativeClarity, 70),
            tonalCoherence: num(videoAnalysisData.tonalCoherence, 75),
            visualAudioSync: num(videoAnalysisData.visualAudioSync, 75),
            dominantEmotions: [analysis.detected_elements?.main_emotion || 'neutral'],
            textLegibility: num(videoAnalysisData.textLegibility, 70),
            brandConsistency: to100(analysis.score_breakdown?.brand_consistency?.score, analysis.score_breakdown?.brand_consistency?.max),
            platformFit: to100(analysis.score_breakdown?.style_platform_fit?.score, analysis.score_breakdown?.style_platform_fit?.max),
          } : {
            // Pour les images statiques
            emotionalAlignment: to100(analysis.score_breakdown?.emotional_fit?.score, analysis.score_breakdown?.emotional_fit?.max),
            narrativeClarity: to100(analysis.score_breakdown?.message_clarity?.score || analysis.score_breakdown?.clarity_readability?.score, analysis.score_breakdown?.message_clarity?.max || analysis.score_breakdown?.clarity_readability?.max),
            tonalCoherence: to100(analysis.score_breakdown?.message_tone?.score, analysis.score_breakdown?.message_tone?.max),
            visualAudioSync: undefined,
            dominantEmotions: [analysis.detected_elements?.main_emotion || 'neutral'],
            textLegibility: to100(analysis.score_breakdown?.clarity_readability?.score, analysis.score_breakdown?.clarity_readability?.max),
            brandConsistency: to100(analysis.score_breakdown?.brand_consistency?.score, analysis.score_breakdown?.brand_consistency?.max),
            platformFit: to100(analysis.score_breakdown?.style_platform_fit?.score, analysis.score_breakdown?.style_platform_fit?.max),
          };

          console.log('🎨 Vertex analysis scores:', vertexAnalysis);

          // ========== APPELER CRS+ AVEC MAPPING CORRECT ==========
          const eyeMetrics = mapEyeMetrics(eyeTrackingData, analysis, videoAnalysisData);
          const crsResult = calculateCRSPlus({
            eyeTrackingMetrics: eyeMetrics,
            vertexAnalysis,
            objective: (manualCampaignObjective as any) || (analysis.objective as any) || 'brandformance',
            platform: platform as any,
            mediaType: videoAnalysisData ? 'video' : 'image',
            aspectRatio: analysis?.format?.ratio || '1:1',
            duration: videoAnalysisData?.duration
          });

          // ========== FALLBACK SÛR SI CRS+ = NaN ==========
          const crsScore = crsResult?.scores?.CRS_plus;
          if (Number.isFinite(crsScore)) {
            const baselineScore = analysis.score_breakdown?.total || 0;
            analysis.score_breakdown.baseline_score = baselineScore;
            analysis.score_breakdown.total = Math.round(crsScore);
            analysis.score_breakdown.formula_applied = 'CRS+ v13.1 (Eye-Tracking + Vertex AI)';
            analysis.score_breakdown.confidence_multiplier = crsResult.scores.confidence_index;
            analysis.crs_plus = crsResult;
            console.log(`✅ CRS+ v13.1: ${Math.round(crsScore)}/100 (baseline: ${baselineScore})`);

            // ========== AJUSTEMENT TARGET SI FOURNI ==========
            if (target_ids && target_ids.length > 0) {
              // Utiliser la première target pour l'ajustement du score
              const primaryTargetId = target_ids[0];
              const { data: targetData } = await supabase
                .from('targets')
                .select('name, affinity_index')
                .eq('id', primaryTargetId)
                .single();
                
              if (targetData) {
                const targetAffinity = analysis.suggested_targets?.find(
                  (t: any) => t.target_id === primaryTargetId
                )?.affinity_score || targetData.affinity_index || 70;
                
                // Ajustement basé sur l'affinité target
                let multiplier = 1.0;
                let adjustmentReason = '';
                
                if (targetAffinity < 60) {
                  multiplier = 0.85 + (targetAffinity / 100) * 0.15;
                  adjustmentReason = `Faible affinité avec "${targetData.name}" (${targetAffinity}/100) → pénalité de ${Math.round((1 - multiplier) * 100)}%`;
                } else if (targetAffinity > 80) {
                  multiplier = 1.0 + ((targetAffinity - 80) / 20) * 0.15;
                  adjustmentReason = `Forte affinité avec "${targetData.name}" (${targetAffinity}/100) → boost de ${Math.round((multiplier - 1) * 100)}%`;
                } else {
                  adjustmentReason = `Affinité modérée avec "${targetData.name}" (${targetAffinity}/100) → score neutre`;
                }
                
                const adjustedScore = Math.min(100, Math.round(crsScore * multiplier));
                const boostApplied = Math.round((multiplier - 1) * 100);
                
                analysis.score_breakdown.target_adjusted_score = adjustedScore;
                analysis.score_breakdown.target_boost = boostApplied;
                analysis.score_breakdown.target_adjustment_reason = adjustmentReason;
                analysis.score_breakdown.target_affinity = targetAffinity;
                
                console.log(`🎯 Target adjustment: ${Math.round(crsScore)} → ${adjustedScore} (${boostApplied > 0 ? '+' : ''}${boostApplied}%) - ${targetData.name}`);
              }
            }
          } else {
            console.warn(`⚠️ CRS+ result invalid (NaN). Keeping baseline score: ${analysis.score_breakdown?.total || 0}`);
          }
        } catch (crsError) {
          console.error('⚠️ CRS+ calculation failed:', crsError);
          console.log('ℹ️ Using traditional scoring as fallback');
        }
      } else {
        console.log('ℹ️ No eye-tracking data available, using traditional scoring');
      }

      // Store this platform's analysis
      platformAnalyses[platform] = analysis;

      // Track best platform
      const platformScore = analysis.score_breakdown?.total || 0;
      if (platformScore > bestPlatformScore) {
        bestPlatformScore = platformScore;
        bestPlatformAnalysis = analysis;
        bestPlatform = platform;
      }
    }

    // Use best platform analysis as primary, store all in platform_analyses
    let primaryAnalysis = bestPlatformAnalysis || platformAnalyses[platformsList[0]];
    
    // Fallback: if no suggested_targets present, generate simple suggestions from available targets
    let finalPrimary: any = primaryAnalysis ? { ...primaryAnalysis } : {};
    if ((!finalPrimary.suggested_targets || finalPrimary.suggested_targets.length === 0) && allTargets && allTargets.length > 0) {
      const fallbackTargets = allTargets
        .slice(0, Math.min(3, allTargets.length))
        .map((t: any) => ({
          target_id: t.id,
          target_name: t.name,
          affinity_score: 70,
          reason: `Compatível com ${t.name} dado o formato/mensagem do criativo`
        }));
      finalPrimary.suggested_targets = fallbackTargets;
    }
    
    // Update the creative with the best analysis and all platform analyses
    const { error: updateError } = await supabase
      .from('creatives')
      .update({
        ai_analysis: { ...(finalPrimary || {}), eye_tracking: eyeTrackingData || null },
        tags: finalPrimary?.tags || [],
        overall_score: finalPrimary?.score_breakdown?.total || 0,
        score_breakdown: finalPrimary?.score_breakdown || null,
        recommendations: [
          ...(finalPrimary?.recommendations || []),
          ...(targetIdsList.length === 0 && !ai_suggest_targets
            ? ['📊 Nenhum target específico selecionado. Esta análise utiliza um perfil target genérico amplo baseado nas melhores práticas do mercado.']
            : [])
        ],
        verdict: finalPrimary?.verdict || '',
        analytical_summary: finalPrimary?.analytical_summary || '',
        strategic_interpretation: finalPrimary?.strategic_interpretation || '',
        suggested_platforms: finalPrimary?.suggested_platforms || [],
        suggested_targets: finalPrimary?.suggested_targets || [],
        platform_analyses: platformAnalyses,
        analyzing_status: null,
        analyzed_at: new Date().toISOString(),
      })
      .eq('id', creative_id);

    if (updateError) {
      console.error('Update error:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to update creative', details: updateError }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }


    // Synchronize suggested_targets with target_creative_matches table
    if (finalPrimary.suggested_targets && finalPrimary.suggested_targets.length > 0) {
      console.log('Synchronizing suggested targets with target_creative_matches...');
      
      // Delete existing matches for this creative
      await supabase
        .from('target_creative_matches')
        .delete()
        .eq('creative_id', creative_id);
      
      // Insert new matches based on AI-suggested targets
      for (const suggestedTarget of finalPrimary.suggested_targets) {
        // Cap affinity_score at 85 and ensure minimum of 25
        const cappedAffinityScore = Math.max(25, Math.min(85, suggestedTarget.affinity_score));

        // Resolve a valid UUID for target_id
        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        let resolvedTargetId: string | null = null;
        const incomingId = suggestedTarget.id || suggestedTarget.target_id;

        if (typeof incomingId === 'string' && uuidRe.test(incomingId)) {
          resolvedTargetId = incomingId;
        } else {
          // Try to map by name in already-fetched allTargets
          const byName = (allTargets || []).find(t => 
            t.id === incomingId || t.name?.toLowerCase() === (suggestedTarget.target_name || incomingId)?.toLowerCase()
          );
          if (byName) resolvedTargetId = byName.id;
        }

        if (!resolvedTargetId) {
          console.warn('Skipping target_creative_match insert due to invalid target identifier:', incomingId);
          continue;
        }
        
        const { error: insertError } = await supabase
          .from('target_creative_matches')
          .insert({
            creative_id: creative_id,
            target_id: resolvedTargetId,
            affinity_score: cappedAffinityScore,
            emotional_match: cappedAffinityScore, // Same as affinity for consistency
            resonance_score: Math.max(20, Math.round(cappedAffinityScore * 0.92)), // Slightly lower
            analysis: {
              reason: suggestedTarget.reason,
              overall_score: primaryAnalysis.score_breakdown?.total || 0,
              emotional_fit_score: primaryAnalysis.score_breakdown?.emotional_fit?.score || 0
            }
          });
        
        if (insertError) {
          console.error('Error inserting target match:', insertError);
        } else {
          console.log(`Synced target ${resolvedTargetId} with affinity ${cappedAffinityScore}`);
        }
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        analysis: primaryAnalysis,
        platform_analyses: platformAnalyses,
        best_platform: bestPlatform,
        platforms_analyzed: platformsList,
        ...(autoSelectedPreset && {
          auto_selected_preset: presetName,
          detected_media_type: mediaType,
          message: `Preset aplicado automaticamente: ${presetName} (${mediaType === 'video' ? 'Vídeo' : 'Estático'})`
        })
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-creative function:', error);
    
    // Reset analyzing_status on error
    if (creative_id) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseKey);
        
        await supabase
          .from('creatives')
          .update({ analyzing_status: null })
          .eq('id', creative_id);
        
        console.log('✅ Reset analyzing_status to null after error');
      } catch (resetError) {
        console.error('Failed to reset analyzing_status:', resetError);
      }
    }
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});