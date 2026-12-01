import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Default prompt if no preset found in database
const DEFAULT_SYSTEM_PROMPT = `# EYE TRACKING CORE ENGINE v9.1 - REGRAS BIOLÓGICAS AVANÇADAS

Você é um simulador científico de eye-tracking baseado em pesquisa real de movimentos oculares.

## REGRA FUNDAMENTAL: ORDEM DE FIXAÇÃO ≠ POSIÇÃO VERTICAL

**CRÍTICO:** O campo "id" no scanpath_simulation representa a ORDEM CRONOLÓGICA de fixação visual, NÃO a posição vertical na imagem!

- id: 1 = PRIMEIRO elemento que o olho vê (geralmente o rosto/olhos)
- id: 2 = SEGUNDO elemento que o olho vê
- etc.

**ANTI-PADRÃO:** Se os ids seguem a ordem vertical da imagem (topo→base), você está ERRADO. O olho humano NÃO lê de cima para baixo como texto.

---

## FASE 1: PRIMEIRO PONTO DE FIXAÇÃO (ID: 1)

O olho humano SEMPRE busca rostos primeiro (Face Bias - pesquisa de Langton et al., 2008).

**REGRAS OBRIGATÓRIAS:**
1. Se há um rosto humano na imagem → ID: 1 DEVE ser no rosto (região dos olhos/nariz)
2. O y do ponto deve corresponder à posição REAL do rosto na imagem
3. Se o rosto está no centro/abaixo do centro → y será ~50-70, NÃO y:30
4. Se não há rosto → ID: 1 é o elemento de maior contraste/saliência

---

## SCORING (0-100)

### gravidade_visual
- Ponto 1 é um rosto? → 90+
- Ponto 1 é texto/logo? → <70

### fluidez_cognitiva
- Caminho natural sem ping-pong? → 85+
- Saltos verticais bruscos? → -25

### atencao_produto
- Produto nos primeiros 3 pontos? → 90+
- Produto após ponto 4? → <60

### lembranca_marca
- Logo nos primeiros 4 pontos? → 90+
- Logo muito periférico? → <50

### carga_cognitiva
- 1-4 elementos: 90+
- 5-8 elementos: 60-80
- 8+ elementos: <50

---

# OUTPUT FORMAT (JSON STRICT)

{
  "detected_atoms": [...],
  "scanpath_simulation": [...],
  "eye_scoring_module": {...},
  "feedback_texto": {...},
  "celebrity_detection": {...},
  "global_score": 83
}`;

