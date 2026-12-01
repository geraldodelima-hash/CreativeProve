import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Lightbulb, ClipboardCheck, Users, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PlatformChecklist } from './PlatformChecklist';
import { useEyeTrackingCache } from '@/hooks/useEyeTrackingCache';
import { RecommendationsPanel } from './eyetracking/RecommendationsPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { DynamicResonanceResults } from './DynamicResonanceResults';
import { AIInsightsPanel } from './scoring/AIInsightsPanel';
import { supabase } from '@/integrations/supabase/client';

interface ScoreBreakdown {
  emotional_fit?: { score: number; reason: string; max?: number };
  style_platform_fit?: { score: number; reason: string; max?: number };
  message_tone?: { score: number; reason: string; max?: number };
  clarity_readability?: { score: number; reason: string; max?: number };
  brand_consistency?: { score: number; reason: string; max?: number };
  predicted_performance?: { score: number; reason: string; max?: number };
  total?: number;
}

interface AIAnalysis {
  scoring_version?: string;
  objective?: 'awareness' | 'conversion' | 'brandformance';
  objective_confidence?: number;
  confidence_index?: number;
  sub_scores?: {
    readability_ratio?: number;
    visual_competition_index?: number;
    emotional_alignment_index?: number;
  };
  scores?: {
    attention?: number;
    clarity?: number;
    emotion?: number;
    coherence?: number;
    impact?: number;
  };
  dominant_emotion?: string;
  strategic_insight?: string;
  cultural_context?: string;
}

interface PlatformAnalysis {
  score_breakdown: ScoreBreakdown;
  overall_score?: number;
  analytical_summary?: string;
  recommendations?: string[];
  strategic_interpretation?: string;
  verdict?: string;
  suggested_platforms?: string[];
  suggested_targets?: Array<{
    target_id: string;
    target_name: string;
    affinity_score: number;
    reason: string;
  }>;
}

interface Creative {
  id?: string;
  title: string;
  file_url?: string;
  overall_score: number | null;
  score_breakdown: ScoreBreakdown | null;
  analytical_summary: string | null;
  recommendations: string[] | null;
  strategic_interpretation: string | null;
  verdict: string | null;
  suggested_platforms: string[] | null;
  suggested_targets: Array<{
    target_id: string;
    target_name: string;
    affinity_score: number;
    reason: string;
  }> | null;
  platform_analyses?: Record<string, PlatformAnalysis> | null;
  ai_analysis?: any;
  best_practices_score?: number | null;
  format?: string | null;
  ratio?: string | null;
  channel?: string | null;
  context?: string | null;
  duration?: number | null;
  file_type?: string;
  brand_elements?: string[];
  visual_style?: string;
  detected_elements?: any;
}

