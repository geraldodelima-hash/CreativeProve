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
    const { file_url, file_type, file_name } = await req.json();
    const GOOGLE_API_KEY = Deno.env.get('GOOGLE_AI_STUDIO_API_KEY');

    if (!GOOGLE_API_KEY) {
      throw new Error('Google AI Studio API key not configured');
    }

    const systemPrompt = `You are an expert digital asset analyst for a DAM (Digital Asset Management) system. 

Your task is to analyze the asset and identify EXACTLY what type of creative element it is.

CONTENT TYPES (choose ONE that best fits):
- "headline" - Main title or headline text
- "subheadline" - Secondary title or tagline
- "body_copy" - Paragraph text, description, or article
- "cta_button" - Call-to-action button or text
- "logo" - Brand logo or brand mark
- "product_photo" - Product image or packshot
- "lifestyle_photo" - People using products, lifestyle imagery
- "background_image" - Background visual, texture, or pattern
- "icon" - Small graphic icon or symbol
- "illustration" - Custom illustration or graphic
- "infographic" - Data visualization or infographic
- "social_post" - Social media post design
- "banner" - Web banner or display ad
- "video_thumbnail" - Video cover or thumbnail
- "testimonial" - Customer review or testimonial
- "price_tag" - Pricing information
- "badge" - Award, certification, or badge
- "other" - If none of the above fit

DETECTED ELEMENTS - Identify ALL present in the asset:
- Text elements (headlines, body copy, CTAs)
- Visual elements (photos, illustrations, icons)
- Brand elements (logos, colors, fonts)
- Interactive elements (buttons, forms)
- Data elements (prices, stats, testimonials)

Return ONLY a JSON object with this structure:
{
  "title": "Descriptive title (max 60 chars)",
  "content_type": "one of the types above",
  "tags": ["tag1", "tag2", "tag3", ...],
  "summary": "Brief description of what this asset is and what it shows (max 150 words)",
  "atoms": ["Social Proof", "CTA", "Brand Cue", "Emotional Appeal", etc.],
  "detected_elements": {
    "has_text": true/false,
    "has_headline": true/false,
    "has_cta": true/false,
    "has_product": true/false,
    "has_people": true/false,
    "has_logo": true/false,
    "dominant_colors": ["color1", "color2"],
    "visual_style": "modern/classic/minimal/bold/elegant/playful"
  },
  "brand_elements": ["logo", "brand colors", "typography", etc.],
  "suggested_usage": {
    "channels": ["Instagram", "Facebook", "Website", "Email", etc.],
    "contexts": ["awareness", "consideration", "conversion"],
    "best_for": "Brief description of ideal use case"
  }
}`;

    const userPrompt = `Analyze this asset in detail:

File name: ${file_name}
File type: ${file_type}
File URL: ${file_url}

IMPORTANT: 
1. Look at the file name and type to understand what this asset likely is
2. Determine the PRIMARY purpose of this asset (is it a headline? a product photo? a logo? etc.)
3. Identify ALL elements present in the asset
4. Be specific and accurate in your content_type classification

Provide complete analysis in JSON format.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${GOOGLE_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `${systemPrompt}\n\n${userPrompt}`
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      throw new Error('No content in AI response');
    }

    let analysisResult;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0]);
      } else {
        analysisResult = JSON.parse(content);
      }
    } catch (e) {
      console.error('Failed to parse AI response:', content);
      analysisResult = {
        title: file_name,
        content_type: 'other',
        tags: ['untagged'],
        summary: 'Analysis failed to parse',
        atoms: [],
        detected_elements: {},
        brand_elements: [],
        suggested_usage: { channels: [], contexts: [], best_for: '' }
      };
    }

    return new Response(
      JSON.stringify(analysisResult),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Asset analysis error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        title: 'Untitled Asset',
        content_type: 'other',
        tags: [],
        summary: 'Failed to analyze asset',
        atoms: [],
        detected_elements: {},
        brand_elements: [],
        suggested_usage: { channels: [], contexts: [], best_for: '' }
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});