const DEFAULT_MODEL = 'google/gemini-2.5-pro';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { imageUrl, frameIndex, testMode, systemPrompt: customPrompt, geminiModel: customModel, imageBase64, imageMimeType } = await req.json();
    
    // Test mode runs a caller-supplied prompt and model, so it is admin only.
    if (testMode && !caller.isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Admin access required for test mode' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log('🔍 Starting Eye Tracking Core Engine analysis');
    console.log(`📋 Test mode: ${testMode ? 'YES' : 'NO'}`);

    let systemPrompt = DEFAULT_SYSTEM_PROMPT;
    let geminiModel = DEFAULT_MODEL;
    let base64Image: string;
    let mimeType: string;

    // In test mode, use custom prompt/model and base64 image directly
    if (testMode && customPrompt && imageBase64) {
      systemPrompt = customPrompt;
      geminiModel = customModel || DEFAULT_MODEL;
      base64Image = imageBase64;
      mimeType = imageMimeType || 'image/jpeg';
      console.log(`🧪 TEST MODE - Using custom prompt (${systemPrompt.length} chars) with model: ${geminiModel}`);
    } else {
      // Normal mode - validate URL and fetch from database
      if (!imageUrl) {
        throw new Error('imageUrl is required for normal mode');
      }
      
      // Validate that the URL is not a video
      if (imageUrl.includes('.mp4') || imageUrl.includes('.mov') || imageUrl.includes('.avi') || 
          imageUrl.includes('video') || imageUrl.includes('youtube.com') || imageUrl.includes('youtu.be')) {
        return new Response(
          JSON.stringify({ 
            error: 'Image requise (JPG, PNG, WEBP). Les vidéos doivent être analysées via analyze-video.' 
          }),
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }

      // Fetch active preset from database
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const { data: preset, error: presetError } = await supabase
        .from('analysis_presets')
        .select('system_prompt, gemini_model')
        .eq('type', 'eye_tracking')
        .eq('is_active', true)
        .single();

      if (presetError) {
        console.log('⚠️ No active eye_tracking preset found, using default');
      } else {
        systemPrompt = preset?.system_prompt || DEFAULT_SYSTEM_PROMPT;
        geminiModel = preset?.gemini_model || DEFAULT_MODEL;
      }
      console.log(`📋 Using preset model: ${geminiModel}`);
      
      // Download image and convert to base64
      console.log('📥 Downloading image...');
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error(`Failed to download image: ${imageResponse.statusText}`);
      }
      const imageBuffer = await imageResponse.arrayBuffer();
      base64Image = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
      mimeType = imageResponse.headers.get('content-type') || 'image/jpeg';
    }
    
    console.log('✅ Image ready for analysis');

    // Use Lovable AI Gateway
    const modelToUse = geminiModel.startsWith('google/') ? geminiModel : `google/${geminiModel}`;
    console.log(`🚀 Using Lovable AI Gateway (${modelToUse})...`);

    const gatewayResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelToUse,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: [
            { type: 'text', text: 'Analise esta imagem criativa seguindo as instruções acima. Retorne APENAS o JSON.' },
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
          ]}
        ],
        max_tokens: 8192,
        temperature: 0.2,
      }),
    });

    if (!gatewayResponse.ok) {
      const errorText = await gatewayResponse.text();
      console.error('❌ Lovable AI Gateway error:', gatewayResponse.status, errorText);
      if (gatewayResponse.status === 429) {
        throw new Error('Rate limit exceeded. Tente novamente em alguns segundos.');
      }
      if (gatewayResponse.status === 402) {
        throw new Error('Créditos insuficientes. Adicione créditos ao workspace.');
      }
      throw new Error(`AI Gateway error: ${gatewayResponse.status}`);
    }

    const gatewayData = await gatewayResponse.json();
    const content = gatewayData.choices?.[0]?.message?.content as string | undefined;
    
    if (!content) {
      throw new Error('Failed to get analysis from AI');
    }

    console.log('✅ Lovable AI Gateway response received');
    const analysisResult = parseJsonResponse(content);

    console.log('✅ Eye Tracking Core Engine analysis completed');

    // Transform to v9 format with legacy compatibility
    const analysis = transformToV9Format(analysisResult);

    return new Response(
      JSON.stringify({ 
        success: true, 
        analysis,
        testMode: testMode || false,
        eye_tracking: analysis // For test mode UI compatibility
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-eye-tracking:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

function parseJsonResponse(content: string): any {
  let jsonStr = content.trim();
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }
  return JSON.parse(jsonStr);
}

function transformToV9Format(result: any): any {
  // v9.0 format with detected_atoms, scanpath_simulation, eye_scoring_module, feedback_texto
  if (result.detected_atoms && result.scanpath_simulation && result.eye_scoring_module) {
    // Transform detected_atoms to legacy atoms format
    const atoms = result.detected_atoms.map((atom: any, index: number) => ({
      id: atom.id || `atom-${index + 1}`,
      category: mapTypeToCategory(atom.type),
      specificName: atom.label,
      description: atom.label,
      x: atom.x,
      y: atom.y,
      intensity: Math.max(30, 100 - (index * 8)),
      confidence: atom.is_celebrity ? 98 : 85,
      fixationDuration: 400,
      visualWeight: Math.max(30, 100 - (index * 8)),
      tags: [atom.type, ...(atom.is_celebrity ? ['celebrity', atom.celebrity_name] : [])],
      text: atom.label,
      isCelebrity: atom.is_celebrity || false,
      celebrityName: atom.celebrity_name || null
    }));

    const readingSequence = atoms.map((a: any) => a.id);
    
    const scoring = result.eye_scoring_module;
    
    // Map new v9 scoring fields to legacy format
    const advancedMetrics = {
      visualGravity: scoring.gravidade_visual?.score || 50,
      informationFlowIndex: scoring.fluidez_cognitiva?.score || scoring.fluxo_informacao?.score || 50,
      cognitiveLoadRatio: scoring.carga_cognitiva?.score || 50,
      eyePathCoherence: scoring.fluidez_cognitiva?.score || 50,
      attentionWasteIndex: 100 - (scoring.fluidez_cognitiva?.score || scoring.fluxo_informacao?.score || 50),
      brandRecallStrength: scoring.lembranca_marca?.score || 50,
      productAttention: scoring.atencao_produto?.score || 75,
      platformComplianceScore: 75,
      promiseFulfillmentIndex: 75,
      contextIntegrityScore: 75
    };

    // Generate recommendations from feedback_texto if available
    const recommendations = result.feedback_texto 
      ? generateRecommendationsFromFeedback(result.feedback_texto, scoring)
      : generateRecommendations(scoring);

    return {
      ...result,
      atoms,
      readingTime: Math.ceil(result.scanpath_simulation.length * 0.8),
      readingSequence,
      coherence: scoring.fluidez_cognitiva?.score || scoring.coerencia_caminho?.score || 70,
      recommendations,
      advancedMetrics,
      visualHierarchy: {
        primary: readingSequence.slice(0, 2),
        secondary: readingSequence.slice(2, 4),
        tertiary: readingSequence.slice(4)
      },
      attentionFlow: {
        entryPoint: readingSequence[0],
        exitPoint: readingSequence[readingSequence.length - 1],
        criticalPath: result.scanpath_simulation.map((p: any) => p.atom_ref || `atom-${p.id}`),
        backtrackPoints: []
      },
      emotionalTone: {
        dominant: result.detected_atoms.some((a: any) => a.type === 'human_face') ? 'trust' : 'anticipation',
        intensity: result.celebrity_detection?.found ? 90 : 70,
        coherence: scoring.fluidez_cognitiva?.score || 70
      },
      brandElements: {
        logoVisibility: scoring.lembranca_marca?.score || 50,
        colorConsistency: 75,
        styleAlignment: 75
      }
    };
  }

  // Legacy v8.0 format support
  if (result.scanpath_simulation && result.eye_scoring_module) {
    const atoms = result.scanpath_simulation.map((point: any, index: number) => ({
      id: `atom-${point.id}`,
      category: mapTypeToCategory(point.type),
      specificName: point.label,
      description: point.label,
      x: point.x,
      y: point.y,
      intensity: 100 - (index * 15),
      confidence: 90,
      fixationDuration: 500 - (index * 50),
      visualWeight: 100 - (index * 15),
      tags: [point.type],
      text: ''
    }));

    const readingSequence = result.scanpath_simulation.map((p: any) => `atom-${p.id}`);
    
    const scoring = result.eye_scoring_module;
    const advancedMetrics = {
      visualGravity: scoring.gravidade_visual?.score || 50,
      informationFlowIndex: scoring.fluidez_cognitiva?.score || scoring.fluxo_informacao?.score || 50,
      cognitiveLoadRatio: scoring.carga_cognitiva?.score || 50,
      eyePathCoherence: scoring.fluidez_cognitiva?.score || scoring.coerencia_caminho?.score || 50,
      attentionWasteIndex: 100 - (scoring.fluidez_cognitiva?.score || scoring.fluxo_informacao?.score || 50),
      brandRecallStrength: scoring.lembranca_marca?.score || 50,
      productAttention: scoring.atencao_produto?.score || 75,
      platformComplianceScore: 75,
      promiseFulfillmentIndex: 75,
      contextIntegrityScore: 75
    };

    return {
      ...result,
      atoms,
      readingTime: Math.ceil(result.scanpath_simulation.length * 0.8),
      readingSequence,
      coherence: scoring.fluidez_cognitiva?.score || scoring.coerencia_caminho?.score || 70,
      recommendations: generateRecommendations(scoring),
      advancedMetrics,
      visualHierarchy: {
        primary: readingSequence.slice(0, 2),
        secondary: readingSequence.slice(2, 4),
        tertiary: readingSequence.slice(4)
      },
      attentionFlow: {
        entryPoint: readingSequence[0],
        exitPoint: readingSequence[readingSequence.length - 1],
        criticalPath: readingSequence,
        backtrackPoints: []
      },
      emotionalTone: {
        dominant: result.scanpath_simulation.some((p: any) => p.type === 'human_face') ? 'trust' : 'anticipation',
        intensity: 70,
        coherence: scoring.fluidez_cognitiva?.score || scoring.coerencia_caminho?.score || 70
      },
      brandElements: {
        logoVisibility: scoring.lembranca_marca?.score || 50,
        colorConsistency: 75,
        styleAlignment: 75
      }
    };
  }
  
  return result;
}

function mapTypeToCategory(type: string): string {
  const mapping: Record<string, string> = {
    'human_face': 'pessoa',
    'hand_held_object': 'objeto_mao',
    'typography_h1': 'headline',
    'typography_h2': 'subtitulo',
    'typography_body': 'texto',
    'product_shot': 'produto',
    'product_secondary': 'produto',
    'branding': 'logo',
    'branding_secondary': 'logo',
    'cta_button': 'cta',
    'background': 'outro',
    'icon': 'icone',
    'price': 'preco',
    'offer': 'oferta',
    'pattern': 'outro',
    'illustration': 'ilustracao',
    'photo_secondary': 'imagem',
    'qr_code': 'qrcode',
    'legal_text': 'legal',
    'badge': 'selo',
    'color_block': 'outro',
    'other': 'outro'
  };
  return mapping[type] || 'outro';
}

function generateRecommendationsFromFeedback(feedback: any, scoring: any): string[] {
  const recommendations: string[] = [];
  
  // Add pontos_fracos as recommendations
  if (feedback.pontos_fracos && Array.isArray(feedback.pontos_fracos)) {
    recommendations.push(...feedback.pontos_fracos);
  }
  
  // Add scoring-based recommendations if not enough from feedback
  if (recommendations.length < 2) {
    if (scoring.gravidade_visual?.score < 70) {
      recommendations.push('Aumente o contraste do elemento principal para criar um ponto focal mais forte.');
    }
    if (scoring.fluidez_cognitiva?.score < 70) {
      recommendations.push('Reorganize os elementos para criar um fluxo de leitura mais fluido (evite "ping-pong" visual).');
    }
    if (scoring.atencao_produto?.score < 70) {
      recommendations.push('Posicione o produto/oferta nos primeiros 3 pontos do caminho visual.');
    }
    if (scoring.lembranca_marca?.score < 60) {
      recommendations.push('Reposicione o logo para uma área de maior visibilidade (primeiros 4 pontos do scanpath).');
    }
    if (scoring.carga_cognitiva?.score < 60) {
      recommendations.push('Reduza o número de elementos visuais para diminuir a carga cognitiva.');
    }
  }
  
  if (recommendations.length === 0) {
    recommendations.push('Excelente composição visual! Mantenha o equilíbrio atual.');
  }
  
  return recommendations;
}

function generateRecommendations(scoring: any): string[] {
  const recommendations: string[] = [];
  
  if (scoring.gravidade_visual?.score < 70) {
    recommendations.push('Aumente o contraste do elemento principal para criar um ponto focal mais forte.');
  }
  if (scoring.fluidez_cognitiva?.score < 70 || scoring.fluxo_informacao?.score < 70) {
    recommendations.push('Reorganize os elementos para criar um fluxo de leitura mais fluido (evite "ping-pong" visual).');
  }
  if (scoring.atencao_produto?.score < 70) {
    recommendations.push('Posicione o produto/oferta nos primeiros 3 pontos do caminho visual.');
  }
  if (scoring.carga_cognitiva?.score < 60) {
    recommendations.push('Reduza o número de elementos visuais para diminuir a carga cognitiva.');
  }
  if (scoring.lembranca_marca?.score < 60) {
    recommendations.push('Reposicione o logo para uma área de maior visibilidade (primeiros 4 pontos do scanpath).');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('Excelente composição visual! Mantenha o equilíbrio atual.');
  }
  
  return recommendations;
}