interface AnalysisDetailModalProps {
  creative: Creative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PLATFORM_LABELS: Record<string, string> = {
  meta: 'Meta',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  display: 'Display',
  snapchat: 'Snapchat',
  twitter: 'Twitter/X',
};

export function AnalysisDetailModal({ creative, open, onOpenChange }: AnalysisDetailModalProps) {
  const [activeTab, setActiveTab] = useState<string>('resonance');
  const [resonanceResults, setResonanceResults] = useState<any>(null);
  const [resonanceLoading, setResonanceLoading] = useState(false);
  const [resonanceAnalyzed, setResonanceAnalyzed] = useState(false);
  const [freshCreative, setFreshCreative] = useState<Creative | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [eyeTrackingFallback, setEyeTrackingFallback] = useState<any | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedForCreativeRef = useRef<string | null>(null);

  const { getAnalysis } = useEyeTrackingCache();
  const resolvedCreative = freshCreative || creative;
  const cachedEyeTracking = creative?.file_url ? getAnalysis(creative.id || creative.file_url) : null;
  const persistedEyeTracking =
    (resolvedCreative as any)?.ai_analysis?.eye_tracking ||
    eyeTrackingFallback ||
    null;
  const eyeTrackingData = cachedEyeTracking || persistedEyeTracking;
  // Reset all state when creative changes
  useEffect(() => {
    setActiveTab('resonance');
    setResonanceResults(null);
    setResonanceLoading(false);
    setResonanceAnalyzed(false);
    setFreshCreative(null);
    setPipelineError(null);
    setEyeTrackingFallback(null);
    startedForCreativeRef.current = null;
  }, [creative?.id]);

  const clearPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const getAiAnalysis = (c: Creative | null | undefined) => (c as any)?.ai_analysis;

  const hasResonance = (c: Creative | null | undefined) => {
    const ai = getAiAnalysis(c);
    return Boolean(ai?.resonance_results || ai?.resonance);
  };

  const hasInsights = (c: Creative | null | undefined) => {
    const ai = getAiAnalysis(c);
    return Boolean(ai?.insights || ai?.generated_insights);
  };

  const fetchFreshCreative = async () => {
    if (!creative?.id) return;

    const { data, error } = await supabase
      .from('creatives')
      .select('*')
      .eq('id', creative.id)
      .single();

    if (!error && data) {
      const freshData = data as unknown as Creative;
      setFreshCreative(freshData);

      // Load persisted resonance results from ai_analysis.resonance or ai_analysis.resonance_results
      const aiAnalysis = (data as any).ai_analysis;
      if (aiAnalysis?.resonance_results) {
        setResonanceResults(aiAnalysis.resonance_results);
        setResonanceAnalyzed(true);
      } else if (aiAnalysis?.resonance) {
        setResonanceResults(aiAnalysis.resonance);
        setResonanceAnalyzed(true);
      } else {
        setResonanceResults(null);
        setResonanceAnalyzed(false);
      }

      // Fallback: some older pipeline runs saved eye tracking only in executions
      if (!aiAnalysis?.eye_tracking) {
        const { data: execData } = await supabase
          .from('analysis_executions')
          .select('eye_tracking_result')
          .eq('creative_id', creative.id)
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const et = (execData as any)?.eye_tracking_result;
        setEyeTrackingFallback(et ? (et.analysis ?? et) : null);
      } else {
        setEyeTrackingFallback(null);
      }
    } else {
      setFreshCreative(creative);

      const aiAnalysis = (creative as any).ai_analysis;
      if (aiAnalysis?.resonance_results) {
        setResonanceResults(aiAnalysis.resonance_results);
        setResonanceAnalyzed(true);
      } else if (aiAnalysis?.resonance) {
        setResonanceResults(aiAnalysis.resonance);
        setResonanceAnalyzed(true);
      } else {
        setResonanceResults(null);
        setResonanceAnalyzed(false);
      }

      // Fallback: some older pipeline runs saved eye tracking only in executions
      if (!aiAnalysis?.eye_tracking && creative.id) {
        const { data: execData } = await supabase
          .from('analysis_executions')
          .select('eye_tracking_result')
          .eq('creative_id', creative.id)
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const et = (execData as any)?.eye_tracking_result;
        setEyeTrackingFallback(et ? (et.analysis ?? et) : null);
      } else {
        setEyeTrackingFallback(null);
      }
    }

    setActiveTab('resonance');
  };

  const startPollingExecution = (executionId: string) => {
    clearPolling();

    pollRef.current = setInterval(async () => {
      // Prefer executions table, but it can be blocked by backend access rules.
      const { data: execData } = await supabase
        .from('analysis_executions')
        .select('status, step, error_message')
        .eq('id', executionId)
        .maybeSingle();

      if (execData?.status === 'completed') {
        clearPolling();
        setResonanceLoading(false);
        setPipelineError(null);
        await fetchFreshCreative();
        toast.success('Análise completa concluída');
        return;
      }

      if (execData?.status === 'failed') {
        clearPolling();
        setResonanceLoading(false);
        setPipelineError(execData.error_message || 'Falha na análise');
        toast.error('Erro na análise completa', {
          description: execData.error_message || undefined,
        });
        return;
      }

      // Fallback: check the creative itself for persisted results
      if (creative?.id) {
        const { data: creativeRow } = await supabase
          .from('creatives')
          .select('ai_analysis')
          .eq('id', creative.id)
          .maybeSingle();

        const ai = (creativeRow as any)?.ai_analysis;
        const ready = Boolean(ai?.resonance || ai?.resonance_results || ai?.insights || ai?.generated_insights);
        if (ready) {
          clearPolling();
          setResonanceLoading(false);
          setPipelineError(null);
          await fetchFreshCreative();
          toast.success('Análise completa concluída');
        }
      }
    }, 3000);
  };

  const ensureFullAnalysisAvailable = async (forceRestart = false) => {
    if (!creative?.id) return;

    const sourceCreative = freshCreative || creative;
    const needsPipeline = !hasResonance(sourceCreative) || !hasInsights(sourceCreative);
    if (!needsPipeline) return;

    if (!forceRestart && startedForCreativeRef.current === creative.id) return;
    startedForCreativeRef.current = creative.id;

    setPipelineError(null);
    setResonanceLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('orchestrate-analysis', {
        body: {
          creative_id: creative.id,
          force_restart: forceRestart,
        },
      });

      if (error) throw error;

      if (data?.status === 'already_running' && data?.execution_id) {
        startPollingExecution(data.execution_id);
        return;
      }

      if (data?.status === 'started' && data?.execution_id) {
        startPollingExecution(data.execution_id);
        return;
      }

      // Backward compatible: older orchestrator returned only when completed
      setResonanceLoading(false);
      await fetchFreshCreative();
    } catch (err: any) {
      console.error('Error ensuring full analysis:', err);
      setResonanceLoading(false);
      setPipelineError(err?.message || 'Erro ao iniciar análise');
    }
  };

