import "https://deno.land/x/xhr@0.1.0/mod.ts";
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

  const caller = await requireUser(req, corsHeaders, { admin: true });
  if (caller instanceof Response) return caller;

  try {
    const { systemPrompt, platform } = await req.json();

    if (!systemPrompt) {
      return new Response(
        JSON.stringify({ error: 'System prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    if (!apiKey) {
      throw new Error('GOOGLE_AI_STUDIO_API_KEY not configured');
    }

    const extractionPrompt = `Você é um especialista em avaliação de criativos publicitários.

Analise o seguinte system prompt que define as regras de uma plataforma (${platform || 'não especificada'}) e extraia TODOS os critérios de avaliação mencionados.

SYSTEM PROMPT A ANALISAR:
"""
${systemPrompt}
"""

Para cada regra/critério mencionado no prompt, extraia:
1. criterion: Nome curto e descritivo do critério (máx 50 caracteres)
2. description: Descrição detalhada do que deve ser verificado
3. impact: Nível de impacto baseado na importância implícita no texto ("Crítico", "Alto", "Médio", "Baixo")
4. weight: Peso numérico de 0.5 a 2.0 baseado na importância

REGRAS:
- Extraia TODOS os critérios mencionados, mesmo os implícitos
- Seja específico na descrição
- Use português brasileiro
- Critérios relacionados a segurança, marca e CTA geralmente são "Crítico" ou "Alto"
- Critérios estéticos geralmente são "Médio" ou "Baixo"

Responda APENAS com um JSON array válido no formato:
[
  {
    "criterion": "Nome do Critério",
    "description": "Descrição detalhada",
    "impact": "Crítico|Alto|Médio|Baixo",
    "weight": 1.0
  }
]`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: extractionPrompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textContent) {
      throw new Error('No response from AI');
    }

    // Extract JSON from response
    const jsonMatch = textContent.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('Could not extract JSON from:', textContent);
      throw new Error('Could not parse criteria from AI response');
    }

    const criteria = JSON.parse(jsonMatch[0]);

    // Validate and sanitize criteria
    const validCriteria = criteria.map((c: any) => ({
      criterion: String(c.criterion || '').slice(0, 100),
      description: String(c.description || ''),
      impact: ['Crítico', 'Alto', 'Médio', 'Baixo'].includes(c.impact) ? c.impact : 'Médio',
      weight: Math.min(2, Math.max(0.5, Number(c.weight) || 1.0)),
    })).filter((c: any) => c.criterion && c.description);

    return new Response(
      JSON.stringify({ criteria: validCriteria }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error generating criteria:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to generate criteria';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
