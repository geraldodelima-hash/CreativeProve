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
    const GOOGLE_AI_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!GOOGLE_AI_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Missing required environment variables');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch all targets
    const { data: targets, error: fetchError } = await supabase
      .from('targets')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      throw new Error(`Error fetching targets: ${fetchError.message}`);
    }

    console.log(`Found ${targets?.length || 0} targets to analyze`);

    const results: { targetId: string; name: string; success: boolean; error?: string }[] = [];

    for (const target of targets || []) {
      console.log(`Analyzing target: ${target.name} (${target.id})`);

      try {
        // Build context from existing data
        const context = buildTargetContext(target);

        const prompt = `Você é um especialista em análise de público-alvo para marketing e publicidade.
        
Analise o seguinte target e gere atributos detalhados para uso em análises de compatibilidade de criativos publicitários.

DADOS DO TARGET:
Nome: ${target.name}
${target.description ? `Descrição: ${target.description}` : ''}
${target.campaign ? `Campanha: ${target.campaign}` : ''}
${target.product ? `Produto: ${target.product}` : ''}
${context}

Retorne um JSON com a seguinte estrutura (APENAS JSON, sem markdown):
{
  "pain_points": ["dor/problema 1", "dor/problema 2", "dor/problema 3"],
  "motivations": ["motivação 1", "motivação 2", "motivação 3"],
  "psychological_drivers": ["driver psicológico 1 (ex: escassez, autoridade, prova social)", "driver 2", "driver 3"],
  "visual_preferences": {
    "colors": ["cor 1", "cor 2"],
    "styles": ["estilo visual 1", "estilo 2"],
    "formats": ["formato preferido 1", "formato 2"],
    "imagery": ["tipo de imagem 1", "tipo 2"]
  },
  "accessibility_needs": {
    "contrast": "normal|high",
    "text_size": "normal|large",
    "motion": "allow|reduce"
  },
  "emotional_profile": {
    "primary_emotion": "emoção primária",
    "secondary_emotion": "emoção secundária",
    "emotions": {
      "joy": 0-100,
      "trust": 0-100,
      "desire": 0-100,
      "belonging": 0-100,
      "curiosity": 0-100
    }
  }
}

IMPORTANTE:
- Pain points devem ser problemas reais que o público enfrenta
- Motivations devem ser desejos e aspirações do público
- Psychological drivers devem ser gatilhos de Cialdini (escassez, autoridade, prova social, reciprocidade, compromisso, afinidade)
- Visual preferences devem refletir o que atrai visualmente esse público
- Seja específico e relevante para o contexto do produto/campanha`;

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
                temperature: 0.4,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 4096,
                responseMimeType: 'application/json'
              }
            })
          }
        );

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`AI error for ${target.name}:`, response.status, errorText);
          results.push({ targetId: target.id, name: target.name, success: false, error: `AI error: ${response.status}` });
          continue;
        }

        const data = await response.json();
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!content) {
          results.push({ targetId: target.id, name: target.name, success: false, error: 'No AI response' });
          continue;
        }

        // Parse response
        let analysisData;
        try {
          const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          analysisData = JSON.parse(cleanContent);
        } catch (parseError) {
          console.error(`Parse error for ${target.name}:`, content);
          results.push({ targetId: target.id, name: target.name, success: false, error: 'Invalid JSON response' });
          continue;
        }

        // Update target with new attributes
        const { error: updateError } = await supabase
          .from('targets')
          .update({
            pain_points: analysisData.pain_points || [],
            motivations: analysisData.motivations || [],
            psychological_drivers: analysisData.psychological_drivers || [],
            visual_preferences: analysisData.visual_preferences || {},
            accessibility_needs: analysisData.accessibility_needs || {},
            emotional_profile: analysisData.emotional_profile || target.emotional_profile || {},
            status: 'active',
            updated_at: new Date().toISOString()
          })
          .eq('id', target.id);

        if (updateError) {
          console.error(`Update error for ${target.name}:`, updateError);
          results.push({ targetId: target.id, name: target.name, success: false, error: updateError.message });
          continue;
        }

        console.log(`✓ Successfully analyzed: ${target.name}`);
        results.push({ targetId: target.id, name: target.name, success: true });

      } catch (targetError) {
        console.error(`Error processing ${target.name}:`, targetError);
        results.push({ 
          targetId: target.id, 
          name: target.name, 
          success: false, 
          error: targetError instanceof Error ? targetError.message : 'Unknown error' 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    console.log(`Batch analysis complete: ${successCount} success, ${failCount} failed`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        total: results.length,
        successCount,
        failCount,
        results 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in batch-analyze-targets:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

function buildTargetContext(target: any): string {
  const parts: string[] = [];

  if (target.demographics) {
    parts.push(`Demographics: ${JSON.stringify(target.demographics)}`);
  }
  if (target.psychographics) {
    parts.push(`Psychographics: ${JSON.stringify(target.psychographics)}`);
  }
  if (target.age_range) {
    parts.push(`Age range: ${target.age_range}`);
  }
  if (target.ai_summary) {
    parts.push(`AI Summary: ${target.ai_summary}`);
  }

  return parts.length > 0 ? `\nCONTEXTO ADICIONAL:\n${parts.join('\n')}` : '';
}
