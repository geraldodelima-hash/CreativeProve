import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  Lightbulb, 
  Target, 
  Sparkles, 
  Copy, 
  Check,
  Loader2,
  TrendingUp,
  Zap,
  Users,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface AIInsight {
  alertas: Array<{
    severidade: 'critico' | 'importante' | 'info';
    titulo: string;
    descricao: string;
    impacto?: string;
  }>;
  recomendacoes: Array<{
    acao: string;
    prioridade: 'alta' | 'media' | 'baixa';
    ganho_estimado: number;
    target_relacionado?: string;
    justificativa?: string;
  }>;
  insights_target?: Array<{
    target_nome: string;
    compatibilidade: number;
    pontos_fortes?: string[];
    gaps?: string[];
    sugestao?: string;
  }>;
  prompt_melhoria: {
    prompt_pt: string;
    prompt_en: string;
    instrucoes?: string[];
    foco_principal: string;
  };
  resumo_executivo: string;
}

interface AIInsightsPanelProps {
  creative: any;
  onInsightsGenerated?: (insights: AIInsight) => void;
  resonanceResults?: {
    analise_comparativa?: Array<{
      target_id: string;
      target_name: string;
      match_score: number;
      recommendations_dev_ready?: Array<any>;
      detalhamento_match?: any;
    }>;
    global_insights?: any;
  } | null;
}

const SEVERITY_CONFIG = {
  critico: {
    icon: <AlertTriangle className="h-4 w-4" />,
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
    label: 'Crítico'
  },
  importante: {
    icon: <AlertCircle className="h-4 w-4" />,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    label: 'Importante'
  },
  info: {
    icon: <Info className="h-4 w-4" />,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    label: 'Info'
  }
};

const PRIORITY_CONFIG = {
  alta: {
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
    label: 'Alta Prioridade'
  },
  media: {
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    label: 'Média'
  },
  baixa: {
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    label: 'Baixa'
  }
};

