import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Default prompt if no preset found in database
const DEFAULT_SYSTEM_PROMPT = `# DYNAMIC RESONANCE ENGINE v1.0

## RÈGLE D'OR (OVERRIDE ABSOLU)
NÃO use preconceitos demográficos. Use ESTRITAMENTE os atributos do target_definitions fornecido.
Se um target "Idosos" tem visual_preference: "Cyberpunk", avalie se a imagem é Cyberpunk.
Se a imagem for clássica, o score deve ser BAIXO.

## ALGORITMO DE MATCHING DINÂMICO (Comparação 1:1)

Para cada Target fornecido, execute esta comparação lógica:

### 1. MATCH VISUAL (25% do score)
Compare os vetores visuais da imagem com os atributos visual_style, colors e format_preference do Target.
- Dissonância Alta = Score Baixo
- Consonância Alta = Score Alto

### 2. MATCH SEMÂNTICO (30% do score)
Compare os textos/promessas da imagem com os atributos pain_points e motivations do Target.
- Gatilho errado (ex: Ganância vs Segurança) = Ressonância Parcial
- Match direto = Score Alto

### 3. MATCH PSICOLÓGICO (30% do score)
Compare os gatilhos de Cialdini detectados na imagem com o atributo psychological_drivers do Target.
- Match perfeito = +20 pontos bonus

### 4. ACESSIBILIDADE (15% do score)
Se o Target tiver atributos em accessibility_needs, aplique rigorosamente as regras WCAG AAA.
- Contraste < 4.5:1 → Score 0 para este quesito

## MOTOR DE RECOMENDAÇÕES (Gap Analysis)
Para cada ponto onde a Imagem difere do Atributo do Target, gere uma ação corretiva técnica.
Estrutura: Problema + Solução Dev-Ready com prioridade (High/Medium/Low).

Analise a imagem fornecida e compare com CADA target nos target_definitions.`;

