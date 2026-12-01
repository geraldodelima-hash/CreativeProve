import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const getSystemPrompt = (isImage: boolean) => `Você é um especialista em análise de criativos publicitários. Sua tarefa é:

1. ANALISAR os problemas detectados no criativo (alertas, métricas baixas, etc.)
2. COMPARAR o criativo com os públicos-alvo (targets) fornecidos
3. GERAR insights acionáveis em português brasileiro
4. CRIAR um prompt de EDIÇÃO de imagem para MODIFICAR o criativo existente

## Formato de Resposta (JSON)

{
  "alertas": [
    {
      "severidade": "critico" | "importante" | "info",
      "titulo": "título curto",
      "descricao": "descrição detalhada do problema",
      "impacto": "impacto estimado na performance"
    }
  ],
  "recomendacoes": [
    {
      "acao": "ação específica a tomar",
      "prioridade": "alta" | "media" | "baixa",
      "ganho_estimado": 1.0 a 5.0,
      "target_relacionado": "nome do target ou null",
      "justificativa": "por que isso vai melhorar"
    }
  ],
  "insights_target": [
    {
      "target_nome": "nome do target",
      "compatibilidade": 0-100,
      "pontos_fortes": ["lista de pontos fortes"],
      "gaps": ["lacunas identificadas"],
      "sugestao": "sugestão específica para este target"
    }
  ],
  "prompt_melhoria": {
    "prompt_pt": "prompt em português para MODIFICAR a imagem existente, especificando exatamente O QUE mudar",
    "prompt_en": "prompt in English to EDIT the existing image, specifying exactly WHAT to change",
    "instrucoes": ["lista de modificações específicas a fazer na imagem existente"],
    "foco_principal": "o elemento principal que precisa ser modificado"
  },
  "resumo_executivo": "resumo de 2-3 frases sobre o estado do criativo e próximos passos"
}

## Regras:
- Sempre responda em português brasileiro
- Seja específico e acionável
- O prompt de melhoria deve ser para EDITAR/MODIFICAR a imagem existente, NÃO para gerar uma nova
- SEMPRE especifique claramente O QUE precisa ser modificado (ex: "aumentar o tamanho do logo", "mudar a cor do CTA para vermelho", "adicionar mais contraste no texto")
- Use verbos como: modificar, ajustar, aumentar, diminuir, reposicionar, alterar, melhorar, adicionar, remover
- NÃO use verbos como: criar, gerar, fazer novo, produzir
- Priorize problemas que afetam conversão e engajamento
- Considere as características específicas de cada target
${isImage ? `
## REGRA IMPORTANTE SOBRE PLATAFORMAS:
- Este criativo é uma IMAGEM ESTÁTICA (não é um vídeo)
- NÃO mencione TikTok nas recomendações ou alertas (TikTok é uma plataforma de vídeo)
- NÃO sugira "transformar em vídeo" ou "o formato deveria ser vídeo"
- Foque apenas em plataformas compatíveis com imagens estáticas: Meta (Facebook/Instagram Feed/Stories), LinkedIn, Display, YouTube (miniaturas)
- Se houver menção a TikTok nos dados de entrada, IGNORE e não inclua na análise` : ''}`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative_id, creative_data, targets, analysis_data, regenerate_prompt_only, prompt_focus } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY não configurada");
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch creative data if not provided
    let creative = creative_data;
    if (!creative && creative_id) {
      const { data: creativeDb } = await supabase
        .from('creatives')
        .select('*')
        .eq('id', creative_id)
        .single();
      creative = creativeDb;
    }

    // Fetch targets if not provided
    let targetsList = targets;
    if (!targetsList) {
      const { data: targetsDb } = await supabase
        .from('targets')
        .select('*');
      targetsList = targetsDb || [];
    }

    // Build the analysis context
    const analysisContext = {
      criativo: {
        titulo: creative?.title,
        tipo: creative?.file_type,
        score_geral: creative?.overall_score,
        scores: creative?.score_breakdown,
        alertas_existentes: creative?.ai_analysis?.crs_plus?.alerts || [],
        recomendacoes_existentes: creative?.ai_analysis?.crs_plus?.recommendations || [],
        objetivo: creative?.ai_analysis?.crs_plus?.objective || creative?.campaign_objective,
        plataforma: creative?.ai_analysis?.crs_plus?.platform,
        formato: creative?.ratio || creative?.format,
      },
      targets: targetsList?.map((t: any) => ({
        nome: t.name,
        descricao: t.description,
        faixa_etaria: t.age_range,
        preferencias_visuais: t.visual_preferences,
        dores: t.pain_points,
        motivacoes: t.motivations,
        perfil_emocional: t.emotional_profile,
        necessidades_acessibilidade: t.accessibility_needs,
      })),
      dados_adicionais: analysis_data,
    };

    // Different prompt for regenerating only the improvement prompt
    let userPrompt: string;
    let systemPromptToUse: string;
    
    if (regenerate_prompt_only) {
      // Check if we have a specific focus category
      const focusCategory = prompt_focus?.category;
      const focusContext = prompt_focus?.context || '';
      const specificRecos = prompt_focus?.specific_recommendations || [];
      const hybridCategories = prompt_focus?.categories || []; // For hybrid mode

      let focusInstructions = '';
      
      // Handle hybrid mode (multiple categories combined)
      if (focusCategory === 'hybrid' && hybridCategories.length > 0) {
        const categoryInstructions: string[] = [];
        
        if (hybridCategories.includes('attention')) {
          categoryInstructions.push(`### ATENÇÃO VISUAL
- Melhorar a posição dos elementos principais (olhos, rosto, produto)
- Otimizar o fluxo de leitura (scanpath)
- Aumentar saliência de elementos-chave
- Reduzir ruído visual e distrações`);
        }
        
        if (hybridCategories.includes('target')) {
          categoryInstructions.push(`### COMPATIBILIDADE COM TARGETS
- Ajustar elementos visuais para ressoar com as dores/motivações dos targets
- Modificar cores, estilos e iconografia para match cultural
- Incluir gatilhos psicológicos relevantes para os targets`);
        }
        
        if (hybridCategories.includes('platform')) {
          categoryInstructions.push(`### OTIMIZAÇÃO DE PLATAFORMA
- Ajustar formato e proporções para a plataforma
- Otimizar safe zones e áreas de texto
- Adaptar estilo visual para o feed da plataforma`);
        }

        focusInstructions = `## FOCO HÍBRIDO: ${hybridCategories.map((c: string) => c.toUpperCase()).join(' + ')}

Crie um prompt que combine SIMULTANEAMENTE as seguintes melhorias:

${categoryInstructions.join('\n\n')}

## CONTEXTO DA ANÁLISE
${focusContext}

## RECOMENDAÇÕES ESPECÍFICAS A INCORPORAR
${specificRecos.map((r: string) => `- ${r}`).join('\n')}

IMPORTANTE: O prompt deve abordar TODOS os aspectos acima de forma integrada, não separadamente.`;
      } else if (focusCategory === 'attention') {
        focusInstructions = `## FOCO: ATENÇÃO VISUAL
Crie um prompt focado EXCLUSIVAMENTE em melhorar a hierarquia visual e captura de atenção:
- Melhorar a posição dos elementos principais (olhos, rosto, produto)
- Otimizar o fluxo de leitura (scanpath)
- Aumentar saliência de elementos-chave
- Reduzir ruído visual e distrações
- Melhorar contraste e legibilidade

${focusContext}

Recomendações específicas a considerar:
${specificRecos.map((r: string) => `- ${r}`).join('\n')}`;
      } else if (focusCategory === 'target') {
        focusInstructions = `## FOCO: COMPATIBILIDADE COM TARGETS
Crie um prompt focado EXCLUSIVAMENTE em melhorar a conexão com os públicos-alvo:
- Ajustar elementos visuais para ressoar com as dores/motivações dos targets
- Modificar cores, estilos e iconografia para match cultural
- Incluir gatilhos psicológicos relevantes para os targets
- Otimizar mensagem para valores e aspirações do público

${focusContext}

Recomendações específicas a considerar:
${specificRecos.map((r: string) => `- ${r}`).join('\n')}`;
      } else if (focusCategory === 'platform') {
        focusInstructions = `## FOCO: OTIMIZAÇÃO DE PLATAFORMA
Crie um prompt focado EXCLUSIVAMENTE em otimizar para plataformas específicas:
- Ajustar formato e proporções para a plataforma
- Otimizar safe zones e áreas de texto
- Adaptar estilo visual para o feed da plataforma
- Melhorar elementos para mobile-first (se aplicável)
- Considerar autoplay e miniaturas

${focusContext}

Recomendações específicas a considerar:
${specificRecos.map((r: string) => `- ${r}`).join('\n')}`;
      }

      const focusLabel = focusCategory === 'hybrid' 
        ? hybridCategories.join(' + ')
        : focusCategory === 'attention' ? 'atenção visual' 
        : focusCategory === 'target' ? 'compatibilidade com targets' 
        : focusCategory === 'platform' ? 'otimização de plataforma'
        : '';

      systemPromptToUse = `Você é um especialista em criação de prompts para edição de imagens publicitárias.
Sua tarefa é criar um NOVO prompt de EDIÇÃO para MODIFICAR o criativo existente.

${focusInstructions}

## Regras:
- O prompt deve ser para EDITAR/MODIFICAR a imagem existente, NÃO para gerar uma nova
- SEMPRE especifique claramente O QUE precisa ser modificado
- Use verbos como: modificar, ajustar, aumentar, diminuir, reposicionar, alterar, melhorar, adicionar, remover
- NÃO use verbos como: criar, gerar, fazer novo, produzir
- Seja específico sobre as modificações necessárias
- ${focusLabel ? `Mantenha o foco em: ${focusLabel}` : 'Seja criativo e proponha melhorias diferentes das anteriores'}
- Foque em melhorias que aumentem conversão e engajamento`;

      userPrompt = `Gere um NOVO prompt de melhoria ${focusLabel ? `focado em ${focusLabel}` : ''} para este criativo:

## Dados do Criativo
${JSON.stringify(analysisContext.criativo, null, 2)}

## Públicos-Alvo
${JSON.stringify(analysisContext.targets?.slice(0, 3), null, 2)}

Gere um prompt específico para MODIFICAR este criativo${focusLabel ? `, combinando melhorias de: ${focusLabel}` : ''}.`;
    } else {
      const isImage = creative?.file_type?.startsWith('image/') || !creative?.file_type?.startsWith('video/');
      systemPromptToUse = getSystemPrompt(isImage);
      userPrompt = `Analise este criativo e gere insights detalhados:

## Dados do Criativo
${JSON.stringify(analysisContext.criativo, null, 2)}

## Públicos-Alvo Cadastrados
${JSON.stringify(analysisContext.targets, null, 2)}

${analysisContext.dados_adicionais ? `## Dados Adicionais de Análise\n${JSON.stringify(analysisContext.dados_adicionais, null, 2)}` : ''}

Gere insights acionáveis considerando:
1. Problemas técnicos do criativo (formato, legibilidade, etc.)
2. Alinhamento emocional e visual com cada target
3. Oportunidades de melhoria específicas
4. Um prompt detalhado para MODIFICAR o criativo existente usando ferramentas de edição de IA (especificando exatamente o que mudar)`;
    }

    console.log(`Calling Lovable AI Gateway for ${regenerate_prompt_only ? 'prompt regeneration' : 'insights generation'}...`);

    // Build tools for structured output (OpenAI-compatible format)
    const tools = regenerate_prompt_only ? [{
      type: "function",
      function: {
        name: "generate_prompt",
        description: "Gera um novo prompt de melhoria para o criativo",
        parameters: {
          type: "object",
          properties: {
            prompt_melhoria: {
              type: "object",
              properties: {
                prompt_pt: { type: "string" },
                prompt_en: { type: "string" },
                instrucoes: { type: "array", items: { type: "string" } },
                foco_principal: { type: "string" }
              },
              required: ["prompt_pt", "prompt_en", "instrucoes", "foco_principal"]
            }
          },
          required: ["prompt_melhoria"]
        }
      }
    }] : [{
      type: "function",
      function: {
        name: "generate_insights",
        description: "Gera insights estruturados para um criativo publicitário",
        parameters: {
          type: "object",
          properties: {
            alertas: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  severidade: { type: "string" },
                  titulo: { type: "string" },
                  descricao: { type: "string" },
                  impacto: { type: "string" }
                }
              }
            },
            recomendacoes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  acao: { type: "string" },
                  prioridade: { type: "string" },
                  ganho_estimado: { type: "number" },
                  target_relacionado: { type: "string" },
                  justificativa: { type: "string" }
                }
              }
            },
            insights_target: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  target_nome: { type: "string" },
                  compatibilidade: { type: "number" },
                  pontos_fortes: { type: "array", items: { type: "string" } },
                  gaps: { type: "array", items: { type: "string" } },
                  sugestao: { type: "string" }
                }
              }
            },
            prompt_melhoria: {
              type: "object",
              properties: {
                prompt_pt: { type: "string" },
                prompt_en: { type: "string" },
                instrucoes: { type: "array", items: { type: "string" } },
                foco_principal: { type: "string" }
              }
            },
            resumo_executivo: { type: "string" }
          },
          required: ["alertas", "recomendacoes", "prompt_melhoria", "resumo_executivo"]
        }
      }
    }];

    const toolChoice = regenerate_prompt_only 
      ? { type: "function", function: { name: "generate_prompt" } }
      : { type: "function", function: { name: "generate_insights" } };

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: systemPromptToUse },
          { role: 'user', content: userPrompt }
        ],
        tools,
        tool_choice: toolChoice,
        max_tokens: 4096,
        temperature: 0.5,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Tente novamente em alguns segundos.');
      }
      if (response.status === 402) {
        throw new Error('Créditos insuficientes. Adicione créditos ao workspace.');
      }
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    console.log("AI Response received");

    // Extract the tool call result from OpenAI-compatible format
    let insights;
    const toolCalls = aiResponse.choices?.[0]?.message?.tool_calls;

    if (toolCalls?.[0]?.function?.arguments) {
      try {
        insights = JSON.parse(toolCalls[0].function.arguments);
      } catch (e) {
        console.error("Failed to parse tool_calls arguments:", e);
      }
    }
    
    if (!insights) {
      // Fallback: try to parse from text content
      const textContent = aiResponse.choices?.[0]?.message?.content;
      if (textContent) {
        const jsonMatch = textContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          insights = JSON.parse(jsonMatch[0]);
        }
      }
    }

    if (!insights) {
      throw new Error("Nenhum insight gerado pela IA");
    }

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in generate-insights:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Erro desconhecido" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
