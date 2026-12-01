import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  Lightbulb, 
  Sparkles, 
  Copy, 
  Check,
  Loader2,
  TrendingUp,
  Zap,
  RefreshCw,
  CheckCircle,
  XCircle,
  Target,
  ChevronRight,
  ChevronDown,
  Eye,
  Users,
  Monitor
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

type PromptCategory = 'general' | 'attention' | 'target' | 'platform';

interface AIInsight {
  alertas: Array<{
    severidade: 'critico' | 'importante' | 'info';
    titulo: string;
    descricao: string;
    impacto?: string;
    plataforma?: string;
  }>;
  recomendacoes: Array<{
    acao: string;
    prioridade: 'alta' | 'media' | 'baixa';
    ganho_estimado: number;
    target_relacionado?: string;
    justificativa?: string;
    plataforma?: string;
  }>;
  prompt_melhoria: {
    prompt_pt: string;
    prompt_en: string;
    instrucoes?: string[];
    foco_principal: string;
  };
  resumo_executivo: string;
  forcas?: string[];
  fraquezas?: string[];
}

interface EnhancedInsightsPanelProps {
  creative: any;
  onInsightsGenerated?: () => void;
}

const PLATFORMS = [
  { id: 'meta', label: 'Meta', color: 'bg-blue-500' },
  { id: 'tiktok', label: 'TikTok', color: 'bg-pink-500' },
  { id: 'youtube', label: 'YouTube', color: 'bg-red-500' },
  { id: 'linkedin', label: 'LinkedIn', color: 'bg-sky-600' },
  { id: 'display', label: 'Display', color: 'bg-purple-500' },
];

const PROMPT_CATEGORIES = [
  { id: 'attention', label: 'Attention', icon: Eye, color: 'bg-emerald-600 hover:bg-emerald-700' },
  { id: 'target', label: 'Target', icon: Users, color: 'bg-blue-600 hover:bg-blue-700' },
  { id: 'platform', label: 'Platform', icon: Monitor, color: 'bg-purple-600 hover:bg-purple-700' },
] as const;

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
    label: 'Alta'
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