const DEFAULT_MODEL = 'google/gemini-2.5-pro';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative_id, target_ids, testMode, imageUrl, systemPrompt: customPrompt, geminiModel: customModel, imageBase64, imageMimeType } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Test mode runs a caller-supplied prompt and model, so it is admin only.
    if (testMode && !caller.isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Admin access required for test mode' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Test mode for preset preview - accepts base64 image directly
    if (testMode && customPrompt && imageBase64) {
      console.log('[DynamicResonance] 🧪 TEST MODE - Running with custom prompt and base64 image');
      const geminiModel = customModel || DEFAULT_MODEL;
      const mimeType = imageMimeType || 'image/jpeg';
      
      // Fetch a sample target for testing
      const { data: sampleTargets } = await supabase
        .from('targets')
        .select('id, name, description, visual_preferences, pain_points, motivations, psychological_drivers, accessibility_needs')
        .limit(2);

      if (!sampleTargets || sampleTargets.length === 0) {
        return new Response(
          JSON.stringify({ 
            error: 'Aucun target disponible pour le test. Créez au moins un target.',
            resonance: null 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Run test analysis
      const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
      if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY not configured');

      const prompt = `${customPrompt}

## Targets para análise:
${JSON.stringify(sampleTargets, null, 2)}

Analise a imagem e retorne um JSON com:
{
  "average_score": number (0-100),
  "insights": "string com insights principais",
  "target_scores": [{ "target_id": "...", "target_name": "...", "score": number }]
}`;

      const testModelToUse = geminiModel.startsWith('google/') ? geminiModel : `google/${geminiModel}`;
      const testResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: testModelToUse,
          messages: [
            { role: 'user', content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } }
            ]}
          ],
          max_tokens: 4096,
          temperature: 0.3,
        }),
      });

      if (!testResponse.ok) {
        const errorText = await testResponse.text();
        throw new Error(`AI Gateway error: ${testResponse.status} - ${errorText}`);
      }

      const testData = await testResponse.json();
      const content = testData.choices?.[0]?.message?.content || '';
      
      // Parse JSON from response
      let result;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        result = jsonMatch ? JSON.parse(jsonMatch[0]) : { average_score: 0, insights: content };
      } catch {
        result = { average_score: 0, insights: content };
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          testMode: true,
          resonance: result 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normal mode - requires creative_id
    if (!creative_id) {
      throw new Error('creative_id is required');
    }

    console.log('[DynamicResonance] Starting analysis for creative:', creative_id);
    console.log('[DynamicResonance] Target IDs:', target_ids);

    // Fetch active preset from database
    const { data: preset, error: presetError } = await supabase
      .from('analysis_presets')
      .select('system_prompt, gemini_model')
      .eq('type', 'resonance')
      .eq('is_active', true)
      .single();

    if (presetError) {
      console.log('[DynamicResonance] ⚠️ No active resonance preset found, using default');
    }

    const SYSTEM_PROMPT = preset?.system_prompt || DEFAULT_SYSTEM_PROMPT;
    const geminiModel = preset?.gemini_model || DEFAULT_MODEL;

    console.log(`[DynamicResonance] 📋 Using preset model: ${geminiModel}`);

    // Fetch creative
    const { data: creative, error: creativeError } = await supabase
      .from('creatives')
      .select('*')
      .eq('id', creative_id)
      .single();

    if (creativeError || !creative) {
      throw new Error(`Creative not found: ${creativeError?.message}`);
    }

    // Fetch targets with all attributes
    let targetsQuery = supabase
      .from('targets')
      .select('id, name, description, visual_preferences, pain_points, motivations, psychological_drivers, accessibility_needs, psychographics, emotional_profile, ai_summary');
    
    if (target_ids && target_ids.length > 0) {
      targetsQuery = targetsQuery.in('id', target_ids);
    }

    const { data: targets, error: targetsError } = await targetsQuery;

    if (targetsError || !targets || targets.length === 0) {
      throw new Error(`No targets found: ${targetsError?.message}`);
    }

    console.log('[DynamicResonance] Found', targets.length, 'targets');

    const hasMeaningfulObject = (o: unknown) =>
      !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o as Record<string, unknown>).length > 0;

    const isTargetInformative = (t: any) => {
      const desc = (t.description ?? '').toString().trim();
      const aiSummary = (t.ai_summary ?? '').toString().trim();

      return (
        desc.length > 0 ||
        aiSummary.length > 0 ||
        (Array.isArray(t.pain_points) && t.pain_points.length > 0) ||
        (Array.isArray(t.motivations) && t.motivations.length > 0) ||
        (Array.isArray(t.psychological_drivers) && t.psychological_drivers.length > 0) ||
        hasMeaningfulObject(t.visual_preferences) ||
        hasMeaningfulObject(t.accessibility_needs) ||
        hasMeaningfulObject(t.psychographics) ||
        hasMeaningfulObject(t.emotional_profile)
      );
    };

    const informativeTargets = targets.filter(isTargetInformative);
    const skippedTargets = targets.filter((t: any) => !isTargetInformative(t));

    console.log(
      `[DynamicResonance] Targets ready for analysis: ${informativeTargets.length}/${targets.length} (skipped: ${skippedTargets.length})`
    );

    const skippedComparative = skippedTargets.map((t: any) => ({
      target_id: t.id,
      target_name: t.name,
      match_score: null,
      profile_status: 'incomplete',
      profile_message:
        'Target sem definição suficiente. Adicione uma descrição/insumos e execute "Analisar Target".',
      recommendations_dev_ready: [],
    }));

    if (informativeTargets.length === 0) {
      const placeholderResult = {
        analise_comparativa: skippedComparative,
        global_insights: {
          atributo_mais_ignorado: 'N/A',
          atributo_melhor_atendido: 'N/A',
        },
        meta: {
          note: 'No analyzable targets (missing target definitions)',
          skipped_targets: skippedTargets.map((t: any) => ({ id: t.id, name: t.name })),
        },
      };

      console.log('[DynamicResonance] No analyzable targets; returning placeholders');

      return new Response(JSON.stringify(placeholderResult), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build target definitions for the prompt (compact version)
    const targetDefinitions = informativeTargets.map((t: any) => ({
      id: t.id,
      name: t.name,
      description: t.description?.substring(0, 200),
      visual_preferences: t.visual_preferences || {},
      pain_points: (t.pain_points || []).slice(0, 5),
      motivations: (t.motivations || []).slice(0, 5),
      psychological_drivers: (t.psychological_drivers || []).slice(0, 5),
      accessibility_needs: t.accessibility_needs || {},
    }));

    // Extract only essential analysis data (avoid sending huge eye_tracking data)
    const essentialAnalysis = {
      crs_plus: creative.ai_analysis?.crs_plus
        ? {
            score: creative.ai_analysis.crs_plus.score,
            objective: creative.ai_analysis.crs_plus.objective,
            platform: creative.ai_analysis.crs_plus.platform,
            alerts: (creative.ai_analysis.crs_plus.alerts || []).slice(0, 3),
          }
        : null,
      eye_tracking: creative.ai_analysis?.eye_tracking
        ? {
            global_score: creative.ai_analysis.eye_tracking.global_score,
            grade: creative.ai_analysis.eye_tracking.grade,
          }
        : null,
    };

    const userPrompt = `Analise esta imagem e calcule compatibilidade com cada target. Seja CONCISO.

## CREATIVE
Title: ${creative.title} | Tags: ${(creative.tags || []).slice(0, 3).join(', ')}

## TARGETS
${JSON.stringify(targetDefinitions)}

## RESPOSTA JSON (obrigatório, sem markdown)
{
  "analise_comparativa": [
    {
      "target_id": "uuid",
      "target_name": "nome",
      "match_score": 0-100,
      "detalhamento_match": {
        "visual_fit": { "score": 0-100, "motivo": "max 50 chars" },
        "semantic_fit": { "score": 0-100, "motivo": "max 50 chars" },
        "psych_fit": { "score": 0-100, "motivo": "max 50 chars" },
        "accessibility_fit": { "score": 0-100, "motivo": "max 50 chars" }
      },
      "recommendations_dev_ready": [{ "area": "...", "action": "...", "priority": "High|Medium|Low" }]
    }
  ],
  "global_insights": { "atributo_mais_ignorado": "...", "atributo_melhor_atendido": "..." }
}

REGRAS: Max 2 recommendations por target. Motivos max 50 caracteres.`;

    console.log('[DynamicResonance] Calling AI with prompt length:', userPrompt.length);

    // Use Lovable AI Gateway
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Add timeout controller (45 seconds max)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    // Download image and convert to base64
    console.log('[DynamicResonance] Downloading image...');
    const imageResponse = await fetch(creative.file_url);
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.statusText}`);
    }
    const imageBuffer = await imageResponse.arrayBuffer();
    const base64Image = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
    const mimeType = imageResponse.headers.get('content-type') || 'image/jpeg';

    const modelToUse = geminiModel.startsWith('google/') ? geminiModel : `google/${geminiModel}`;
    console.log(`[DynamicResonance] Sending request to Lovable AI Gateway (${modelToUse})...`);

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: modelToUse,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: [
            { type: 'text', text: userPrompt },
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
          ]}
        ],
        max_tokens: 16384,
        temperature: 0.1,
      }),
    });

    clearTimeout(timeoutId);

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('[DynamicResonance] AI Gateway error:', aiResponse.status, errorText);
      if (aiResponse.status === 429) {
        throw new Error('Rate limit exceeded. Tente novamente em alguns segundos.');
      }
      if (aiResponse.status === 402) {
        throw new Error('Créditos insuficientes. Adicione créditos ao workspace.');
      }
      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    console.log('[DynamicResonance] AI response received');

    // Parse Lovable AI Gateway response (OpenAI-compatible format)
    let analysisResult: any;
    const messageContent = aiData.choices?.[0]?.message?.content;

    const safeParseJson = (raw: string) => {
      const tryJson = (input: string) => {
        let cleaned = input.trim();
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');
        if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
          const match = cleaned.match(/\{[\s\S]*\}/);
          if (match) cleaned = match[0];
        }
        cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');
        cleaned = cleaned.replace(/\/\/[^\n]*/g, '');
        cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');
        cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
        return JSON.parse(cleaned);
      };

      try {
        return tryJson(raw);
      } catch (e1) {
        const flattened = raw.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
        return tryJson(flattened);
      }
    };

    if (messageContent) {
      console.log('[DynamicResonance] Trying to parse from message content, length:', messageContent.length);
      try {
        analysisResult = safeParseJson(messageContent);
        console.log('[DynamicResonance] Parsed via message content JSON');
      } catch (parseErr) {
        console.error('[DynamicResonance] JSON parse error:', parseErr);
      }
    }

    // Also check tool_calls if present
    const toolCalls = aiData.choices?.[0]?.message?.tool_calls;
    if (!analysisResult && toolCalls?.[0]?.function?.arguments) {
      try {
        analysisResult = JSON.parse(toolCalls[0].function.arguments);
        console.log('[DynamicResonance] Parsed via tool_calls');
      } catch (parseErr) {
        console.error('[DynamicResonance] tool_calls parse error:', parseErr);
      }
    }

    if (!analysisResult) {
      console.error('[DynamicResonance] Raw AI response:', JSON.stringify(aiData).substring(0, 2000));
      throw new Error('Failed to parse AI response - no valid format found');
    }

    // Normalize scores in analysisResult BEFORE returning (AI returns 0-1 format)
    if (analysisResult.analise_comparativa && Array.isArray(analysisResult.analise_comparativa)) {
      analysisResult.analise_comparativa = analysisResult.analise_comparativa.map((match: any) => {
        const rawScore = match.match_score ?? 0;
        // If score < 2, it's in decimal format (0-1), multiply by 100
        const normalizedScore = rawScore < 2 ? Math.round(rawScore * 100) : Math.round(rawScore);

        // Helper to normalize detail scores
        const normalizeDetail = (detail: any) => {
          if (!detail) return detail;
          const rawDetailScore = detail.score ?? 0;
          return {
            ...detail,
            score: rawDetailScore < 2 ? Math.round(rawDetailScore * 100) : Math.round(rawDetailScore),
          };
        };

        return {
          ...match,
          match_score: normalizedScore,
          detalhamento_match: match.detalhamento_match
            ? {
                visual_fit: normalizeDetail(match.detalhamento_match.visual_fit),
                semantic_fit: normalizeDetail(match.detalhamento_match.semantic_fit),
                psych_fit: normalizeDetail(match.detalhamento_match.psych_fit),
                accessibility_fit: normalizeDetail(match.detalhamento_match.accessibility_fit),
              }
            : match.detalhamento_match,
        };
      });
    }

    // Append placeholders for skipped targets (incomplete profiles)
    if (typeof skippedComparative !== 'undefined' && Array.isArray(skippedComparative) && skippedComparative.length) {
      analysisResult.analise_comparativa = [
        ...(Array.isArray(analysisResult.analise_comparativa) ? analysisResult.analise_comparativa : []),
        ...skippedComparative,
      ];
    }

    console.log('[DynamicResonance] Analysis result (normalized):', JSON.stringify(analysisResult).substring(0, 500));

    // Save results to target_creative_matches
    // IMPORTANT: do not overwrite existing scores when target profile is incomplete
    for (const match of analysisResult.analise_comparativa || []) {
      if (!match || match.profile_status === 'incomplete' || match.match_score === null || match.match_score === undefined) {
        continue;
      }

      const rawScore = match.match_score;
      // If score is < 2, it's in 0-1 format, multiply by 100
      const normalizedScore = rawScore < 2 ? rawScore * 100 : rawScore;
      const rawPsych = match.detalhamento_match?.psych_fit?.score ?? 0;
      const normalizedPsych = rawPsych < 2 ? rawPsych * 100 : rawPsych;
      const rawSemantic = match.detalhamento_match?.semantic_fit?.score ?? 0;
      const normalizedSemantic = rawSemantic < 2 ? rawSemantic * 100 : rawSemantic;

      const { error: upsertError } = await supabase
        .from('target_creative_matches')
        .upsert(
          {
            target_id: match.target_id,
            creative_id: creative_id,
            affinity_score: Math.round(normalizedScore),
            emotional_match: Math.round(normalizedPsych),
            resonance_score: Math.round(normalizedSemantic),
            analysis: {
              engine_version: 'dynamic_resonance_v1',
              detalhamento_match: match.detalhamento_match,
              recommendations: match.recommendations_dev_ready || [],
              ab_test_hypothesis: match.ab_test_hypothesis,
            },
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'target_id,creative_id',
          }
        );

      if (upsertError) {
        console.error('[DynamicResonance] Error saving match:', upsertError);
      }
    }

    console.log('[DynamicResonance] ✅ Analysis completed successfully');

    return new Response(JSON.stringify(analysisResult), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    // Check if it's a timeout abort
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('[DynamicResonance] Request timed out after 45 seconds');
      return new Response(JSON.stringify({ error: 'Analysis timed out. Please try again.' }), {
        status: 504,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    console.error('[DynamicResonance] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
