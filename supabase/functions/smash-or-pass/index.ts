import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative, target } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Build detailed context
    const creativeContext = `
CRIATIVO:
Título: ${creative.title}
Tags: ${creative.tags?.join(', ') || 'Nenhuma'}
Resumo IA: ${creative.ai_summary || 'Não disponível'}
Análise: ${JSON.stringify(creative.ai_analysis || {})}
Score Geral: ${creative.overall_score || 'N/A'}
Plataformas Sugeridas: ${creative.suggested_platforms?.join(', ') || 'Nenhuma'}
    `.trim();

    const targetContext = `
TARGET:
Nome: ${target.name}
Descrição: ${target.description || 'Não fornecida'}
Campanha: ${target.campaign || 'Não especificada'}
Produto: ${target.product || 'Não especificado'}
Resumo IA: ${target.ai_summary || 'Não disponível'}
Perfil Emocional: ${JSON.stringify(target.emotional_profile || {})}
Psicografias: ${JSON.stringify(target.psychographics || {})}
Demografia: ${JSON.stringify(target.demographics || {})}
Arquétipos: ${target.archetypes?.join(', ') || 'Nenhum'}
Consumo de Mídia: ${JSON.stringify(target.media_consumption || {})}
    `.trim();

    const systemPrompt = `Você é um especialista em análise de match entre criativos publicitários e públicos-alvo.
Sua tarefa é avaliar se um criativo é adequado para uma target específica e dar um veredito SMASH (match perfeito) ou PASS (não adequado).

Analise profundamente:
- Comportamento e atitudes da target
- Perfil emocional e psicográfico
- Consumo de mídia e preferências
- Arquétipos e valores
- Como o criativo ressoa com estes elementos

Seja honesto, direto e forneça insights acionáveis.`;

    const userPrompt = `Analise este match e dê seu veredito:

${creativeContext}

${targetContext}

Avalie se este criativo é um SMASH ou PASS para esta target. Foque nos COMPORTAMENTOS E ATRIBUTOS DA TARGET e como o criativo se conecta (ou não) com eles.`;

    // Call Lovable AI with structured output
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "smash_or_pass_verdict",
              description: "Dar veredito SMASH ou PASS sobre o match criativo-target",
              parameters: {
                type: "object",
                properties: {
                  verdict: {
                    type: "string",
                    enum: ["SMASH", "PASS"],
                    description: "Veredito final: SMASH (match perfeito) ou PASS (não adequado)"
                  },
                  score: {
                    type: "number",
                    minimum: 0,
                    maximum: 100,
                    description: "Score de compatibilidade (0-100)"
                  },
                  headline: {
                    type: "string",
                    description: "Frase de impacto resumindo o veredito em até 10 palavras"
                  },
                  behavioral_fit: {
                    type: "object",
                    properties: {
                      score: {
                        type: "number",
                        minimum: 0,
                        maximum: 100
                      },
                      reasoning: {
                        type: "string",
                        description: "Análise de como o criativo se alinha com os comportamentos da target"
                      }
                    },
                    required: ["score", "reasoning"]
                  },
                  emotional_resonance: {
                    type: "object",
                    properties: {
                      score: {
                        type: "number",
                        minimum: 0,
                        maximum: 100
                      },
                      reasoning: {
                        type: "string",
                        description: "Como o criativo ressoa com o perfil emocional da target"
                      }
                    },
                    required: ["score", "reasoning"]
                  },
                  psychographic_alignment: {
                    type: "object",
                    properties: {
                      score: {
                        type: "number",
                        minimum: 0,
                        maximum: 100
                      },
                      reasoning: {
                        type: "string",
                        description: "Alinhamento com valores, atitudes e estilo de vida da target"
                      }
                    },
                    required: ["score", "reasoning"]
                  },
                  media_context_fit: {
                    type: "object",
                    properties: {
                      score: {
                        type: "number",
                        minimum: 0,
                        maximum: 100
                      },
                      reasoning: {
                        type: "string",
                        description: "Adequação aos canais e contextos de consumo de mídia da target"
                      }
                    },
                    required: ["score", "reasoning"]
                  },
                  strengths: {
                    type: "array",
                    items: { type: "string" },
                    description: "3-5 pontos fortes do match",
                    minItems: 3,
                    maxItems: 5
                  },
                  weaknesses: {
                    type: "array",
                    items: { type: "string" },
                    description: "2-4 pontos fracos ou oportunidades de melhoria",
                    minItems: 2,
                    maxItems: 4
                  },
                  recommendation: {
                    type: "string",
                    description: "Recomendação final: usar, adaptar ou descartar"
                  }
                },
                required: [
                  "verdict",
                  "score",
                  "headline",
                  "behavioral_fit",
                  "emotional_resonance",
                  "psychographic_alignment",
                  "media_context_fit",
                  "strengths",
                  "weaknesses",
                  "recommendation"
                ],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "smash_or_pass_verdict" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const aiResult = await response.json();
    
    // Extract the tool call result
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error("No tool call in AI response");
    }

    const result = JSON.parse(toolCall.function.arguments);

    // Save to database for consistency with Creative Library
    const { error: insertError } = await supabase
      .from('target_creative_matches')
      .upsert({
        creative_id: creative.id,
        target_id: target.id,
        affinity_score: result.score,
        emotional_match: result.emotional_resonance.score,
        resonance_score: result.psychographic_alignment.score,
        analysis: {
          verdict: result.verdict,
          headline: result.headline,
          behavioral_fit: result.behavioral_fit,
          emotional_resonance: result.emotional_resonance,
          psychographic_alignment: result.psychographic_alignment,
          media_context_fit: result.media_context_fit,
          strengths: result.strengths,
          weaknesses: result.weaknesses,
          recommendation: result.recommendation
        }
      });

    if (insertError) {
      console.error('Error saving match:', insertError);
      // Don't fail the request if saving fails - still return the analysis
    }

    return new Response(
      JSON.stringify(result),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("Error in smash-or-pass:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
