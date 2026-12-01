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
    const { target_id, platform } = await req.json();

    if (!target_id || !platform) {
      return new Response(
        JSON.stringify({ error: 'target_id and platform are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Fetching target data for:', target_id);
    const { data: target, error: targetError } = await supabase
      .from('targets')
      .select('*')
      .eq('id', target_id)
      .single();

    if (targetError || !target) {
      console.error('Target error:', targetError);
      return new Response(
        JSON.stringify({ error: 'Target not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching assets...');
    const { data: assets, error: assetsError } = await supabase
      .from('assets')
      .select('id, title, content_type, detected_atoms, tags, ai_summary, visual_style, brand_elements')
      .order('created_at', { ascending: false });

    if (assetsError) {
      console.error('Assets error:', assetsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch assets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching atoms...');
    const { data: atoms, error: atomsError } = await supabase
      .from('atoms')
      .select('id, name, type, description, tags')
      .order('created_at', { ascending: false });

    if (atomsError) {
      console.error('Atoms error:', atomsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch atoms' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching headlines...');
    const { data: headlines, error: headlinesError } = await supabase
      .from('headlines')
      .select('id, text, font_size, font_weight, color')
      .order('created_at', { ascending: false });

    if (headlinesError) {
      console.error('Headlines error:', headlinesError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch headlines' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching mapping CxC data...');
    const { data: mapping, error: mappingError } = await supabase
      .from('mapping_cxc')
      .select('*')
      .eq('target_id', target_id)
      .maybeSingle();

    const systemPrompt = `Tu es un expert en stratégie créative et en marketing digital. 
Ta mission est d'analyser une target et de recommander la meilleure composition d'assets et d'atomes créatifs pour maximiser l'impact.

Tu dois:
1. Comprendre en profondeur les caractéristiques de la target (démographie, psychographie, KPIs)
2. Analyser les assets disponibles et leurs attributs
3. Sélectionner les atomes créatifs les plus pertinents
4. Créer une composition optimale pour la plateforme demandée
5. Fournir une justification stratégique pour chaque choix

Réponds UNIQUEMENT avec un objet JSON valide (pas de markdown, pas de texte autour).`;

    const userPrompt = `# TARGET
Nom: ${target.name}
Description: ${target.description || 'N/A'}
Âge: ${target.age_range || 'N/A'}
Démographie: ${JSON.stringify(target.demographics || {})}
Psychographie: ${JSON.stringify(target.psychographics || {})}
KPIs: ${JSON.stringify(target.kpis || {})}
Converged Data: ${JSON.stringify(target.converged_data || {})}

# MAPPING CxC
${mapping ? `
Connection: ${mapping.connection || 'N/A'}
Context: ${mapping.context || 'N/A'}
Content: ${mapping.content || 'N/A'}
Recommended Atoms: ${mapping.recommended_atoms?.join(', ') || 'N/A'}
Priority: ${mapping.priority || 'N/A'}
` : 'Pas de mapping disponible'}

# ASSETS DISPONIBLES
${assets?.map(a => `
- ID: ${a.id}
  Titre: ${a.title}
  Type: ${a.content_type || 'N/A'}
  Atomes détectés: ${a.detected_atoms?.join(', ') || 'Aucun'}
  Tags: ${a.tags?.join(', ') || 'Aucun'}
  Style visuel: ${a.visual_style || 'N/A'}
  Éléments de marque: ${a.brand_elements?.join(', ') || 'Aucun'}
  Résumé: ${a.ai_summary || 'N/A'}
`).join('\n') || 'Aucun asset disponible'}

# ATOMES CRÉATIFS DISPONIBLES
${atoms?.map(a => `
- ID: ${a.id}
  Nom: ${a.name}
  Type: ${a.type}
  Description: ${a.description || 'N/A'}
  Tags: ${a.tags?.join(', ') || 'Aucun'}
`).join('\n') || 'Aucun atome disponible'}

# HEADLINES DISPONIBLES
${headlines?.map(h => `
- ID: ${h.id}
  Texte: "${h.text}"
  Taille: ${h.font_size}px
  Poids: ${h.font_weight}
  Couleur: ${h.color}
`).join('\n') || 'Aucune headline disponible'}

# PLATEFORME CIBLE
${platform}

# TÂCHE
Sélectionne entre 2 et 4 assets, entre 3 et 6 atomes créatifs, et 1-2 headlines qui créeront la composition la plus performante pour cette target sur ${platform}.

Réponds avec un objet JSON exactement dans ce format:
{
  "recommended_assets": ["asset_id_1", "asset_id_2"],
  "recommended_atoms": ["atom_id_1", "atom_id_2", "atom_id_3"],
  "recommended_headlines": ["headline_id_1"],
  "composition_strategy": "Explication de la stratégie créative (2-3 phrases)",
  "platform_optimization": "Comment cette composition est optimisée pour ${platform} (2-3 phrases)",
  "expected_impact": "Impact attendu sur les KPIs de la target (2-3 phrases)",
  "confidence_score": 85
}`;

    console.log('Calling Lovable AI...');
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
        temperature: 0.7,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      return new Response(
        JSON.stringify({ error: 'AI analysis failed', details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    console.log('AI response received');
    
    const content = aiData.choices?.[0]?.message?.content;
    if (!content) {
      console.error('No content in AI response');
      return new Response(
        JSON.stringify({ error: 'No content in AI response' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse the JSON from AI response
    let recommendations;
    try {
      // Remove markdown code blocks if present
      const cleanedContent = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      recommendations = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error('Failed to parse AI response:', content);
      return new Response(
        JSON.stringify({ error: 'Failed to parse AI recommendations', raw: content }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate and enrich recommendations with full asset/atom/headline data
    const enrichedAssets = recommendations.recommended_assets
      .map((id: string) => assets?.find(a => a.id === id))
      .filter(Boolean);

    const enrichedAtoms = recommendations.recommended_atoms
      .map((id: string) => atoms?.find(a => a.id === id))
      .filter(Boolean);

    const enrichedHeadlines = (recommendations.recommended_headlines || [])
      .map((id: string) => headlines?.find(h => h.id === id))
      .filter(Boolean);

    const result = {
      target: {
        id: target.id,
        name: target.name,
      },
      platform,
      recommendations: {
        ...recommendations,
        assets: enrichedAssets,
        atoms: enrichedAtoms,
        headlines: enrichedHeadlines,
      },
    };

    console.log('Returning recommendations');
    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-creative function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
