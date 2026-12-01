import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
    const { analytics, creatives } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `Você é um analista expert em performance criativa e marketing digital.
Gere um resumo executivo estruturado e acionável baseado nos dados de análise fornecidos.
Use formatação simples e clara em português do Brasil.
Limite total: 300 palavras.

Estruture assim:
RESUMO EXECUTIVO
[2-3 frases sobre performance geral]

PONTOS FORTES
• [Ponto 1]
• [Ponto 2]
• [Ponto 3]

ÁREAS CRÍTICAS
• [Área 1]
• [Área 2]
• [Área 3]

MATCHING COM TARGETS
[2-3 frases sobre adequação aos targets]

RECOMENDAÇÕES PRIORITÁRIAS
• [Ação 1]
• [Ação 2]
• [Ação 3]`;

    const userPrompt = `Analise estes dados:

MÉTRICAS GLOBAIS:
- Total de criativos: ${analytics.total_creatives}
- Score médio: ${analytics.avg_score}/100
- Criativos que precisam correção: ${analytics.creatives_to_fix}
- Taxa de matching com targets: ${analytics.avg_target_match || 0}%
- Principais categorias de melhoria: ${analytics.top_recommendations.join(', ')}
- Best practices mais comuns: ${analytics.top_best_practices?.join(', ') || 'N/A'}
- Targets mais representados: ${analytics.top_targets.join(', ')}

EXEMPLOS DE CRIATIVOS:
${creatives.map((c: any) => `
- ${c.title}: Score ${c.overall_score}/100
  Recomendações: ${(c.recommendations || []).slice(0, 2).join('; ')}
`).join('\n')}

Gere um resumo executivo estruturado seguindo EXATAMENTE o formato solicitado com os títulos em negrito.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content;

    if (!summary) {
      throw new Error('No content in AI response');
    }

    return new Response(
      JSON.stringify({ summary }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Summary generation error:', error);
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