export function AIInsightsPanel({ creative, onInsightsGenerated, resonanceResults }: AIInsightsPanelProps) {
  const [insights, setInsights] = useState<AIInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [regeneratingPrompt, setRegeneratingPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState<'pt' | 'en' | null>(null);
  const [activeSection, setActiveSection] = useState<string>('alertas');

  // Load persisted insights on mount
  useEffect(() => {
    const persisted = creative?.ai_analysis?.insights ?? creative?.ai_analysis?.generated_insights;
    if (persisted) {
      setInsights(persisted);
    }
  }, [creative?.id, creative?.ai_analysis?.insights, creative?.ai_analysis?.generated_insights]);

  const generateInsights = async () => {
    if (!creative?.id) {
      toast.error('Criativo inválido');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-insights', {
        body: {
          creative_id: creative.id,
          creative_data: creative,
        }
      });

      if (error) throw error;

      // Save insights to database
      const currentAiAnalysis = creative.ai_analysis || {};
      const { error: updateError } = await supabase
        .from('creatives')
        .update({
          ai_analysis: {
            ...currentAiAnalysis,
            insights: data,
            generated_insights: data
          }
        })
        .eq('id', creative.id);

      if (updateError) {
        console.error('Error saving insights:', updateError);
      }

      setInsights(data);
      onInsightsGenerated?.(data);
      toast.success('Insights gerados com sucesso!');
    } catch (error) {
      console.error('Error generating insights:', error);
      toast.error('Erro ao gerar insights');
    } finally {
      setLoading(false);
    }
  };

  const copyPrompt = async (type: 'pt' | 'en') => {
    if (!insights?.prompt_melhoria) return;
    
    const prompt = type === 'pt' ? insights.prompt_melhoria.prompt_pt : insights.prompt_melhoria.prompt_en;
    await navigator.clipboard.writeText(prompt);
    setCopiedPrompt(type);
    toast.success(`Prompt ${type === 'pt' ? 'em português' : 'em inglês'} copiado!`);
    setTimeout(() => setCopiedPrompt(null), 2000);
  };

  const regeneratePrompt = async () => {
    if (!creative?.id) {
      toast.error('Criativo inválido');
      return;
    }

    setRegeneratingPrompt(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-insights', {
        body: {
          creative_id: creative.id,
          creative_data: creative,
          regenerate_prompt_only: true
        }
      });

      if (error) throw error;

      // Update only the prompt_melhoria in current insights
      const updatedInsights = {
        ...insights,
        prompt_melhoria: data.prompt_melhoria
      };

      // Save to database
      const currentAiAnalysis = creative.ai_analysis || {};
      await supabase
        .from('creatives')
        .update({
          ai_analysis: {
            ...currentAiAnalysis,
            insights: updatedInsights,
            generated_insights: updatedInsights
          }
        })
        .eq('id', creative.id);

      setInsights(updatedInsights as AIInsight);
      toast.success('Prompt regenerado com sucesso!');
    } catch (error) {
      console.error('Error regenerating prompt:', error);
      toast.error('Erro ao regenerar prompt');
    } finally {
      setRegeneratingPrompt(false);
    }
  };

  const getCompatibilityColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  if (!insights && !loading) {
    return (
      <Card className="p-8 text-center space-y-4 bg-muted/30">
        <Sparkles className="h-16 w-16 mx-auto text-primary/50" />
        <div>
          <h3 className="font-semibold mb-2">Insights Inteligentes com IA</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Gere análises personalizadas, recomendações priorizadas e prompts para melhorar seu criativo usando IA generativa.
          </p>
          <Button onClick={generateInsights} disabled={loading}>
            <Zap className="h-4 w-4 mr-2" />
            Gerar Insights com IA
          </Button>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="p-8 text-center space-y-4 bg-muted/30">
        <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin" />
        <div>
          <h3 className="font-semibold mb-2">Analisando criativo...</h3>
          <p className="text-sm text-muted-foreground">
            Gerando insights personalizados baseados na análise e targets.
          </p>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="p-8 text-center space-y-4 bg-muted/30">
        <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin" />
        <div>
          <h3 className="font-semibold mb-2">Analisando criativo...</h3>
          <p className="text-sm text-muted-foreground">
            Gerando insights personalizados baseados na análise e targets.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Executive Summary */}
      {insights?.resumo_executivo && (
        <Card className="p-4 bg-primary/5 border-primary/20">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-sm mb-1">Resumo Executivo</h4>
              <p className="text-sm text-muted-foreground">{insights.resumo_executivo}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Section Tabs */}
      <div className="flex gap-2 flex-wrap">
        {['alertas', 'recomendacoes', 'targets', 'prompt'].map((section) => (
          <Button
            key={section}
            variant={activeSection === section ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveSection(section)}
          >
            {section === 'alertas' && <AlertTriangle className="h-3 w-3 mr-1" />}
            {section === 'recomendacoes' && <Lightbulb className="h-3 w-3 mr-1" />}
            {section === 'targets' && <Users className="h-3 w-3 mr-1" />}
            {section === 'prompt' && <Sparkles className="h-3 w-3 mr-1" />}
            {section === 'alertas' && `Alertas (${insights?.alertas?.length || 0})`}
            {section === 'recomendacoes' && `Recomendações (${insights?.recomendacoes?.length || 0})`}
            {section === 'targets' && `Targets (${insights?.insights_target?.length || 0})`}
            {section === 'prompt' && 'Prompt de Melhoria'}
          </Button>
        ))}
        <Button variant="ghost" size="sm" onClick={generateInsights} disabled={loading}>
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {/* Alertas Section */}
        {activeSection === 'alertas' && insights?.alertas && (
          <motion.div
            key="alertas"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-yellow-400" />
                Alertas Identificados
              </h3>
              <div className="space-y-2">
                {insights.alertas.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground text-sm">
                    ✅ Nenhum alerta crítico identificado
                  </div>
                ) : (
                  insights.alertas.map((alerta, index) => {
                    const config = SEVERITY_CONFIG[alerta.severidade] || SEVERITY_CONFIG.info;
                    return (
                      <div
                        key={index}
                        className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                      >
                        <div className="flex items-start gap-2">
                          <span className={config.color}>{config.icon}</span>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="secondary" className={`${config.bgColor} ${config.color} border-none text-xs`}>
                                {config.label}
                              </Badge>
                              <span className="font-medium text-sm">{alerta.titulo}</span>
                            </div>
                            <p className="text-sm text-muted-foreground">{alerta.descricao}</p>
                            {alerta.impacto && (
                              <p className="text-xs text-muted-foreground mt-1 italic">
                                Impacto: {alerta.impacto}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </motion.div>
        )}

        {/* Recomendações Section */}
        {activeSection === 'recomendacoes' && insights?.recomendacoes && (
          <motion.div
            key="recomendacoes"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm">
                <Lightbulb className="h-4 w-4 text-primary" />
                Recomendações Priorizadas
              </h3>
              <div className="space-y-2">
                {insights.recomendacoes.map((reco, index) => {
                  const config = PRIORITY_CONFIG[reco.prioridade] || PRIORITY_CONFIG.media;
                  return (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">{reco.acao}</span>
                            <Badge className="bg-green-500/20 text-green-400 text-xs">
                              +{(reco.ganho_estimado ?? 0).toFixed(1)}
                            </Badge>
                          </div>
                          {reco.justificativa && (
                            <p className="text-xs text-muted-foreground">{reco.justificativa}</p>
                          )}
                          {reco.target_relacionado && (
                            <div className="flex items-center gap-1 mt-1">
                              <Target className="h-3 w-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">{reco.target_relacionado}</span>
                            </div>
                          )}
                        </div>
                        <Badge variant="outline" className={`${config.color} text-xs shrink-0`}>
                          {config.label}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 pt-3 border-t border-border/30 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Ganho total estimado</span>
                <div className="flex items-center gap-1 text-green-400 font-bold">
                  <TrendingUp className="h-3 w-3" />
                  <span>+{insights.recomendacoes.reduce((sum, r) => sum + (r.ganho_estimado ?? 0), 0).toFixed(1)}</span>
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Targets Section */}
        {activeSection === 'targets' && (insights?.insights_target || resonanceResults?.analise_comparativa) && (
          <motion.div
            key="targets"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-primary" />
                Compatibilidade com Targets
                {resonanceResults?.analise_comparativa && (
                  <Badge variant="outline" className="text-xs ml-2">Resonance</Badge>
                )}
              </h3>
              <div className="space-y-3">
                {(() => {
                  // Use resonance results as source of truth if available
                  if (resonanceResults?.analise_comparativa) {
                    return resonanceResults.analise_comparativa.map((res: any, index: number) => {
                      // Find matching insight data for additional details
                      const insightData = insights?.insights_target?.find(
                        t => t.target_nome?.toLowerCase() === res.target_name?.toLowerCase()
                      );
                      
                      return (
                        <div key={index} className="p-3 rounded-lg border bg-muted/30">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-sm">{res.target_name}</span>
                            <Badge className={`${getCompatibilityColor(Math.round(res.match_score))} bg-transparent`}>
                              {Math.round(res.match_score)}%
                            </Badge>
                          </div>
                          {insightData?.pontos_fortes && insightData.pontos_fortes.length > 0 && (
                            <div className="mb-2">
                              <span className="text-xs text-green-400">✓ Pontos fortes:</span>
                              <p className="text-xs text-muted-foreground">{insightData.pontos_fortes.join(', ')}</p>
                            </div>
                          )}
                          {insightData?.gaps && insightData.gaps.length > 0 && (
                            <div className="mb-2">
                              <span className="text-xs text-red-400">✗ Gaps:</span>
                              <p className="text-xs text-muted-foreground">{insightData.gaps.join(', ')}</p>
                            </div>
                          )}
                          {insightData?.sugestao && (
                            <p className="text-xs text-primary italic">💡 {insightData.sugestao}</p>
                          )}
                        </div>
                      );
                    });
                  }
                  
                  // Fallback to insights_target if no resonance
                  if (!insights?.insights_target || insights.insights_target.length === 0) {
                    return (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        Nenhum target disponível para análise
                      </div>
                    );
                  }
                  
                  return insights.insights_target.map((target, index) => (
                    <div key={index} className="p-3 rounded-lg border bg-muted/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{target.target_nome}</span>
                        <Badge className={`${getCompatibilityColor(target.compatibilidade)} bg-transparent`}>
                          {target.compatibilidade}%
                        </Badge>
                      </div>
                      {target.pontos_fortes && target.pontos_fortes.length > 0 && (
                        <div className="mb-2">
                          <span className="text-xs text-green-400">✓ Pontos fortes:</span>
                          <p className="text-xs text-muted-foreground">{target.pontos_fortes.join(', ')}</p>
                        </div>
                      )}
                      {target.gaps && target.gaps.length > 0 && (
                        <div className="mb-2">
                          <span className="text-xs text-red-400">✗ Gaps:</span>
                          <p className="text-xs text-muted-foreground">{target.gaps.join(', ')}</p>
                        </div>
                      )}
                      {target.sugestao && (
                        <p className="text-xs text-primary italic">💡 {target.sugestao}</p>
                      )}
                    </div>
                  ));
                })()}
              </div>
            </Card>
          </motion.div>
        )}

        {/* Prompt Section */}
        {activeSection === 'prompt' && insights?.prompt_melhoria && (
          <motion.div
            key="prompt"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <Card className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold flex items-center gap-2 text-sm">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Prompt para Melhoria com IA
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={regeneratePrompt}
                  disabled={regeneratingPrompt}
                  className="h-7 text-xs"
                >
                  <RefreshCw className={`h-3 w-3 mr-1 ${regeneratingPrompt ? 'animate-spin' : ''}`} />
                  {regeneratingPrompt ? 'Regenerando...' : 'Regenerar Prompt'}
                </Button>
              </div>
              
              <div className="mb-4 p-3 rounded-lg bg-primary/10 border border-primary/20">
                <span className="text-xs font-medium text-primary">🎯 Foco Principal:</span>
                <p className="text-sm mt-1">{insights.prompt_melhoria.foco_principal}</p>
              </div>

              {insights.prompt_melhoria.instrucoes && insights.prompt_melhoria.instrucoes.length > 0 && (
                <div className="mb-4">
                  <span className="text-xs font-medium text-muted-foreground">Instruções específicas:</span>
                  <ul className="mt-1 space-y-1">
                    {insights.prompt_melhoria.instrucoes.map((instr, i) => (
                      <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                        <span className="text-primary">•</span>
                        {instr}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Portuguese Prompt */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">🇧🇷 Prompt em Português</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyPrompt('pt')}
                    className="h-7 text-xs"
                  >
                    {copiedPrompt === 'pt' ? (
                      <Check className="h-3 w-3 mr-1 text-green-400" />
                    ) : (
                      <Copy className="h-3 w-3 mr-1" />
                    )}
                    Copiar
                  </Button>
                </div>
                <Textarea
                  value={insights.prompt_melhoria.prompt_pt}
                  readOnly
                  className="min-h-[120px] text-xs bg-muted/50"
                />
              </div>

              {/* English Prompt */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">🇺🇸 Prompt in English (for tools like Nano Banana)</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyPrompt('en')}
                    className="h-7 text-xs"
                  >
                    {copiedPrompt === 'en' ? (
                      <Check className="h-3 w-3 mr-1 text-green-400" />
                    ) : (
                      <Copy className="h-3 w-3 mr-1" />
                    )}
                    Copiar
                  </Button>
                </div>
                <Textarea
                  value={insights.prompt_melhoria.prompt_en}
                  readOnly
                  className="min-h-[120px] text-xs bg-muted/50"
                />
              </div>

              <div className="mt-4 p-3 rounded-lg bg-muted/30 text-xs text-muted-foreground">
                <span className="font-medium">💡 Como usar:</span>
                <ol className="mt-1 space-y-1 list-decimal list-inside">
                  <li>Copie o prompt em inglês acima</li>
                  <li>Cole em uma ferramenta de IA generativa (Nano Banana, DALL-E, Midjourney, etc.)</li>
                  <li>Adicione a imagem original como referência</li>
                  <li>Gere a versão melhorada do criativo</li>
                </ol>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
