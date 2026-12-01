import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEyeTrackingCache, EyeTrackingAnalysis } from '@/hooks/useEyeTrackingCache';
import { Heatmap } from './Heatmap';
import { ReadingPathVisualization } from './ReadingPathVisualization';
import { ImageWithOverlay } from './ImageWithOverlay';
import { ScanpathVisualization } from './ScanpathVisualization';
import { MetricsPanel } from './MetricsPanel';
import { AtomsList } from './AtomsList';
import { AdvancedMetrics } from './AdvancedMetrics';
import { RecommendationsPanel } from './RecommendationsPanel';
import { AttentionFlowViz } from './AttentionFlowViz';
import { OverallScore } from './OverallScore';
import { EyeScoringPanel } from './EyeScoringPanel';
import { Loader2, Eye, Route, BarChart3, List, Download, Trash2, History, Brain, Lightbulb, Scan, Target } from 'lucide-react';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

interface EyeTrackingModernProps {
  imageUrl: string;
  creativeId?: string;
}

export const EyeTrackingModern = ({ imageUrl, creativeId }: EyeTrackingModernProps) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<EyeTrackingAnalysis | null>(null);
  const [activeView, setActiveView] = useState<'scanpath' | 'heatmap' | 'path'>('scanpath');
  const [hoveredAtom, setHoveredAtom] = useState<string | null>(null);
  const [selectedAtom, setSelectedAtom] = useState<string | null>(null);
  const [selectedScanpathPoint, setSelectedScanpathPoint] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  
  const { getAnalysis, setAnalysis: setCachedAnalysis, clearCache, getCacheStats, isV8Analysis } = useEyeTrackingCache();

  const cacheKey = `${creativeId || imageUrl}`;

  // Reset state when creative changes
  useEffect(() => {
    setAnalysis(null);
    setIsAnalyzing(false);
    setActiveView('scanpath');
    setHoveredAtom(null);
    setSelectedAtom(null);
    setSelectedScanpathPoint(null);
  }, [creativeId, imageUrl]);

  // Use ref for cacheKey to avoid stale closures
  const cacheKeyRef = useRef(cacheKey);
  cacheKeyRef.current = cacheKey;
  
  const imageUrlRef = useRef(imageUrl);
  imageUrlRef.current = imageUrl;

  const handleAnalyze = useCallback(async (forceRefresh = false) => {
    const currentCacheKey = cacheKeyRef.current;
    const currentImageUrl = imageUrlRef.current;
    
    // Only check cache if not forcing refresh
    if (!forceRefresh) {
      const cached = getAnalysis(currentCacheKey);
      if (cached) {
        setAnalysis(cached);
        toast.success('Análise carregada do cache');
        return;
      }
    }

    setIsAnalyzing(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('analyze-eye-tracking', {
        body: { imageUrl: currentImageUrl }
      });

      if (error) throw error;

      if (data?.success && data?.analysis) {
        const analysisData: EyeTrackingAnalysis = {
          ...data.analysis,
          timestamp: Date.now()
        };
        
        setAnalysis(analysisData);
        setCachedAnalysis(currentCacheKey, currentImageUrl, analysisData);
        
        if (data.usedFallback) {
          toast.success('Análise v8.0 concluída (via Lovable AI)');
        } else {
          toast.success('Análise v8.0 concluída!');
        }
      } else {
        throw new Error('Invalid response from analysis');
      }
    } catch (error) {
      console.error('Eye tracking analysis error:', error);
      toast.error('Erro ao analisar imagem. Tente novamente.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [getAnalysis, setCachedAnalysis]);

  // Load from cache on mount, otherwise try to fetch from creative.ai_analysis.eye_tracking
  useEffect(() => {
    let cancelled = false;
    let autoStarted = false;

    const init = async () => {
      const cached = getAnalysis(cacheKey);
      if (cached) {
        if (!cancelled) {
          setAnalysis(cached);
          setIsAnalyzing(false);
        }
        console.log('✅ Eye-tracking carregado do cache');
        return;
      }

      if (creativeId) {
        try {
          const { data, error } = await supabase
            .from('creatives')
            .select('ai_analysis')
            .eq('id', creativeId)
            .maybeSingle();

          const ai: any = (data as any)?.ai_analysis;
          if (!error && ai?.eye_tracking) {
            const et = ai.eye_tracking as any;
            const withTs = { ...et, timestamp: Date.now() } as EyeTrackingAnalysis;
            if (!cancelled) {
              setAnalysis(withTs);
              setCachedAnalysis(cacheKey, imageUrl, withTs);
              setIsAnalyzing(false);
            }
            console.log('✅ Eye-tracking pré-calculado carregado do backend');
            return;
          }

          // Auto-run analysis when opening the modal if nothing is cached/persisted
          if (!autoStarted && !cancelled) {
            autoStarted = true;
            await handleAnalyze();
          }
        } catch (e) {
          console.warn('Eye-tracking pré-calculado indisponível:', e);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, creativeId, imageUrl]);

  const handleExport = (format: 'json' | 'png') => {
    if (!analysis) return;

    if (format === 'json') {
      const dataStr = JSON.stringify(analysis, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `eye-tracking-v8-${Date.now()}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Exportado em JSON');
    }
  };

  const isV8 = analysis && isV8Analysis(analysis);
  const globalScore = analysis?.global_score || 
    (analysis?.advancedMetrics ? Math.round(
      (analysis.advancedMetrics.visualGravity + 
       analysis.advancedMetrics.informationFlowIndex + 
       analysis.advancedMetrics.eyePathCoherence + 
       analysis.advancedMetrics.brandRecallStrength) / 4
    ) : 0);

  // Debug logging
  console.log('👁️ EyeTrackingModern state:', {
    hasAnalysis: !!analysis,
    isV8,
    globalScore,
    scanpathLength: analysis?.scanpath_simulation?.length,
    atomsLength: analysis?.atoms?.length,
    activeView
  });

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex-shrink-0 flex items-center justify-between p-4 border-b border-border/50"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
            <Eye className="h-5 w-5 text-purple-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">Eye Tracking Core Engine</h2>
              <Badge variant="secondary" className="text-[10px]">v8.0</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Simulação por IA · estimativa, não medição com pessoas</p>
          </div>
          {analysis && globalScore > 0 && (
            <Badge 
              variant={globalScore >= 70 ? "default" : globalScore >= 50 ? "secondary" : "destructive"}
              className="ml-2 text-sm font-bold"
            >
              Score: {globalScore}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {analysis && (
            <>
              <Sheet open={showHistory} onOpenChange={setShowHistory}>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <History className="h-4 w-4" />
                    Histórico ({getCacheStats().size})
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[400px] sm:w-[540px]">
                  <SheetHeader>
                    <SheetTitle>Histórico de Análises</SheetTitle>
                    <SheetDescription>
                      Todas as análises em cache (máximo 50)
                    </SheetDescription>
                  </SheetHeader>
                  <ScrollArea className="h-[calc(100vh-120px)] mt-6">
                    <div className="space-y-4 pr-4">
                      {getCacheStats().keys.map((key, index) => {
                        const cachedAnalysis = getAnalysis(key);
                        if (!cachedAnalysis) return null;
                        
                        const cachedIsV8 = isV8Analysis(cachedAnalysis);
                        const cachedScore = cachedAnalysis.global_score || 0;
                        
                        return (
                          <motion.div
                            key={key}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.05 }}
                          >
                            <Card className="p-4 cursor-pointer hover:bg-accent/50 transition-colors">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="text-sm font-medium">
                                      Analyse #{getCacheStats().size - index}
                                    </p>
                                    {cachedIsV8 && (
                                      <Badge variant="outline" className="text-[9px]">v8</Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground mb-2">
                                    {new Date(cachedAnalysis.timestamp).toLocaleString('pt-BR')}
                                  </p>
                                  <div className="flex gap-4 text-xs">
                                    {cachedIsV8 && cachedScore > 0 && (
                                      <span className="font-medium">Score: {cachedScore}</span>
                                    )}
                                    <span>{cachedAnalysis.atoms?.length || 0} átomos</span>
                                    <span>{cachedAnalysis.readingTime}s leitura</span>
                                  </div>
                                </div>
                                <Eye className="h-5 w-5 text-purple-400" />
                              </div>
                            </Card>
                          </motion.div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </SheetContent>
              </Sheet>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('json')}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Exportar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAnalysis(null);
                  clearCache();
                  toast.success('Cache limpo');
                }}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Limpar
              </Button>
            </>
          )}
          <Button
            onClick={() => handleAnalyze(true)}
            disabled={isAnalyzing}
            className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analisando...
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                Analisar
              </>
            )}
          </Button>
        </div>
      </motion.div>

      {/* Content */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 overflow-hidden">
        {/* Left Panel - Visualization */}
        <div className="p-4 overflow-y-auto md:overflow-visible flex items-center justify-center">
          <AnimatePresence mode="wait">
            {!analysis ? (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-full flex items-center justify-center"
              >
                <Card className="glass-card max-w-md p-8 text-center">
                  <div className="mb-4">
                    <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                      <Scan className="h-8 w-8 text-purple-300" />
                    </div>
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Eye Tracking Core Engine v8.0</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Um modelo de IA estima para onde o olhar iria e dá as notas a partir de regras cognitivas. É uma estimativa: nenhum participante foi medido.
                  </p>
                  <Button
                    onClick={() => handleAnalyze(true)}
                    disabled={isAnalyzing}
                    className="gap-2 bg-gradient-to-r from-purple-500 to-pink-500"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Simulando Scanpath...
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        Iniciar Análise
                      </>
                    )}
                  </Button>
                </Card>
              </motion.div>
            ) : (
              <motion.div
                key="analysis"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="h-full w-full"
              >
                <Tabs value={activeView} onValueChange={(v) => setActiveView(v as any)} className="h-full w-full flex flex-col">
                  <TabsList className="glass-card inline-flex mx-auto mb-4 flex-shrink-0">
                    {isV8 && (
                      <TabsTrigger value="scanpath" className="gap-2">
                        <Scan className="h-4 w-4" />
                        Scanpath
                      </TabsTrigger>
                    )}
                    <TabsTrigger value="heatmap" className="gap-2">
                      <BarChart3 className="h-4 w-4" />
                      Heatmap
                    </TabsTrigger>
                    <TabsTrigger value="path" className="gap-2">
                      <Route className="h-4 w-4" />
                      Caminho
                    </TabsTrigger>
                  </TabsList>

                  <div className="flex-1 overflow-auto">
                    {isV8 && analysis.scanpath_simulation && (
                      <TabsContent value="scanpath" className="m-0">
                        <Card className="glass-card p-4 m-4 flex items-center justify-center">
                          <ScanpathVisualization
                            scanpath={analysis.scanpath_simulation}
                            imageUrl={imageUrl}
                            selectedPointId={selectedScanpathPoint}
                            onPointClick={setSelectedScanpathPoint}
                          />
                        </Card>
                      </TabsContent>
                    )}

                    <TabsContent value="heatmap" className="m-0">
                      <Card className="glass-card p-4 m-4 flex items-center justify-center">
                        <Heatmap
                          atoms={analysis.atoms}
                          imageUrl={imageUrl}
                          showLabels={true}
                          highlightedAtomId={hoveredAtom}
                          selectedAtomId={selectedAtom}
                        />
                      </Card>
                    </TabsContent>

                    <TabsContent value="path" className="m-0">
                      <Card className="glass-card p-4 m-4 flex items-center justify-center">
                        <ImageWithOverlay imageUrl={imageUrl}>
                          {({ width, height }) => (
                            <ReadingPathVisualization
                              atoms={analysis.atoms}
                              readingSequence={analysis.readingSequence}
                              containerWidth={width}
                              containerHeight={height}
                            />
                          )}
                        </ImageWithOverlay>
                      </Card>
                    </TabsContent>
                  </div>
                </Tabs>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Panel - Metrics & Scoring */}
        {analysis && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-background/50 backdrop-blur-sm border-l border-border/50 overflow-y-auto"
          >
            <Tabs defaultValue={isV8 ? "scoring" : "metrics"} className="h-full flex flex-col">
              <TabsList className="glass-card mx-4 mt-4 grid grid-cols-4 gap-1 flex-shrink-0">
                {isV8 && (
                  <TabsTrigger value="scoring" className="gap-1 text-xs">
                    <Target className="h-3 w-3" />
                    <span className="hidden sm:inline">Scoring</span>
                  </TabsTrigger>
                )}
                <TabsTrigger value="metrics" className="gap-1 text-xs">
                  <BarChart3 className="h-3 w-3" />
                  <span className="hidden sm:inline">Métricas</span>
                </TabsTrigger>
                <TabsTrigger value="recommendations" className="gap-1 text-xs">
                  <Lightbulb className="h-3 w-3" />
                  <span className="hidden sm:inline">Análises</span>
                </TabsTrigger>
                <TabsTrigger value="atoms" className="gap-1 text-xs">
                  <List className="h-3 w-3" />
                  <span className="hidden sm:inline">Átomos</span>
                </TabsTrigger>
              </TabsList>

              {isV8 && analysis.eye_scoring_module && (
                <TabsContent value="scoring" className="flex-1 m-0 p-4 overflow-y-auto">
                  <div className="pb-20">
                    <EyeScoringPanel 
                      scoring={analysis.eye_scoring_module}
                      globalScore={analysis.global_score || 0}
                    />
                  </div>
                </TabsContent>
              )}

              <TabsContent value="metrics" className="flex-1 m-0 p-4 overflow-y-auto">
                <div className="space-y-4 pb-20">
                  {analysis.advancedMetrics && (
                    <OverallScore 
                      metrics={analysis.advancedMetrics} 
                      coherence={analysis.coherence}
                      globalScore={analysis.global_score}
                    />
                  )}
                  <MetricsPanel analysis={analysis} />
                  {analysis.attentionFlow && (
                    <AttentionFlowViz 
                      flow={analysis.attentionFlow} 
                      atoms={analysis.atoms} 
                    />
                  )}
                </div>
              </TabsContent>

              <TabsContent value="recommendations" className="flex-1 m-0 p-4 overflow-y-auto">
                <div className="pb-20">
                  <RecommendationsPanel 
                    recommendations={analysis.recommendations}
                    metrics={analysis.advancedMetrics}
                  />
                </div>
              </TabsContent>

              <TabsContent value="atoms" className="flex-1 m-0 p-4 overflow-y-auto">
                <div className="pb-20">
                  <AtomsList
                    atoms={analysis.atoms}
                    onAtomHover={setHoveredAtom}
                    onAtomClick={setSelectedAtom}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </motion.div>
        )}
      </div>
    </div>
  );
};
