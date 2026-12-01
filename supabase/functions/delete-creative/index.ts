import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Non autorisé' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      throw new Error('Supabase env not configured');
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const serviceClient = createClient(supabaseUrl, serviceRoleKey);

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Session invalide' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { creativeId } = await req.json();
    if (!creativeId) {
      return new Response(JSON.stringify({ error: 'creativeId requis' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: creative, error: creativeError } = await serviceClient
      .from('creatives')
      .select('id, file_url, uploaded_by, title')
      .eq('id', creativeId)
      .maybeSingle();

    if (creativeError) throw creativeError;
    if (!creative) {
      return new Response(JSON.stringify({ success: true, id: creativeId, alreadyDeleted: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: isAdmin, error: roleError } = await serviceClient.rpc('has_role', {
      _user_id: user.id,
      _role: 'admin',
    });

    if (roleError) throw roleError;

    const canDelete = isAdmin || creative.uploaded_by === user.id;
    if (!canDelete) {
      return new Response(JSON.stringify({ error: 'Vous ne pouvez pas supprimer cette création' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await Promise.all([
      serviceClient.from('analysis_executions').delete().eq('creative_id', creativeId),
      serviceClient.from('target_creative_matches').delete().eq('creative_id', creativeId),
      serviceClient.from('creative_adjusted_scores').delete().eq('creative_id', creativeId),
      serviceClient.from('creative_base_scores').delete().eq('creative_id', creativeId),
      serviceClient.from('campaign_objectives').delete().eq('creative_id', creativeId),
      serviceClient.from('smash_feedbacks').delete().eq('creative_id', creativeId),
      serviceClient.from('creative_atom_labels').delete().eq('creative_id', creativeId),
      serviceClient.from('atom_edits').delete().eq('creative_id', creativeId),
      serviceClient.from('visual_similarity').delete().eq('creative_id_1', creativeId),
      serviceClient.from('visual_similarity').delete().eq('creative_id_2', creativeId),
    ]);

    const { data: videoAnalyses } = await serviceClient
      .from('video_analysis')
      .select('id')
      .eq('creative_id', creativeId);

    if (videoAnalyses?.length) {
      const videoAnalysisIds = videoAnalyses.map((item) => item.id);
      await serviceClient.from('video_frames').delete().in('video_analysis_id', videoAnalysisIds);
      await serviceClient.from('video_analysis').delete().eq('creative_id', creativeId);
    }

    const urlParts = creative.file_url.split('/');
    const assetsIndex = urlParts.indexOf('assets');
    if (assetsIndex >= 0) {
      const filePath = urlParts.slice(assetsIndex + 1).join('/');
      if (filePath) {
        const { error: storageError } = await serviceClient.storage.from('assets').remove([filePath]);
        if (storageError) {
          console.error('Storage deletion warning:', storageError);
        }
      }
    }

    const { error: deleteError } = await serviceClient
      .from('creatives')
      .delete()
      .eq('id', creativeId);

    if (deleteError) throw deleteError;

    return new Response(JSON.stringify({ success: true, id: creativeId, title: creative.title }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('delete-creative error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});