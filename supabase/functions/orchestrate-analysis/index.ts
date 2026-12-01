import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};



type OrchestrateRequest = {
  creative_id?: string;
  force_restart?: boolean;
  skip_eye_tracking?: boolean;
  skip_emotional_analysis?: boolean;
};

const nowIso = () => new Date().toISOString();

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const caller = await requireUser(req, corsHeaders);
  if (caller instanceof Response) return caller;

  try {
    const { creative_id, force_restart = false, skip_eye_tracking = false, skip_emotional_analysis = false } = (await req.json()) as OrchestrateRequest;

    if (!creative_id) {
      return new Response(JSON.stringify({ error: "creative_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error("Backend is not configured (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey) as any;

    console.log(`🎯 Orchestrateur pipeline pour creative_id: ${creative_id}`);

    // 1) If there's already a running execution, either return it or (if forced) mark it failed and restart.
    const { data: runningExecutions, error: runningError } = await supabase
      .from("analysis_executions")
      .select("id, step, started_at, status")
      .eq("creative_id", creative_id)
      .in("status", ["pending", "running"])
      .order("started_at", { ascending: false })
      .limit(1);

    if (runningError) {
      console.error("❌ Error checking existing executions:", runningError);
      throw new Error("Failed to check execution status");
    }

    let running = runningExecutions?.[0];

    // Auto-unblock stale executions (prevents infinite "loading")
    if (running && !force_restart) {
      const startedAtMs = running.started_at ? new Date(running.started_at).getTime() : 0;
      const ageMs = startedAtMs ? Date.now() - startedAtMs : 0;
      const STALE_MS = 20 * 60 * 1000; // 20 minutes

      if (startedAtMs && ageMs > STALE_MS) {
        console.warn("⏳ Exécution stale détectée, auto-fail:", running.id);
        const { error: staleFailError } = await supabase
          .from("analysis_executions")
          .update({
            status: "failed",
            step: null,
            failed_at: nowIso(),
            updated_at: nowIso(),
            error_message: "Stale execution auto-unblocked",
          })
          .eq("id", running.id);

        if (staleFailError) {
          console.warn("⚠️ Could not mark stale execution as failed:", staleFailError);
        }

        running = null;
      }
    }

    if (running && !force_restart) {
      console.log("⚠️ Exécution déjà en cours détectée:", running.id);
      return new Response(
        JSON.stringify({
          status: "already_running",
          execution_id: running.id,
          current_step: running.step,
          started_at: running.started_at,
          message:
            "Une analyse est déjà en cours pour cette création. Utilisez force_restart=true pour relancer.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (running && force_restart) {
      console.log("🔁 Force restart demandé, marquage des exécutions en cours comme échouées…");
      const { error: failRunningError } = await supabase
        .from("analysis_executions")
        .update({
          status: "failed",
          step: null,
          failed_at: nowIso(),
          updated_at: nowIso(),
          error_message: "Force restart requested by user",
        })
        .eq("creative_id", creative_id)
        .in("status", ["pending", "running"]);

      if (failRunningError) {
        console.warn("⚠️ Could not mark running executions as failed:", failRunningError);
      }
    }

    // Cleanup previous failed executions for this creative (keeps table tidy)
    const { error: cleanupError } = await supabase
      .from("analysis_executions")
      .delete()
      .eq("creative_id", creative_id)
      .in("status", ["failed"]);
    if (cleanupError) {
      console.warn("⚠️ Cleanup failed executions warning:", cleanupError);
    }

    // 2) Create a new execution row
    const { data: newExecution, error: createError } = await supabase
      .from("analysis_executions")
      .insert({
        creative_id,
        execution_type: "full-pipeline",
        status: "running",
        step: "eye-tracking",
        started_at: nowIso(),
        updated_at: nowIso(),
      })
      .select()
      .single();

    if (createError || !newExecution) {
      console.error("❌ Error creating execution:", createError);
      throw new Error("Failed to create execution record");
    }

    console.log("✅ Nouvelle exécution créée:", newExecution.id);

    // 3) Run pipeline in background to avoid client timeouts
    const task = runPipeline({
      supabase,
      creative_id,
      execution_id: newExecution.id,
      skip_eye_tracking,
      skip_emotional_analysis,
    });

    // EdgeRuntime is available in production. If not, we still run without blocking the response.
    try {
      (globalThis as any)?.EdgeRuntime?.waitUntil?.(task);
    } catch {
      // Ignore if EdgeRuntime isn't available in some environments.
    }

    return new Response(
      JSON.stringify({
        status: "started",
        execution_id: newExecution.id,
        creative_id,
        message: "Analyse en cours",
      }),
      { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("💥 Erreur orchestrateur:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        step: "orchestrator",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function runPipeline({
  supabase,
  creative_id,
  execution_id,
  skip_eye_tracking = false,
  skip_emotional_analysis = false,
}: {
  supabase: any;
  creative_id: string;
  execution_id: string;
  skip_eye_tracking?: boolean;
  skip_emotional_analysis?: boolean;
}) {
  const updateExecution = async (patch: Record<string, any>) => {
    const { error } = await supabase
      .from("analysis_executions")
      .update({ ...patch, updated_at: nowIso() })
      .eq("id", execution_id);

    if (error) {
      console.error("❌ Failed to update analysis_executions:", error);
    }
  };

  const failExecution = async (msg: string) => {
    console.error("❌ PIPELINE FAILED:", msg);
    await updateExecution({
      status: "failed",
      step: null,
      failed_at: nowIso(),
      error_message: msg,
    });
  };

  try {
    // Fetch creative
    const { data: creative, error: creativeError } = await supabase
      .from("creatives")
      .select("*")
      .eq("id", creative_id)
      .single();

    if (creativeError || !creative) {
      await failExecution("Creative not found");
      return;
    }

    const isVideo =
      creative.file_type?.includes("video") ||
      creative.file_url?.includes("youtube.com") ||
      creative.file_url?.includes("youtu.be");

    // ===================== STEP 1/4: EYE-TRACKING =====================
    let eyeTrackingResult: any = null;

    // Check if we should skip eye-tracking (already exists)
    const existingEyeTracking = (creative.ai_analysis as any)?.eye_tracking;
    const shouldSkipEyeTracking = skip_eye_tracking && existingEyeTracking;

    if (shouldSkipEyeTracking) {
      console.log("⏭️ ÉTAPE 1/4: Eye-tracking IGNORÉ (déjà existant)");
      eyeTrackingResult = { type: "static", analysis: existingEyeTracking };
      await updateExecution({ step: "emotional-analysis" });
    } else {
      console.log("📊 ÉTAPE 1/4: Démarrage Eye-Tracking analysis...");

      try {
        if (isVideo) {
          console.log("🎬 Analyse vidéo détectée - calling analyze-video...");

          const { error: videoInvokeError } = await supabase.functions.invoke("analyze-video", {
            body: {
              creative_id,
              video_url: creative.file_url,
            },
          });

          if (videoInvokeError) {
            throw new Error(`Video analysis failed: ${videoInvokeError.message}`);
          }

          const { data: videoData, error: videoDataError } = await supabase
            .from("video_analysis")
            .select("*")
            .eq("creative_id", creative_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

          if (videoDataError || !videoData) {
            throw new Error("Failed to retrieve video analysis data");
          }

          eyeTrackingResult = { type: "video", analysis: videoData };
          console.log("✅ Analyse vidéo complétée:", videoData.id);
        } else {
          console.log("🖼️ Image statique détectée - calling analyze-eye-tracking...");

          const { data: eyeResult, error: eyeError } = await supabase.functions.invoke(
            "analyze-eye-tracking",
            {
              body: {
                imageUrl: creative.file_url,
                frameIndex: 0,
              },
            }
          );

          if (eyeError) {
            throw new Error(`Eye-tracking failed: ${eyeError.message}`);
          }

          eyeTrackingResult = {
            type: "static",
            analysis: (eyeResult as any)?.analysis,
          };

          console.log("✅ Eye-tracking image complété");
        }

      await updateExecution({
        eye_tracking_result: eyeTrackingResult,
        step: "emotional-analysis",
      });

      // Save eye tracking to creative's ai_analysis
      const { data: currentCreative } = await supabase
        .from("creatives")
        .select("ai_analysis")
        .eq("id", creative_id)
        .single();

      const existingAnalysis = (currentCreative as any)?.ai_analysis || {};
      const eyeTrackingData = eyeTrackingResult?.analysis || eyeTrackingResult;
      
      console.log("📊 Saving eye tracking data, has analysis key:", !!eyeTrackingResult?.analysis);
      
      const { error: saveEyeError } = await supabase
        .from("creatives")
        .update({
          ai_analysis: {
            ...existingAnalysis,
            eye_tracking: eyeTrackingData,
          },
        })
        .eq("id", creative_id);

      if (saveEyeError) {
        console.error("⚠️ Failed to save eye tracking to creative:", saveEyeError);
      } else {
        // Verify the save worked
        const { data: verifyData } = await supabase
          .from("creatives")
          .select("ai_analysis")
          .eq("id", creative_id)
          .single();
        
        const saved = !!(verifyData as any)?.ai_analysis?.eye_tracking;
        if (saved) {
          console.log("✅ Eye-tracking sauvegardé dans ai_analysis (confirmed)");
        } else {
          console.error("⚠️ Eye tracking save returned but data not confirmed in DB");
        }
      }

      console.log("✅ ÉTAPE 1/4 COMPLÉTÉE: Eye-Tracking stocké");
      } catch (e: any) {
        await failExecution(`Eye-tracking failed: ${e?.message || String(e)}`);
        return;
      }
    } // End of skip_eye_tracking check

    // ===================== STEP 2/4: EMOTIONAL ANALYSIS =====================
    if (skip_emotional_analysis) {
      console.log("⏭️ ÉTAPE 2/4: Analyse émotionnelle IGNORÉE (déjà effectuée par analyze-creative)");
      await updateExecution({ step: "scoring" });
    } else {
      console.log("🧠 ÉTAPE 2/4: Démarrage Analyse Émotionnelle vs Cibles...");

      // Use only 2 platforms for speed - TikTok excluded for images (per memory)
      const platformsToAnalyze = isVideo ? ["meta", "tiktok"] : ["meta", "youtube"];
      console.log(`📋 Plateformes à analyser: ${platformsToAnalyze.join(", ")}`);

      let emotionalSucceeded = false;
      try {
        const { data: emotionalResult, error: emotionalError } = await supabase.functions.invoke(
          "analyze-creative",
          {
            body: {
              creative_id,
              file_url: creative.file_url,
              platforms: platformsToAnalyze,
              ai_suggest_platforms: true,
              ai_suggest_targets: true,
              youtube_link: creative.file_type === "video/youtube" ? creative.file_url : null,
            },
          }
        );

        if (emotionalError) {
          console.warn("⚠️ Analyse émotionnelle échouée (non-bloquant):", emotionalError.message);
        } else {
          emotionalSucceeded = true;
          await updateExecution({
            emotional_analysis_result: emotionalResult,
          });
          console.log("✅ ÉTAPE 2/4 COMPLÉTÉE: Analyse émotionnelle terminée");
        }
      } catch (e: any) {
        // Non-blocking - log warning and continue to resonance
        console.warn("⚠️ ÉTAPE 2 WARNING (non-bloquant):", e?.message || String(e));
      }

      // Update step regardless of success to continue pipeline
      await updateExecution({ step: "scoring" });
      if (!emotionalSucceeded) {
        console.log("⚠️ Étape 2 ignorée, continuation vers résonance...");
      }
    }

    // ===================== STEP 3/4: DYNAMIC RESONANCE =====================
    console.log("🎯 ÉTAPE 3/4: Démarrage Analyse de Résonance Dynamique...");

    try {
      const { data: targets, error: targetsError } = await supabase
        .from("targets")
        .select("id")
        .eq("status", "active");

      if (targetsError) {
        console.warn("⚠️ Impossible de récupérer les targets:", targetsError);
      }

      const targetIds = (targets || []).map((t: any) => t.id).filter(Boolean);

      if (targetIds.length === 0) {
        console.log("⚠️ Aucun target actif trouvé, étape resonance ignorée");
      } else {
        const { data: resonanceResult, error: resonanceError } = await supabase.functions.invoke(
          "dynamic-resonance",
          {
            body: {
              creative_id,
              target_ids: targetIds,
            },
          }
        );

        if (resonanceError) {
          console.warn("⚠️ Resonance analysis failed (non-blocking):", resonanceError.message);
        } else {
          // IMPORTANT: re-fetch current ai_analysis to avoid overwriting eye_tracking saved in step 1
          const { data: currentCreative } = await supabase
            .from("creatives")
            .select("ai_analysis")
            .eq("id", creative_id)
            .single();

          const existingAnalysis = (currentCreative as any)?.ai_analysis || {};

          const normalizeScore = (v: unknown) => {
            const n = typeof v === "number" ? v : Number(v);
            if (!Number.isFinite(n)) return 0;
            return n < 2 ? n * 100 : n;
          };

          // Normalize resonance result (handles 0-1 decimals like 0.5 → 50)
          const normalizedResonanceResult = (() => {
            const r: any = resonanceResult || {};
            if (!Array.isArray(r.analise_comparativa)) return r;

            return {
              ...r,
              analise_comparativa: r.analise_comparativa.map((m: any) => {
                const normalizeDetail = (d: any) =>
                  d
                    ? {
                        ...d,
                        score: Math.round(normalizeScore(d.score)),
                      }
                    : d;

                return {
                  ...m,
                  match_score: Math.round(normalizeScore(m.match_score)),
                  detalhamento_match: m.detalhamento_match
                    ? {
                        ...m.detalhamento_match,
                        visual_fit: normalizeDetail(m.detalhamento_match.visual_fit),
                        semantic_fit: normalizeDetail(m.detalhamento_match.semantic_fit),
                        psych_fit: normalizeDetail(m.detalhamento_match.psych_fit),
                        accessibility_fit: normalizeDetail(m.detalhamento_match.accessibility_fit),
                      }
                    : m.detalhamento_match,
                };
              }),
            };
          })();

          const { error: updateCreativeError } = await supabase
            .from("creatives")
            .update({
              ai_analysis: {
                ...existingAnalysis,
                resonance: normalizedResonanceResult,
              },
            }).eq("id", creative_id);


          if (updateCreativeError) {
            console.warn("⚠️ Failed to store resonance results:", updateCreativeError);
          } else {
            console.log("✅ Résultats de résonance stockés");
          }
        }
      }

      await updateExecution({ step: "scoring" });
      console.log("✅ ÉTAPE 3/4 COMPLÉTÉE: Analyse de résonance terminée");
    } catch (e) {
      console.warn("⚠️ ÉTAPE 3 WARNING (non-bloquant):", e);
      await updateExecution({ step: "scoring" });
    }

    // ===================== STEP 4/4: INSIGHTS =====================
    console.log("💡 ÉTAPE 4/4: Génération des Insights IA...");

    try {
      const { data: updatedCreative, error: updatedError } = await supabase
        .from("creatives")
        .select("*")
        .eq("id", creative_id)
        .single();

      if (updatedError || !updatedCreative) {
        throw new Error("Failed to fetch updated creative");
      }

      const { data: targets } = await supabase
        .from("targets")
        .select("*")
        .eq("status", "active");

      const { data: insightsResult, error: insightsError } = await supabase.functions.invoke(
        "generate-insights",
        {
          body: {
            creative_id,
            creative_data: updatedCreative,
            targets: targets || [],
            analysis_data: {
              eye_tracking: eyeTrackingResult,
              resonance: (updatedCreative as any).ai_analysis?.resonance,
            },
          },
        }
      );

      if (insightsError) {
        console.warn("⚠️ Insights generation failed (non-blocking):", insightsError.message);
      } else {
        const existingAnalysis = (updatedCreative as any).ai_analysis || {};
        const { error: updateInsightsError } = await supabase
          .from("creatives")
          .update({
            ai_analysis: {
              ...existingAnalysis,
              insights: insightsResult,
            },
          })
          .eq("id", creative_id);

        if (updateInsightsError) {
          console.warn("⚠️ Failed to store insights:", updateInsightsError);
        } else {
          console.log("✅ Insights générés et stockés");
        }
      }

      await updateExecution({
        step: null,
        status: "completed",
        completed_at: nowIso(),
      });

      console.log("✅ ÉTAPE 4/4 COMPLÉTÉE: Insights générés");
      console.log("🎉 PIPELINE COMPLET: Toutes les étapes réussies");
    } catch (e) {
      console.warn("⚠️ ÉTAPE 4 WARNING (non-bloquant):", e);

      await updateExecution({
        step: null,
        status: "completed",
        completed_at: nowIso(),
      });
    }
  } catch (e: any) {
    await supabase
      .from("analysis_executions")
      .update({
        status: "failed",
        step: null,
        failed_at: nowIso(),
        updated_at: nowIso(),
        error_message: e?.message || String(e),
      })
      .eq("id", execution_id);

    console.error("💥 Pipeline unexpected error:", e);
  }
}
