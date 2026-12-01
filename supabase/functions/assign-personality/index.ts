import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PERSONALITY_PROFILES = [
  { id: 'sereno', name: 'O Sereno', description: 'busca paz e estabilidade emocional' },
  { id: 'protetor', name: 'O Protetor', description: 'quer cuidar dos outros e garantir segurança' },
  { id: 'ambicioso', name: 'O Ambicioso', description: 'orientado por status, progresso e vitória' },
  { id: 'apaixonado', name: 'O Apaixonado', description: 'vive tudo com intensidade e emoção' },
  { id: 'curioso', name: 'O Curioso', description: 'fascinado pelo novo e pela descoberta' },
  { id: 'brincalhao', name: 'O Brincalhão', description: 'procura humor, leveza e prazer imediato' },
  { id: 'rebelde', name: 'O Rebelde', description: 'desafia regras e padrões sociais' },
  { id: 'livre', name: 'O Livre', description: 'defende autonomia e independência' },
  { id: 'visionario', name: 'O Visionário', description: 'acredita em propósito e futuro melhor' },
  { id: 'racional', name: 'O Racional', description: 'pensa com lógica, exige clareza e dados' },
  { id: 'empatico', name: 'O Empático', description: 'sente o outro, valoriza conexão humana' },
  { id: 'romantico', name: 'O Romântico', description: 'vive de nostalgia, afeto e estética emocional' },
  { id: 'competitivo', name: 'O Competitivo', description: 'busca superação, performance e vitória' },
  { id: 'prudente', name: 'O Prudente', description: 'cauteloso, ponderado, evita riscos' },
  { id: 'corajoso', name: 'O Corajoso', description: 'ousa, encara desafios, enfrenta o medo' },
  { id: 'coletivo', name: 'O Coletivo', description: 'age pelo grupo, comunidade e solidariedade' },
  { id: 'realista', name: 'O Realista', description: 'prático, direto, foca no essencial' },
  { id: 'espiritual', name: 'O Espiritual', description: 'conectado a propósito e transcendência' },
  { id: 'esteta', name: 'O Esteta', description: 'sensível à beleza, forma e bom gosto' },
  { id: 'revoltado', name: 'O Revoltado', description: 'indignado, quer transformação social' },
  { id: 'explorador', name: 'O Explorador', description: 'busca experiências, viagens, novidade' },
  { id: 'sonhador', name: 'O Sonhador', description: 'imagina futuros, vive de possibilidades' },
  { id: 'conformado', name: 'O Conformado', description: 'aceita a realidade como ela é' },
  { id: 'grato', name: 'O Grato', description: 'valoriza o que tem, aprecia o cotidiano' },
  { id: 'impulsivo', name: 'O Impulsivo', description: 'age rápido, decide pelo instinto' },
  { id: 'cetico', name: 'O Cético', description: 'desconfia, precisa de provas concretas' },
  { id: 'generoso', name: 'O Generoso', description: 'gosta de doar, compartilhar, ajudar' },
  { id: 'vaidoso', name: 'O Vaidoso', description: 'busca aprovação, aparência, status' },
  { id: 'calmo', name: 'O Calmo', description: 'odeia conflito, prefere harmonia' },
  { id: 'analitico', name: 'O Analítico', description: 'detalhista, racional, técnico' },
  { id: 'proativo', name: 'O Proativo', description: 'gosta de agir, resolver, executar' },
  { id: 'inquieto', name: 'O Inquieto', description: 'quer mudança constante, odeia rotina' },
  { id: 'sonoro', name: 'O Sonoro', description: 'sensível a música, ritmo e expressão cultural' },
  { id: 'nacionalista', name: 'O Nacionalista', description: 'movido por orgulho do país e identidade' },
  { id: 'familiar', name: 'O Familiar', description: 'prioriza vínculos e valores domésticos' },
  { id: 'urbano', name: 'O Urbano', description: 'ligado ao ritmo da cidade, conectado e prático' },
  { id: 'naturalista', name: 'O Naturalista', description: 'busca natureza, simplicidade e bem-estar' },
  { id: 'inovador', name: 'O Inovador', description: 'obcecado por novas tecnologias e tendências' },
  { id: 'cauteloso', name: 'O Cauteloso', description: 'evita mudanças drásticas, valoriza segurança' },
  { id: 'ousado', name: 'O Ousado', description: 'gosta de visibilidade, atitude e risco' },
  { id: 'engajado', name: 'O Engajado', description: 'militante, ativo em causas sociais' },
  { id: 'minimalista', name: 'O Minimalista', description: 'valoriza menos, mas melhor' },
  { id: 'nostalgico', name: 'O Nostálgico', description: 'vive de memórias, referências do passado' },
  { id: 'pragmatico', name: 'O Pragmático', description: 'orientado à utilidade e resultado' },
  { id: 'sonoro_visual', name: 'O Sonoro-Visual', description: 'responde fortemente a estímulos sensoriais' },
  { id: 'tecnofilo', name: 'O Tecnófilo', description: 'apaixonado por gadgets, IA e inovação' },
  { id: 'cetico_positivo', name: 'O Cético Positivo', description: 'duvida, mas quer acreditar' },
  { id: 'independente', name: 'O Independente', description: 'autossuficiente, evita dependências' },
  { id: 'inspirado', name: 'O Inspirado', description: 'precisa de símbolos e histórias para agir' },
  { id: 'desconfiado', name: 'O Desconfiado', description: 'teme ser enganado, exige credibilidade' },
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { target, usedProfiles = [] } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Build context about the target
    const targetContext = `
Nome: ${target.name}
Descrição: ${target.description || 'Não fornecida'}
Campanha: ${target.campaign || 'Não especificada'}
Produto: ${target.product || 'Não especificado'}
Resumo IA: ${target.ai_summary || 'Não disponível'}
Psicografias: ${JSON.stringify(target.psychographics || {})}
Perfil Emocional: ${JSON.stringify(target.emotional_profile || {})}
Demografia: ${JSON.stringify(target.demographics || {})}
Arquétipos: ${JSON.stringify(target.archetypes || [])}
    `.trim();

    const profilesList = PERSONALITY_PROFILES.map(p => `${p.id}: ${p.name} - ${p.description}`).join('\n');
    const usedProfilesList = usedProfiles.length > 0 
      ? `\n\nPerfis já atribuídos a outras targets (tente evitar, mas use se for realmente o melhor match): ${usedProfiles.join(', ')}`
      : '';

    const systemPrompt = `Você é um especialista em análise de personas e perfis psicológicos de público-alvo.
Sua tarefa é analisar os dados de uma target (público-alvo) e escolher o perfil de personalidade que melhor representa essa persona.

Perfis disponíveis:
${profilesList}
${usedProfilesList}

Analise profundamente:
- Os dados demográficos e comportamentais
- O perfil emocional e psicográfico
- Os arquétipos identificados
- O contexto da campanha e produto
- O resumo geral da persona

Escolha O ÚNICO perfil que melhor captura a essência dessa persona. Seja preciso e justifique sua escolha.`;

    const userPrompt = `Analise esta target e escolha o perfil de personalidade mais adequado:

${targetContext}

Escolha o perfil que melhor representa esta persona e explique por quê.`;

    // Call Lovable AI with tool calling for structured output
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
              name: "assign_personality_profile",
              description: "Atribuir o perfil de personalidade mais adequado para a target",
              parameters: {
                type: "object",
                properties: {
                  profile_id: {
                    type: "string",
                    enum: PERSONALITY_PROFILES.map(p => p.id),
                    description: "ID do perfil de personalidade escolhido"
                  },
                  reasoning: {
                    type: "string",
                    description: "Justificativa detalhada da escolha deste perfil"
                  },
                  confidence: {
                    type: "number",
                    minimum: 0,
                    maximum: 100,
                    description: "Nível de confiança na escolha (0-100)"
                  }
                },
                required: ["profile_id", "reasoning", "confidence"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "assign_personality_profile" } }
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
    const selectedProfile = PERSONALITY_PROFILES.find(p => p.id === result.profile_id);

    if (!selectedProfile) {
      throw new Error(`Invalid profile_id: ${result.profile_id}`);
    }

    return new Response(
      JSON.stringify({
        profile: selectedProfile,
        reasoning: result.reasoning,
        confidence: result.confidence
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("Error in assign-personality:", error);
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