  // Fetch fresh creative data from DB when modal opens
  useEffect(() => {
    if (!open) {
      clearPolling();
      setResonanceLoading(false);
      setPipelineError(null);
      startedForCreativeRef.current = null;
      return;
    }

    if (open && creative?.id) {
      fetchFreshCreative();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, creative?.id]);

  // Auto-run full pipeline if resonance/insights are missing
  useEffect(() => {
    if (!open || !creative?.id) return;
    ensureFullAnalysisAvailable(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, creative?.id, freshCreative?.ai_analysis]);

  if (!creative) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl w-[95vw] h-[95vh] p-0 gap-0 bg-background overflow-hidden flex flex-col">
        <div className="flex flex-col h-full overflow-hidden">
          <DialogHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-4 border-b border-border/50 flex-shrink-0">
            <DialogTitle className="text-xl sm:text-2xl font-bold truncate">{creative.title}</DialogTitle>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <TabsList className="w-full justify-start border-b bg-transparent h-12 sm:h-14 rounded-none px-3 sm:px-6 flex-shrink-0 overflow-x-auto">
              <TabsTrigger 
                value="resonance" 
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none text-xs sm:text-sm whitespace-nowrap"
              >
                <Users className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                Resonance
              </TabsTrigger>
              <TabsTrigger 
                value="insights" 
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none text-xs sm:text-sm whitespace-nowrap"
              >
                <Lightbulb className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                Insights
              </TabsTrigger>
              <TabsTrigger 
                value="checklist" 
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none text-xs sm:text-sm whitespace-nowrap"
              >
                <ClipboardCheck className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                Checklist
              </TabsTrigger>
            </TabsList>

            {/* Tab Resonance */}
            <TabsContent value="resonance" className="flex-1 m-0 data-[state=active]:animate-fade-in overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-6 space-y-4">
                  {(!resonanceAnalyzed || resonanceLoading || pipelineError) && (
                    <Card className="p-6 text-center space-y-4 bg-muted/30">
                      {resonanceLoading ? (
                        <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin" />
                      ) : (
                        <Users className="h-16 w-16 mx-auto text-muted-foreground/50" />
                      )}
                      <div>
                        <h3 className="font-semibold mb-2">
                          {resonanceLoading
                            ? 'Gerando análise completa...'
                            : pipelineError
                              ? 'Não foi possível gerar a análise automaticamente'
                              : 'Análise em processamento'}
                        </h3>
                        <p className="text-sm text-muted-foreground mb-4">
                          {pipelineError
                            ? pipelineError
                            : 'A ressonância e os insights são gerados automaticamente quando você abre a análise completa.'}
                        </p>

                        {pipelineError && (
                          <Button
                            onClick={() => ensureFullAnalysisAvailable(true)}
                            variant="outline"
                          >
                            Tentar novamente
                          </Button>
                        )}

                        {resonanceLoading && !pipelineError && (
                          <Button
                            onClick={() => ensureFullAnalysisAvailable(true)}
                            variant="outline"
                          >
                            Forçar reinício
                          </Button>
                        )}
                      </div>
                    </Card>
                  )}

                  <DynamicResonanceResults 
                    results={resonanceResults} 
                    isLoading={resonanceLoading}
                    onAverageScoreCalculated={async (avgScore) => {
                      // Save average score to database
                      if (creative.id && avgScore > 0) {
                        const currentAiAnalysis = (freshCreative || creative).ai_analysis || {};
                        await supabase
                          .from('creatives')
                          .update({
                            ai_analysis: {
                              ...currentAiAnalysis,
                              resonance_average_score: avgScore
                            },
                            overall_score: avgScore
                          })
                          .eq('id', creative.id);
                      }
                    }}
                  />
                </div>
              </ScrollArea>
            </TabsContent>
            {/* Tab Insights */}
            <TabsContent value="insights" className="flex-1 m-0 data-[state=active]:animate-fade-in overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-6 space-y-6">
                  <AIInsightsPanel 
                    creative={freshCreative || creative} 
                    resonanceResults={resonanceResults}
                  />
                  
                  {eyeTrackingData?.recommendations && (
                    <RecommendationsPanel 
                      recommendations={eyeTrackingData.recommendations}
                      metrics={eyeTrackingData.advancedMetrics}
                    />
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Tab Checklist */}
            <TabsContent value="checklist" className="flex-1 m-0 data-[state=active]:animate-fade-in overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-6">
                  <PlatformChecklist 
                    creative={creative}
                    bestPracticesScore={creative.best_practices_score}
                  />
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
