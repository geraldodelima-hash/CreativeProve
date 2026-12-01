import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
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
    const { target_id, count = 5 } = await req.json();

    if (!target_id) {
      return new Response(
        JSON.stringify({ error: 'target_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch target data
    const { data: target, error: targetError } = await supabase
      .from('targets')
      .select('*')
      .eq('id', target_id)
      .single();

    if (targetError || !target) {
      return new Response(
        JSON.stringify({ error: 'Target not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch mapping CxC data if available
    const { data: mapping } = await supabase
      .from('mapping_cxc')
      .select('*')
      .eq('target_id', target_id)
      .maybeSingle();

    const systemPrompt = `Tu es un expert en copywriting et en marketing digital spécialisé dans la création de headlines percutantes.
Ta mission est de créer des headlines qui résonnent avec la target et maximisent l'engagement.

Réponds UNIQUEMENT avec un tableau JSON de headlines (pas de markdown, pas de texte autour).`;

    const userPrompt = `Crée ${count} headlines percutantes pour cette target:

# TARGET
Nom: ${target.name}
Description: ${target.description || 'N/A'}
Âge: ${target.age_range || 'N/A'}
Démographie: ${JSON.stringify(target.demographics || {})}
Psychographie: ${JSON.stringify(target.psychographics || {})}
KPIs: ${JSON.stringify(target.kpis || {})}

${mapping ? `# STRATÉGIE CxC
Connection: ${mapping.connection || 'N/A'}
Context: ${mapping.context || 'N/A'}
Content: ${mapping.content || 'N/A'}
` : ''}

Chaque headline doit:
- Être courte et percutante (max 10 mots)
- Utiliser un langage qui résonne avec la target
- Inclure un bénéfice clair ou une émotion forte
- Être unique et créative

Réponds avec un tableau JSON exactement dans ce format:
[
  "Headline 1",
  "Headline 2",
  "Headline 3"
]`;

    console.log('Calling Lovable AI for headlines...');

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add funds to your Lovable AI workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Headline generation failed', details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    console.log('AI response received');

    const content = aiData.choices?.[0]?.message?.content;
    if (!content) {
      return new Response(
        JSON.stringify({ error: 'No content in AI response' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse the JSON from AI response
    let headlines;
    try {
      const cleanedContent = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      headlines = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error('Failed to parse AI response:', content);
      return new Response(
        JSON.stringify({ error: 'Failed to parse AI headlines', raw: content }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        headlines: headlines,
        target: {
          id: target.id,
          name: target.name
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-headline function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});