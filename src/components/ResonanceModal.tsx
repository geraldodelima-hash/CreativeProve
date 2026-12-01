import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from '@/components/ui/dialog';
import { DynamicResonanceResults } from './DynamicResonanceResults';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Target, Users, TrendingUp, AlertTriangle, CheckCircle, BarChart3 } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  ai_analysis?: any;
}

interface ResonanceModalProps {
  creative: Creative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAnalysisComplete?: () => void;
}

export function ResonanceModal({ creative, open, onOpenChange, onAnalysisComplete }: ResonanceModalProps) {
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  if (!creative) return null;

  const resonanceData = creative.ai_analysis?.resonance;
  const hasResonance = resonanceData?.analise_comparativa?.length > 0;
  const globalInsights = resonanceData?.global_insights;
  
  // Calculate stats
  const matches = resonanceData?.analise_comparativa || [];
  const scoredMatches = matches.filter((m: any) => m.match_score !== null && m.match_score !== undefined);
  const avgScore = scoredMatches.length 
    ? Math.round(scoredMatches.reduce((sum: number, m: any) => {
        const score = m.match_score < 2 ? m.match_score * 100 : m.match_score;
        return sum + score;
      }, 0) / scoredMatches.length)
    : 0;
  const highMatches = scoredMatches.filter((m: any) => (m.match_score < 2 ? m.match_score * 100 : m.match_score) >= 70).length;
  const lowMatches = scoredMatches.filter((m: any) => (m.match_score < 2 ? m.match_score * 100 : m.match_score) < 50).length;

  const handleReanalyze = async () => {
    setIsReanalyzing(true);
    try {
      const { error } = await supabase.functions.invoke('orchestrate-analysis', {
        body: { 
          creative_id: creative.id,
          skip_eye_tracking: true
        }
      });

      if (error) throw error;
      
      toast.success('Résonance relancée');
      onAnalysisComplete?.();
    } catch (error) {
      console.error('Error reanalyzing:', error);
      toast.error('Erro ao relançar análise');
    } finally {
      setIsReanalyzing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] p-0 gap-0 bg-zinc-950 border-zinc-800 overflow-hidden flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-zinc-800 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10">
                <Target className="h-5 w-5 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold text-white">
                  Análise de Résonance
                </DialogTitle>
                <DialogDescription className="text-sm text-zinc-500">
                  Compatibilidade com os targets definidos
                </DialogDescription>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReanalyze}
              disabled={isReanalyzing}
              className="border-zinc-700 hover:bg-zinc-800"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isReanalyzing ? 'animate-spin' : ''}`} />
              Relançar
            </Button>
          </div>
        </DialogHeader>
        
        {hasResonance ? (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <div className="px-6 border-b border-zinc-800">
              <TabsList className="bg-transparent h-12 p-0 gap-4">
                <TabsTrigger 
                  value="overview" 
                  className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3"
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Visão Geral
                </TabsTrigger>
                <TabsTrigger 
                  value="targets" 
                  className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3"
                >
                  <Users className="h-4 w-4 mr-2" />
                  Targets ({matches.length})
                </TabsTrigger>
                <TabsTrigger 
                  value="insights" 
                  className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3"
                >
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Insights Globais
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="flex-1 overflow-y-auto">
              <TabsContent value="overview" className="p-6 m-0 space-y-4">
                {/* Score Summary Cards */}
                <div className="grid grid-cols-3 gap-4">
                  <Card className="p-4 bg-zinc-900/50 border-zinc-800 text-center">
                    <div className={`text-4xl font-bold ${avgScore >= 70 ? 'text-green-400' : avgScore >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                      {avgScore}
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">Score Médio</div>
                  </Card>
                  <Card className="p-4 bg-zinc-900/50 border-zinc-800 text-center">
                    <div className="text-4xl font-bold text-green-400">{highMatches}</div>
                    <div className="text-xs text-zinc-500 mt-1">Match Alto (≥70)</div>
                  </Card>
                  <Card className="p-4 bg-zinc-900/50 border-zinc-800 text-center">
                    <div className="text-4xl font-bold text-red-400">{lowMatches}</div>
                    <div className="text-xs text-zinc-500 mt-1">Baixa Compat. (&lt;50)</div>
                  </Card>
                </div>

                {/* Quick Insights */}
                <div className="grid grid-cols-2 gap-4">
                  {globalInsights?.atributo_melhor_atendido && (
                    <Card className="p-4 bg-emerald-500/5 border-emerald-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="h-4 w-4 text-emerald-400" />
                        <span className="text-sm font-medium text-emerald-400">Ponto Forte</span>
                      </div>
                      <p className="text-sm text-zinc-300">{globalInsights.atributo_melhor_atendido}</p>
                    </Card>
                  )}
                  {globalInsights?.atributo_mais_ignorado && (
                    <Card className="p-4 bg-red-500/5 border-red-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className="h-4 w-4 text-red-400" />
                        <span className="text-sm font-medium text-red-400">Ponto Fraco</span>
                      </div>
                      <p className="text-sm text-zinc-300">{globalInsights.atributo_mais_ignorado}</p>
                    </Card>
                  )}
                </div>

                {/* Target List Preview */}
                <Card className="p-4 bg-zinc-900/50 border-zinc-800">
                  <h3 className="text-sm font-medium text-zinc-400 mb-3">Ranking de Compatibilidade</h3>
                  <div className="space-y-2">
                    {[...matches]
                      .sort((a: any, b: any) => {
                        const scoreA = a.match_score !== null ? (a.match_score < 2 ? a.match_score * 100 : a.match_score) : 0;
                        const scoreB = b.match_score !== null ? (b.match_score < 2 ? b.match_score * 100 : b.match_score) : 0;
                        return scoreB - scoreA;
                      })
                      .slice(0, 5)
                      .map((match: any, idx: number) => {
                        const score = match.match_score !== null 
                          ? Math.round(match.match_score < 2 ? match.match_score * 100 : match.match_score)
                          : null;
                        return (
                          <div key={match.target_id} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-500 w-4">{idx + 1}.</span>
                              <span className="text-sm text-zinc-300">{match.target_name}</span>
                            </div>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${
                                score === null ? 'text-zinc-500 border-zinc-700' :
                                score >= 70 ? 'text-green-400 border-green-500/30' :
                                score >= 50 ? 'text-yellow-400 border-yellow-500/30' :
                                'text-red-400 border-red-500/30'
                              }`}
                            >
                              {score === null ? '—' : score}
                            </Badge>
                          </div>
                        );
                      })}
                  </div>
                  {matches.length > 5 && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setActiveTab('targets')}
                      className="w-full mt-3 text-zinc-500"
                    >
                      Ver todos os {matches.length} targets
                    </Button>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="targets" className="p-6 m-0">
                <DynamicResonanceResults 
                  results={resonanceData}
                  isLoading={isReanalyzing}
                />
              </TabsContent>

              <TabsContent value="insights" className="p-6 m-0 space-y-4">
                {globalInsights ? (
                  <>
                    <Card className="p-6 bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800">
                      <h3 className="text-lg font-semibold text-white mb-4">Insights Consolidados</h3>
                      
                      <div className="space-y-4">
                        {globalInsights.atributo_melhor_atendido && (
                          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                            <div className="flex items-center gap-2 mb-2">
                              <CheckCircle className="h-5 w-5 text-emerald-400" />
                              <h4 className="font-semibold text-emerald-400">Atributo Melhor Atendido</h4>
                            </div>
                            <p className="text-zinc-300">{globalInsights.atributo_melhor_atendido}</p>
                          </div>
                        )}

                        {globalInsights.atributo_mais_ignorado && (
                          <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/20">
                            <div className="flex items-center gap-2 mb-2">
                              <AlertTriangle className="h-5 w-5 text-red-400" />
                              <h4 className="font-semibold text-red-400">Atributo Mais Ignorado</h4>
                            </div>
                            <p className="text-zinc-300">{globalInsights.atributo_mais_ignorado}</p>
                          </div>
                        )}

                        {globalInsights.resonance_moyenne !== undefined && (
                          <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Target className="h-5 w-5 text-primary" />
                                <h4 className="font-semibold text-primary">Ressonância Média</h4>
                              </div>
                              <span className="text-2xl font-bold text-primary">
                                {Math.round(globalInsights.resonance_moyenne)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </Card>

                    {/* Recommendations Summary */}
                    {matches.some((m: any) => m.recommendations_dev_ready?.length > 0) && (
                      <Card className="p-4 bg-zinc-900/50 border-zinc-800">
                        <h3 className="text-sm font-medium text-zinc-400 mb-3">Recomendações Recorrentes</h3>
                        <div className="space-y-2">
                          {(() => {
                            const allRecs = matches.flatMap((m: any) => m.recommendations_dev_ready || []);
                            const recCounts: Record<string, number> = {};
                            allRecs.forEach((r: any) => {
                              const key = r.action || r.area;
                              if (key) recCounts[key] = (recCounts[key] || 0) + 1;
                            });
                            return Object.entries(recCounts)
                              .sort(([, a], [, b]) => b - a)
                              .slice(0, 5)
                              .map(([rec, count], idx) => (
                                <div key={idx} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-0">
                                  <span className="text-sm text-zinc-300 truncate flex-1">{rec}</span>
                                  <Badge variant="secondary" className="text-xs ml-2">
                                    {count}x
                                  </Badge>
                                </div>
                              ));
                          })()}
                        </div>
                      </Card>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 text-zinc-500">
                    Nenhum insight global disponível
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>
        ) : (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Target className="h-16 w-16 text-zinc-600 mb-4" />
              <h3 className="text-lg font-medium text-zinc-300 mb-2">
                Análise de résonance não disponível
              </h3>
              <p className="text-sm text-zinc-500 mb-6 max-w-md">
                Execute a análise de résonance para ver a compatibilidade deste criativo com seus targets.
              </p>
              <Button onClick={handleReanalyze} disabled={isReanalyzing}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isReanalyzing ? 'animate-spin' : ''}`} />
                Iniciar Análise
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
