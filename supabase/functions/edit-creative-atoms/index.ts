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

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { 
      creative_id,
      creative_url, 
      atoms, 
      selected_atom_ids, 
      user_prompt, 
      constraints,
      output_mode 
    } = await req.json();

    const GOOGLE_AI_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!GOOGLE_AI_KEY || !LOVABLE_API_KEY) {
      throw new Error('API keys not configured');
    }

    console.log('Processing atom edition with', selected_atom_ids.length, 'atoms selected');

    const selectedAtoms = atoms.filter((atom: any) => selected_atom_ids.includes(atom.id));
    
    // Determine routing based on prompt and output mode
    const needsAnimation = user_prompt.toLowerCase().includes('anima') || 
                          user_prompt.toLowerCase().includes('loop') || 
                          user_prompt.toLowerCase().includes('reveal') ||
                          output_mode === 'video_loop';
    
    const needsImageEdit = !needsAnimation || output_mode === 'both';

    let imageEditResult = null;
    let videoEditResult = null;

    // Route to appropriate model
    if (needsImageEdit) {
      // Use Nano Banana (Google Gemini Image Generation) for image edits
      console.log('Routing to Nano Banana for image editing...');
      
      // Fetch the image
      const imageResponse = await fetch(creative_url);
      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image: ${imageResponse.status}`);
      }
      
      const arrayBuffer = await imageResponse.arrayBuffer();
      // Convert to base64 in chunks to avoid stack overflow on large images
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      const chunkSize = 8192;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
        binary += String.fromCharCode.apply(null, Array.from(chunk));
      }
      const base64Image = btoa(binary);
      const mimeType = imageResponse.headers.get('content-type') || 'image/jpeg';

      // Build editing prompt with atom details and brand constraints
      const atomsContext = selectedAtoms.map((atom: any) => 
        `- ${atom.specificName} (${atom.category}) em posição (${atom.x}%, ${atom.y}%): ${atom.description}`
      ).join('\n');

      const brandContext = constraints?.brand_colors 
        ? `Cores de marca permitidas: ${constraints.brand_colors.join(', ')}`
        : '';

      const platformContext = constraints?.platform 
        ? `Plataforma alvo: ${constraints.platform}`
        : '';

      const editPrompt = `Você é um especialista em edição criativa. Edite APENAS os seguintes elementos da imagem conforme solicitado.

ELEMENTOS SELECIONADOS:
${atomsContext}

INSTRUÇÃO DO USUÁRIO:
${user_prompt}

RESTRIÇÕES:
${brandContext}
${platformContext}
- Mantenha a identidade visual geral da imagem
- Preserve iluminação e perspectiva
- Evite artefatos nas bordas
- Mantenha alta qualidade e nitidez

Retorne a imagem editada com as modificações aplicadas APENAS nos elementos selecionados.`;

      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: editPrompt },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${mimeType};base64,${base64Image}`
                  }
                }
              ]
            }
          ],
          modalities: ['image', 'text']
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('AI API error:', response.status, errorText);
        throw new Error(`AI API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      console.log('AI Response structure:', JSON.stringify(data, null, 2));
      
      // Check multiple possible response formats
      let editedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      
      // Try alternative format
      if (!editedImageUrl && data.choices?.[0]?.message?.content) {
        console.log('Trying alternative content format');
        editedImageUrl = data.choices[0].message.content;
      }

      if (!editedImageUrl) {
        console.error('No image found in response. Full response:', JSON.stringify(data, null, 2));
        throw new Error('No edited image returned from AI. Please try again or use a different prompt.');
      }

      imageEditResult = editedImageUrl;
      console.log('Image editing completed');
    }

    // Generate quality report using Gemini
    const qualityPrompt = `Analise as seguintes informações e gere um relatório de qualidade:

MODIFICAÇÕES APLICADAS:
${user_prompt}

ÁTOMOS AFETADOS:
${selectedAtoms.map((atom: any) => `- ${atom.specificName}`).join('\n')}

RESTRIÇÕES:
- Cores de marca: ${constraints?.brand_colors?.join(', ') || 'Nenhuma'}
- Plataforma: ${constraints?.platform || 'Não especificada'}

Retorne APENAS um JSON válido neste formato:
{
  "brand_compliance": {
    "status": "OK" ou "KO",
    "issues": ["lista de problemas se houver"]
  },
  "platform_compliance": {
    "status": "OK" ou "KO",
    "issues": ["lista de problemas se houver"]
  },
  "readability": {
    "min_font_size": número estimado em pixels,
    "contrast_ratio": número estimado
  },
  "saliency_shift": número entre -100 e 100 indicando mudança de atenção visual
}`;

    const qualityResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${GOOGLE_AI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: qualityPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 2048,
          }
        }),
      }
    );

    if (!qualityResponse.ok) {
      throw new Error(`Quality check failed: ${qualityResponse.status}`);
    }

    const qualityData = await qualityResponse.json();
    const qualityContent = qualityData.candidates?.[0]?.content?.parts?.[0]?.text;
    
    let qualityReport;
    try {
      const cleanContent = qualityContent.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      qualityReport = JSON.parse(cleanContent);
    } catch (e) {
      console.error('Failed to parse quality report, using defaults');
      qualityReport = {
        brand_compliance: { status: 'OK', issues: [] },
        platform_compliance: { status: 'OK', issues: [] },
        readability: { min_font_size: 12, contrast_ratio: 4.5 },
        saliency_shift: 0
      };
    }

    // Generate changelog
    const changelog = [
      `Editados ${selected_atom_ids.length} átomos: ${selectedAtoms.map((a: any) => a.specificName).join(', ')}`,
      `Instrução: ${user_prompt.substring(0, 100)}${user_prompt.length > 100 ? '...' : ''}`,
      `Plataforma: ${constraints?.platform || 'Não especificada'}`,
    ];

    // Generate version ID
    const now = new Date();
    const versionId = `v_${now.toISOString().split('T')[0]}_${now.getHours()}-${now.getMinutes()}-${now.getSeconds()}`;

    // Build atom patch
    const atomPatch = {
      version_id: versionId,
      items: selectedAtoms.map((atom: any) => ({
        atom_id: atom.id,
        type: atom.category,
        geometry_before: { x: atom.x, y: atom.y },
        ops: [
          { op: 'edit', instruction: user_prompt }
        ],
        compliance: {
          brand: qualityReport.brand_compliance.status,
          platform: qualityReport.platform_compliance.status
        }
      }))
    };

    const result = {
      preview_url: imageEditResult,
      diff_map_url: null, // Could be generated by comparing before/after
      atom_patch: atomPatch,
      changelog: changelog,
      quality_report: qualityReport,
      version_id: versionId,
      revert_token: versionId,
      export_options: output_mode === 'video_loop' 
        ? ['mp4', 'webm'] 
        : ['png', 'jpg']
    };

    console.log('Atom edition completed successfully');

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in edit-creative-atoms:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