export function EnhancedInsightsPanel({ creative, onInsightsGenerated }: EnhancedInsightsPanelProps) {
  const [insights, setInsights] = useState<AIInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [regeneratingPrompt, setRegeneratingPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState<'pt' | 'en' | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(new Set());
  const [expandedRecos, setExpandedRecos] = useState<Set<number>>(new Set());
  
  // Multi-category selection for hybrid prompts
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [hybridPrompt, setHybridPrompt] = useState<{ pt: string; en: string } | null>(null);
  const [generatingHybridPrompt, setGeneratingHybridPrompt] = useState(false);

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

      const currentAiAnalysis = creative.ai_analysis || {};
      await supabase
        .from('creatives')
        .update({
          ai_analysis: {
            ...currentAiAnalysis,
            insights: data,
            generated_insights: data
          }
        })
        .eq('id', creative.id);

      setInsights(data);
      onInsightsGenerated?.();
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
    if (!creative?.id) return;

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

      const updatedInsights = {
        ...insights,
        prompt_melhoria: data.prompt_melhoria
      };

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
      toast.success('Prompt regenerado!');
    } catch (error) {
      console.error('Error regenerating prompt:', error);
      toast.error('Erro ao regenerar prompt');
    } finally {
      setRegeneratingPrompt(false);
    }
  };

  const toggleCategory = (categoryId: string) => {
    const newSet = new Set(selectedCategories);
    if (newSet.has(categoryId)) {
      newSet.delete(categoryId);
    } else {
      newSet.add(categoryId);
    }
    setSelectedCategories(newSet);
    setHybridPrompt(null); // Reset prompt when selection changes
  };

  const generateHybridPromptFromCategories = async () => {
    if (!creative?.id || selectedCategories.size === 0) {
      toast.error('Selecione pelo menos uma categoria');
      return;
    }

    setGeneratingHybridPrompt(true);

    try {
      const categories = Array.from(selectedCategories);
      let focusContexts: string[] = [];
      let allRecommendations: string[] = [];

      // Build context for each selected category
      if (categories.includes('attention')) {
        const eyeTracking = creative.ai_analysis?.eye_tracking;
        focusContexts.push(`ATENÇÃO VISUAL: Score Eye Tracking ${eyeTracking?.global_score || 'N/A'}. Problemas: ${eyeTracking?.reading_path?.issues?.join(', ') || 'Nenhum'}`);
        const attentionRecos = insights?.alertas
          ?.filter(a => a.titulo.toLowerCase().includes('atenção') || a.titulo.toLowerCase().includes('visual'))
          .map(a => a.descricao) || [];
        allRecommendations.push(...attentionRecos);
      }

      if (categories.includes('target')) {
        const resonance = creative.ai_analysis?.resonance;
        focusContexts.push(`TARGETS: Score médio ${resonance?.global_insights?.resonance_moyenne || 'N/A'}. Atributo ignorado: ${resonance?.global_insights?.atributo_mais_ignorado || 'N/A'}`);
        const targetRecos = insights?.recomendacoes
          ?.filter(r => r.target_relacionado)
          .map(r => r.acao) || [];
        allRecommendations.push(...targetRecos);
      }

      if (categories.includes('platform')) {
        const platforms = Array.from(selectedPlatforms).join(', ') || 'todas';
        focusContexts.push(`PLATAFORMAS: Otimizar para ${platforms}. Sugeridas: ${creative.suggested_platforms?.join(', ') || 'N/A'}`);
        const platformRecos = insights?.alertas
          ?.filter(a => a.plataforma || a.titulo.toLowerCase().includes('formato'))
          .map(a => a.descricao) || [];
        allRecommendations.push(...platformRecos);
      }

      const { data, error } = await supabase.functions.invoke('generate-insights', {
        body: {
          creative_id: creative.id,
          creative_data: creative,
          regenerate_prompt_only: true,
          prompt_focus: {
            category: 'hybrid',
            categories: categories,
            context: focusContexts.join('\n'),
            specific_recommendations: [...new Set(allRecommendations)].slice(0, 8)
          }
        }
      });

      if (error) throw error;

      setHybridPrompt({
        pt: data.prompt_melhoria?.prompt_pt || '',
        en: data.prompt_melhoria?.prompt_en || ''
      });

      toast.success(`Prompt híbrido gerado (${categories.join(' + ')})!`);
    } catch (error) {
      console.error('Error generating hybrid prompt:', error);
      toast.error('Erro ao gerar prompt híbrido');
    } finally {
      setGeneratingHybridPrompt(false);
    }
  };

  const getCurrentPrompt = (lang: 'pt' | 'en') => {
    if (selectedCategories.size > 0 && hybridPrompt) {
      return hybridPrompt[lang];
    }
    return insights?.prompt_melhoria?.[`prompt_${lang}`] || '';
  };

  const copyCurrentPrompt = async (type: 'pt' | 'en') => {
    const prompt = getCurrentPrompt(type);
    if (!prompt) return;
    
    await navigator.clipboard.writeText(prompt);
    setCopiedPrompt(type);
    toast.success(`Prompt ${type === 'pt' ? 'em português' : 'em inglês'} copiado!`);
    setTimeout(() => setCopiedPrompt(null), 2000);
  };
  const togglePlatform = (platformId: string) => {
    const newSet = new Set(selectedPlatforms);
    if (newSet.has(platformId)) {
      newSet.delete(platformId);
    } else {
      newSet.add(platformId);
    }
    setSelectedPlatforms(newSet);
  };

  const toggleRecoExpand = (index: number) => {
    const newSet = new Set(expandedRecos);
    if (newSet.has(index)) {
      newSet.delete(index);
    } else {
      newSet.add(index);
    }
    setExpandedRecos(newSet);
  };

  // Filter alerts and recommendations by platform
  const filteredAlertas = insights?.alertas?.filter(a => {
    if (selectedPlatforms.size === 0) return true;
    if (!a.plataforma) return true;
    return selectedPlatforms.has(a.plataforma.toLowerCase());
  }) || [];

  const filteredRecos = insights?.recomendacoes?.filter(r => {
    if (selectedPlatforms.size === 0) return true;
    if (!r.plataforma) return true;
    return selectedPlatforms.has(r.plataforma.toLowerCase());
  }) || [];

  // Extract strengths and weaknesses from alerts/recommendations if not explicitly provided
  const strengths = insights?.forcas || [];
  const weaknesses = insights?.fraquezas || 
    insights?.alertas?.filter(a => a.severidade === 'critico' || a.severidade === 'importante')
      .slice(0, 3)
      .map(a => a.titulo) || [];

  if (!insights && !loading) {
    return (
      <Card className="p-8 text-center space-y-4 bg-zinc-900/50 border-zinc-800">
        <Sparkles className="h-16 w-16 mx-auto text-primary/50" />
        <div>
          <h3 className="font-semibold mb-2 text-white">Insights Inteligentes com IA</h3>
          <p className="text-sm text-zinc-500 mb-4">
            Gere análises personalizadas, recomendações priorizadas e prompts para melhorar seu criativo.
          </p>
          <Button onClick={generateInsights} disabled={loading} className="btn-gradient">
            <Zap className="h-4 w-4 mr-2" />
            Gerar Insights com IA
          </Button>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="p-8 text-center space-y-4 bg-zinc-900/50 border-zinc-800">
        <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin" />
        <div>
          <h3 className="font-semibold mb-2 text-white">Analisando criativo...</h3>
          <p className="text-sm text-zinc-500">
            Gerando insights personalizados.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero: Strategic Summary */}
      <Card className="p-6 bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Resumo Estratégico
          </h2>
          <Button variant="ghost" size="sm" onClick={generateInsights} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        
        {insights?.resumo_executivo && (
          <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
            {insights.resumo_executivo}
          </p>
        )}

        <div className="grid grid-cols-2 gap-4">
          {/* Strengths */}
          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="h-5 w-5 text-emerald-400" />
              <h3 className="font-semibold text-emerald-400">Forças</h3>
            </div>
            <ul className="space-y-2">
              {strengths.length > 0 ? (
                strengths.map((s, i) => (
                  <li key={i} className="text-sm text-zinc-300 flex items-start gap-2">
                    <span className="text-emerald-400 mt-1">•</span>
                    {s}
                  </li>
                ))
              ) : (
                <li className="text-sm text-zinc-500 italic">
                  Nenhuma força identificada explicitamente
                </li>
              )}
            </ul>
          </div>

          {/* Weaknesses */}
          <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/20">
            <div className="flex items-center gap-2 mb-3">
              <XCircle className="h-5 w-5 text-red-400" />
              <h3 className="font-semibold text-red-400">Fraquezas</h3>
            </div>
            <ul className="space-y-2">
              {weaknesses.length > 0 ? (
                weaknesses.map((w, i) => (
                  <li key={i} className="text-sm text-zinc-300 flex items-start gap-2">
                    <span className="text-red-400 mt-1">•</span>
                    {w}
                  </li>
                ))
              ) : (
                <li className="text-sm text-zinc-500 italic">
                  Nenhuma fraqueza crítica identificada
                </li>
              )}
            </ul>
          </div>
        </div>
      </Card>

      {/* Platform Selector */}
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-zinc-400 flex items-center gap-2">
          <span>Filtrar por Plataforma</span>
          {selectedPlatforms.size > 0 && (
            <Badge variant="secondary" className="text-xs">
              {selectedPlatforms.size} selecionada(s)
            </Badge>
          )}
        </h3>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((platform) => (
            <Button
              key={platform.id}
              variant={selectedPlatforms.has(platform.id) ? 'default' : 'outline'}
              size="sm"
              onClick={() => togglePlatform(platform.id)}
              className={cn(
                'rounded-full',
                selectedPlatforms.has(platform.id) 
                  ? platform.color 
                  : 'border-zinc-700 hover:bg-zinc-800'
              )}
            >
              {platform.label}
            </Button>
          ))}
          {selectedPlatforms.size > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedPlatforms(new Set())}
              className="text-zinc-500 hover:text-zinc-300"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Alerts Section */}
      <Card className="p-4 bg-zinc-900/50 border-zinc-800">
        <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm text-white">
          <AlertTriangle className="h-4 w-4 text-yellow-400" />
          Alertas ({filteredAlertas.length})
        </h3>
        <div className="space-y-2">
          {filteredAlertas.length === 0 ? (
            <div className="text-center py-4 text-zinc-500 text-sm">
              {selectedPlatforms.size > 0 
                ? '✅ Nenhum alerta para as plataformas selecionadas'
                : '✅ Nenhum alerta crítico identificado'}
            </div>
          ) : (
            filteredAlertas.map((alerta, index) => {
              const config = SEVERITY_CONFIG[alerta.severidade] || SEVERITY_CONFIG.info;
              return (
                <div
                  key={index}
                  className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                >
                  <div className="flex items-start gap-2">
                    <span className={config.color}>{config.icon}</span>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant="secondary" className={`${config.bgColor} ${config.color} border-none text-xs`}>
                          {config.label}
                        </Badge>
                        <span className="font-medium text-sm text-white">{alerta.titulo}</span>
                        {alerta.plataforma && (
                          <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-400">
                            {alerta.plataforma}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-zinc-400">{alerta.descricao}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Recommendations Section */}
      <Card className="p-4 bg-zinc-900/50 border-zinc-800">
        <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm text-white">
          <Lightbulb className="h-4 w-4 text-primary" />
          Recomendações ({filteredRecos.length})
        </h3>
        <div className="space-y-2">
          {filteredRecos.map((reco, index) => {
            const config = PRIORITY_CONFIG[reco.prioridade] || PRIORITY_CONFIG.media;
            const isExpanded = expandedRecos.has(index);
            return (
              <div
                key={index}
                className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor} cursor-pointer transition-all`}
                onClick={() => toggleRecoExpand(index)}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="font-medium text-sm text-white truncate">{reco.acao}</span>
                    <Badge className="bg-green-500/20 text-green-400 text-xs shrink-0">
                      +{(reco.ganho_estimado ?? 0).toFixed(1)}
                    </Badge>
                    {reco.plataforma && (
                      <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-400 shrink-0">
                        {reco.plataforma}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className={`${config.color} text-xs`}>
                      {config.label}
                    </Badge>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-zinc-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-zinc-500" />
                    )}
                  </div>
                </div>
                <AnimatePresence>
                  {isExpanded && reco.justificativa && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 pt-2 border-t border-zinc-700/50"
                    >
                      <p className="text-xs text-zinc-400">{reco.justificativa}</p>
                      {reco.target_relacionado && (
                        <div className="flex items-center gap-1 mt-2">
                          <Target className="h-3 w-3 text-zinc-500" />
                          <span className="text-xs text-zinc-500">{reco.target_relacionado}</span>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
        {filteredRecos.length > 0 && (
          <div className="mt-3 pt-3 border-t border-zinc-700/50 flex items-center justify-between text-xs">
            <span className="text-zinc-500">Ganho total estimado</span>
            <div className="flex items-center gap-1 text-green-400 font-bold">
              <TrendingUp className="h-3 w-3" />
              <span>+{filteredRecos.reduce((sum, r) => sum + (r.ganho_estimado ?? 0), 0).toFixed(1)}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Improvement Prompts Section */}
      {(insights?.prompt_melhoria || true) && (
        <Card className="p-4 bg-zinc-900/50 border-zinc-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2 text-sm text-white">
              <Sparkles className="h-4 w-4 text-primary" />
              Prompts de Melhoria
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={generateHybridPromptFromCategories}
              disabled={regeneratingPrompt || generatingHybridPrompt || selectedCategories.size === 0}
              className="text-zinc-500 hover:text-zinc-300"
            >
              <RefreshCw className={`h-3 w-3 mr-1 ${(regeneratingPrompt || generatingHybridPrompt) ? 'animate-spin' : ''}`} />
              Regenerar
            </Button>
          </div>

          {/* Multi-Category Selection */}
          <div className="mb-4 space-y-2">
            <p className="text-xs text-zinc-500">Combinar categorias para prompt híbrido:</p>
            <div className="flex flex-wrap gap-2">
              {PROMPT_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategories.has(cat.id);
                return (
                  <Button
                    key={cat.id}
                    variant={isSelected ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleCategory(cat.id)}
                    className={cn(
                      'rounded-full transition-all',
                      isSelected ? cat.color : 'border-zinc-700 hover:bg-zinc-800'
                    )}
                  >
                    <Icon className="h-3 w-3 mr-1" />
                    {cat.label}
                    {isSelected && <Check className="h-3 w-3 ml-1" />}
                  </Button>
                );
              })}
            </div>
            
            {selectedCategories.size > 0 && (
              <div className="flex items-center gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={generateHybridPromptFromCategories}
                  disabled={generatingHybridPrompt}
                  className="bg-gradient-to-r from-primary to-primary/80"
                >
                  {generatingHybridPrompt ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <Zap className="h-3 w-3 mr-1" />
                  )}
                  Gerar Prompt ({Array.from(selectedCategories).join(' + ')})
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedCategories(new Set());
                    setHybridPrompt(null);
                  }}
                  className="text-zinc-500"
                >
                  Limpar
                </Button>
              </div>
            )}
          </div>

          {/* Selected Categories Badge */}
          {selectedCategories.size > 0 && (
            <div className="mb-4 p-3 rounded-lg bg-zinc-800/70 border border-zinc-700">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {Array.from(selectedCategories).map(cat => {
                  const config = PROMPT_CATEGORIES.find(c => c.id === cat);
                  if (!config) return null;
                  const Icon = config.icon;
                  return (
                    <Badge key={cat} variant="secondary" className="text-xs">
                      <Icon className="h-3 w-3 mr-1" />
                      {config.label}
                    </Badge>
                  );
                })}
              </div>
              <p className="text-xs text-zinc-500 mt-2">
                Prompt otimizado combinando: {Array.from(selectedCategories).map(c => {
                  if (c === 'attention') return 'Atenção Visual';
                  if (c === 'target') return 'Compatibilidade Target';
                  if (c === 'platform') return 'Otimização Plataforma';
                  return c;
                }).join(', ')}
              </p>
            </div>
          )}

          {insights?.prompt_melhoria?.foco_principal && selectedCategories.size === 0 && (
            <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
              <p className="text-xs text-zinc-400 mb-1">Foco Principal:</p>
              <p className="text-sm text-primary font-medium">{insights.prompt_melhoria.foco_principal}</p>
            </div>
          )}

          <div className="space-y-3">
            {/* Portuguese Prompt */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs border-zinc-700">Português</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyCurrentPrompt('pt')}
                  className="h-7 text-xs"
                  disabled={!getCurrentPrompt('pt')}
                >
                  {copiedPrompt === 'pt' ? (
                    <Check className="h-3 w-3 mr-1 text-green-400" />
                  ) : (
                    <Copy className="h-3 w-3 mr-1" />
                  )}
                  Copiar
                </Button>
              </div>
              <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 text-sm text-zinc-300 font-mono leading-relaxed min-h-[60px]">
                {generatingHybridPrompt ? (
                  <div className="flex items-center gap-2 text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Gerando prompt híbrido...
                  </div>
                ) : (
                  getCurrentPrompt('pt') || <span className="text-zinc-500 italic">Selecione categorias acima e clique em "Gerar Prompt"</span>
                )}
              </div>
            </div>

            {/* English Prompt */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs border-zinc-700">English</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyCurrentPrompt('en')}
                  className="h-7 text-xs"
                  disabled={!getCurrentPrompt('en')}
                >
                  {copiedPrompt === 'en' ? (
                    <Check className="h-3 w-3 mr-1 text-green-400" />
                  ) : (
                    <Copy className="h-3 w-3 mr-1" />
                  )}
                  Copiar
                </Button>
              </div>
              <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 text-sm text-zinc-300 font-mono leading-relaxed min-h-[60px]">
                {generatingHybridPrompt ? (
                  <div className="flex items-center gap-2 text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating hybrid prompt...
                  </div>
                ) : (
                  getCurrentPrompt('en') || <span className="text-zinc-500 italic">Select categories above and click "Gerar Prompt"</span>
                )}
              </div>
            </div>
          </div>

          {insights?.prompt_melhoria?.instrucoes && insights.prompt_melhoria.instrucoes.length > 0 && selectedCategories.size === 0 && (
            <div className="mt-4 pt-4 border-t border-zinc-700/50">
              <p className="text-xs text-zinc-500 mb-2">Instruções adicionais:</p>
              <ul className="space-y-1">
                {insights.prompt_melhoria.instrucoes.map((inst, i) => (
                  <li key={i} className="text-xs text-zinc-400 flex items-start gap-2">
                    <span className="text-primary">→</span>
                    {inst}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
