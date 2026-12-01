import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  MessageSquare,
  Brain,
  Accessibility,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  Target,
  Sparkles,
  TrendingUp,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface MatchDetail {
  score?: number | null;
  motivo?: string;
}

interface Recommendation {
  area?: string;
  target_attribute_violated?: string;
  detected_feature?: string;
  action?: string;
  priority?: 'High' | 'Medium' | 'Low' | string;
}

interface TargetMatch {
  target_id: string;
  target_name: string;
  match_score: number | null;
  profile_status?: 'incomplete' | 'complete' | string;
  profile_message?: string;
  detalhamento_match?: {
    visual_fit?: MatchDetail;
    semantic_fit?: MatchDetail;
    psych_fit?: MatchDetail;
    accessibility_fit?: MatchDetail;
  };
  recommendations_dev_ready?: Recommendation[];
  ab_test_hypothesis?: string;
}

interface GlobalInsights {
  atributo_mais_ignorado?: string;
  atributo_melhor_atendido?: string;
}

interface DynamicResonanceResultsProps {
  results:
    | {
        analise_comparativa: TargetMatch[];
        global_insights: GlobalInsights;
        meta?: any;
      }
    | null;
  isLoading?: boolean;
  onAverageScoreCalculated?: (avgScore: number) => void;
}

const isFiniteNumber = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n);
};

const normalizeScore = (s: unknown): number => {
  const n = typeof s === 'number' ? s : Number(s);
  if (!Number.isFinite(n)) return 0;
  // AI sometimes returns 0-1 decimals; normalize to 0-100
  return n < 2 ? n * 100 : n;
};

const getScoreColor = (score: number) => {
  if (score >= 80) return 'text-green-500';
  if (score >= 60) return 'text-yellow-500';
  if (score >= 40) return 'text-orange-500';
  return 'text-red-500';
};

const formatAttributeLabel = (attr?: string): string => {
  if (!attr) return 'N/A';

  const labelMap: Record<string, string> = {
    accessibility_needs: 'Necessidades de Acessibilidade',
    visual_preferences: 'Preferências Visuais',
    pain_points: 'Dores e Frustrações',
    motivations: 'Motivações',
    psychological_drivers: 'Drivers Psicológicos',
    'motivations/pain_points': 'Motivações e Dores',
    visual_fit: 'Adequação Visual',
    semantic_fit: 'Adequação Semântica',
    psych_fit: 'Adequação Psicológica',
    accessibility_fit: 'Adequação de Acessibilidade',
  };
  return labelMap[attr] || attr.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
};

const getScoreBg = (score: number) => {
  if (score >= 80) return 'bg-green-500/10 border-green-500/30';
  if (score >= 60) return 'bg-yellow-500/10 border-yellow-500/30';
  if (score >= 40) return 'bg-orange-500/10 border-orange-500/30';
  return 'bg-red-500/10 border-red-500/30';
};

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'High':
      return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'Medium':
      return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'Low':
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

const matchDimensionTooltips: Record<string, Record<string, string>> = {
  'Match Visual': {
    pt: 'Avalia o quanto o estilo visual do criativo (cores, layout, tipografia, formato) está alinhado com as preferências visuais declaradas do target.',
    en: 'Evaluates how well the creative\'s visual style (colors, layout, typography, format) aligns with the target\'s declared visual preferences.',
  },
  'Match Semântico': {
    pt: 'Analisa se a mensagem, texto e conteúdo do criativo abordam as dores (pain points), motivações e necessidades reais do target.',
    en: 'Analyzes whether the creative\'s message, text and content address the target\'s real pain points, motivations and needs.',
  },
  'Match Psicológico': {
    pt: 'Mede a presença de gatilhos psicológicos (prova social, autoridade, escassez, reciprocidade) que ressoam com os drivers psicológicos do target.',
    en: 'Measures the presence of psychological triggers (social proof, authority, scarcity, reciprocity) that resonate with the target\'s psychological drivers.',
  },
  'Acessibilidade': {
    pt: 'Verifica conformidade com critérios de acessibilidade (contraste, legibilidade, tamanho de fonte, hierarquia visual) conforme as necessidades declaradas do target.',
    en: 'Checks compliance with accessibility criteria (contrast, readability, font size, visual hierarchy) according to the target\'s declared needs.',
  },
};

const matchLabelTranslations: Record<string, Record<string, string>> = {
  'Match Visual': { pt: 'Match Visual', en: 'Visual Match' },
  'Match Semântico': { pt: 'Match Semântico', en: 'Semantic Match' },
  'Match Psicológico': { pt: 'Match Psicológico', en: 'Psychological Match' },
  'Acessibilidade': { pt: 'Acessibilidade', en: 'Accessibility' },
};

const MatchDimensionCard = ({
  icon: Icon,
  label,
  detail,
  weight,
}: {
  icon: any;
  label: string;
  detail?: MatchDetail;
  weight: string;
}) => {
  const { language, t } = useLanguage();
  const hasScore = isFiniteNumber(detail?.score);
  const score = hasScore ? Math.round(normalizeScore(detail?.score)) : null;
  const translatedLabel = matchLabelTranslations[label]?.[language] || label;
  const tooltip = matchDimensionTooltips[label]?.[language] || label;

  return (
    <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
      <div className="flex items-center justify-between mb-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-2 cursor-help">
              <Icon className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">{translatedLabel}</span>
              <span className="text-xs text-muted-foreground">({weight})</span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-xs">
            {tooltip}
          </TooltipContent>
        </Tooltip>
        <span className={cn('font-bold text-lg', score === null ? 'text-muted-foreground' : getScoreColor(score))}>
          {score === null ? '—' : score}
        </span>
      </div>
      <Progress value={score ?? 0} className="h-1.5 mb-2" />
      {detail?.motivo ? (
        <p className="text-xs text-muted-foreground leading-relaxed">{detail.motivo}</p>
      ) : (
        <p className="text-xs text-muted-foreground leading-relaxed">{t('resonance.noDetails')}</p>
      )}
    </div>
  );
};

const TargetMatchCard = ({ match }: { match: TargetMatch }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { t } = useLanguage();

  const hasScore = match.match_score !== null && match.match_score !== undefined && isFiniteNumber(match.match_score);
  const score = hasScore ? Math.round(normalizeScore(match.match_score)) : null;
  const isIncomplete = match.profile_status === 'incomplete' || !hasScore;

  const getScoreCircleColor = (s: number | null) => {
    if (s === null) return 'bg-muted/20 border-border/50 text-muted-foreground';
    if (s >= 80) return 'bg-green-500/15 border-green-500/40 text-green-400';
    if (s >= 60) return 'bg-yellow-500/15 border-yellow-500/40 text-yellow-500';
    if (s >= 40) return 'bg-orange-500/15 border-orange-500/40 text-orange-500';
    return 'bg-red-500/15 border-red-500/40 text-red-500';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-zinc-800 bg-zinc-900/80 overflow-hidden transition-all hover:border-zinc-700"
    >
      {/* Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsExpanded(!isExpanded)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setIsExpanded((v) => !v);
        }}
        className="w-full p-4 flex items-center justify-between hover:bg-zinc-800/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-4">
          <div
            className={cn(
              'w-14 h-14 rounded-full flex items-center justify-center font-bold text-xl border-2',
              getScoreCircleColor(score)
            )}
          >
            {score === null ? '—' : score}
          </div>
          <div className="text-left">
            <h3 className="font-semibold text-white text-base">{match.target_name}</h3>
            <div
              role="button"
              tabIndex={0}
              className="text-xs text-zinc-500 hover:text-primary flex items-center gap-1 mt-0.5 transition-colors"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(!isExpanded);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  setIsExpanded((v) => !v);
                }
              }}
            >
              <span>{(match.recommendations_dev_ready || []).length} {t('resonance.recommendations')}</span>
              <ChevronRight className={cn('w-3 h-3 transition-transform', isExpanded && 'rotate-90')} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isIncomplete ? (
            <Badge variant="outline" className="bg-muted/10 text-muted-foreground border-border/40 text-xs">
              <AlertCircle className="w-3 h-3 mr-1" />
              {t('resonance.incomplete')}
            </Badge>
          ) : (score ?? 0) >= 70 ? (
            <Badge variant="outline" className="bg-green-500/10 text-green-400 border-green-500/30 text-xs">
              <CheckCircle className="w-3 h-3 mr-1" />
              {t('resonance.highMatch')}
            </Badge>
          ) : (score ?? 0) >= 50 ? (
            <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/30 text-xs">
              <AlertTriangle className="w-3 h-3 mr-1" />
              {t('resonance.partialMatch')}
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-red-500/10 text-red-400 border-red-500/30 text-xs">
              <AlertTriangle className="w-3 h-3 mr-1" />
               {t('resonance.lowMatch')}
            </Badge>
          )}

          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-zinc-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-500" />
          )}
        </div>
      </div>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-4 pt-0 space-y-4">
              {isIncomplete ? (
                <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <h4 className="text-sm font-medium flex items-center gap-2 mb-1 text-foreground">
                    <AlertCircle className="w-4 h-4 text-primary" />
                    {t('resonance.defineTarget')}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {match.profile_message ||
                      'Este target não possui informações suficientes (descrição, dores, motivações, preferências visuais).'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Match Dimensions */}
                  {match.detalhamento_match && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {match.detalhamento_match.visual_fit && (
                        <MatchDimensionCard icon={Eye} label="Match Visual" detail={match.detalhamento_match.visual_fit} weight="25%" />
                      )}
                      {match.detalhamento_match.semantic_fit && (
                        <MatchDimensionCard
                          icon={MessageSquare}
                          label="Match Semântico"
                          detail={match.detalhamento_match.semantic_fit}
                          weight="30%"
                        />
                      )}
                      {match.detalhamento_match.psych_fit && (
                        <MatchDimensionCard icon={Brain} label="Match Psicológico" detail={match.detalhamento_match.psych_fit} weight="30%" />
                      )}
                      {match.detalhamento_match.accessibility_fit && (
                        <MatchDimensionCard
                          icon={Accessibility}
                          label="Acessibilidade"
                          detail={match.detalhamento_match.accessibility_fit}
                          weight="15%"
                        />
                      )}
                    </div>
                  )}

                  {/* Recommendations */}
                  {(match.recommendations_dev_ready || []).length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-yellow-500" />
                        {t('resonance.devReady')}
                      </h4>
                      <div className="space-y-2">
                        {(match.recommendations_dev_ready || []).map((rec, idx) => (
                          <div key={idx} className="p-3 rounded-lg bg-background/50 border border-border/50">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <Badge variant="outline" className="text-xs">
                                {rec.area}
                              </Badge>
                              <Badge className={cn('text-xs', getPriorityColor(String(rec.priority || '')))}>
                                {rec.priority}
                              </Badge>
                            </div>
                            {rec.target_attribute_violated && (
                              <p className="text-xs text-muted-foreground mb-1">
                                <strong>{t('resonance.violation')}:</strong> {rec.target_attribute_violated}
                              </p>
                            )}
                            {rec.detected_feature && (
                              <p className="text-xs text-muted-foreground mb-1">
                                <strong>{t('resonance.detected')}:</strong> {rec.detected_feature}
                              </p>
                            )}
                            {rec.action && (
                              <p className="text-sm text-foreground">
                                <strong>{t('resonance.action')}:</strong> {rec.action}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* AB Test Hypothesis */}
                  {match.ab_test_hypothesis && (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Sparkles className="w-4 h-4 text-primary" />
                        {t('resonance.abTestHypothesis')}
                      </h4>
                      <p className="text-sm text-muted-foreground">{match.ab_test_hypothesis}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export const DynamicResonanceResults = ({ results, isLoading, onAverageScoreCalculated }: DynamicResonanceResultsProps) => {
  const { t } = useLanguage();
  const matches = results?.analise_comparativa || [];
  const scoredMatches = matches.filter((m) => m.match_score !== null && m.match_score !== undefined && isFiniteNumber(m.match_score));
  const incompleteCount = matches.length - scoredMatches.length;

  // Calculate average score (normalize decimals 0-1 → 0-100), ignoring incomplete targets
  const averageScore = scoredMatches.length
    ? Math.round(scoredMatches.reduce((sum, m) => sum + normalizeScore(m.match_score), 0) / scoredMatches.length)
    : null;

  useEffect(() => {
    if (averageScore !== null && onAverageScoreCalculated) {
      onAverageScoreCalculated(averageScore);
    }
  }, [averageScore, onAverageScoreCalculated]);

  if (isLoading) {
    return (
      <Card className="border-border/50">
        <CardContent className="p-8">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-muted-foreground">{t('resonance.analyzingTargets')}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!results || !Array.isArray(results.analise_comparativa)) {
    return (
      <Card className="border-border/50">
        <CardContent className="p-8">
          <div className="flex flex-col items-center justify-center gap-4 text-center">
            <Target className="w-12 h-12 text-muted-foreground/50" />
            <div>
               <h3 className="font-medium text-foreground mb-1">{t('resonance.noAnalysis')}</h3>
               <p className="text-sm text-muted-foreground">{t('resonance.runAnalysis')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (scoredMatches.length === 0) {
    return (
      <div className="space-y-4">
        <Card className="border border-primary/20 bg-muted/20">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <AlertCircle className="w-5 h-5 text-primary mt-0.5" />
              <div className="flex-1">
                <h3 className="font-semibold text-foreground">Ressonância indisponível (targets incompletos)</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Nenhum target possui informações suficientes para calcular compatibilidade. Adicione descrição/insumos e use “Analisar Target”.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild variant="outline">
                    <Link to="/targets">{t('resonance.goToTargets')}</Link>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Targets ({matches.length})</h3>
          {matches.map((m) => (
            <TargetMatchCard key={m.target_id} match={m} />
          ))}
        </div>
      </div>
    );
  }

  const sortedMatches = [...matches].sort((a, b) => {
    const aHas = a.match_score !== null && a.match_score !== undefined && isFiniteNumber(a.match_score);
    const bHas = b.match_score !== null && b.match_score !== undefined && isFiniteNumber(b.match_score);
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    return normalizeScore(b.match_score) - normalizeScore(a.match_score);
  });

  const giWeak = formatAttributeLabel(results.global_insights?.atributo_mais_ignorado);
  const giStrong = formatAttributeLabel(results.global_insights?.atributo_melhor_atendido);

  return (
    <div className="space-y-4">
      {/* Average Score Hero */}
      <Card className="border border-primary/30 bg-zinc-900/90">
        <CardContent className="p-5">
          <div className="flex items-center gap-5">
            <div
              className={cn(
                'w-20 h-20 rounded-full flex items-center justify-center font-bold text-3xl border-4 flex-shrink-0',
                getScoreBg(averageScore ?? 0),
                getScoreColor(averageScore ?? 0)
              )}
            >
              {averageScore}
            </div>

            <div className="flex-1 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2 text-white">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  Score Médio
                </h2>
                <p className="text-sm text-zinc-500">
                  Média em {scoredMatches.length} target{scoredMatches.length > 1 ? 's' : ''}
                  {incompleteCount > 0 ? ` ( ${incompleteCount} incompleto${incompleteCount > 1 ? 's' : ''} )` : ''}
                </p>
              </div>

              <Badge
                className={cn(
                  'text-sm px-3 py-1.5 ml-4',
                  (averageScore ?? 0) >= 70
                    ? 'bg-green-500/10 text-green-400 border border-green-500/30'
                    : (averageScore ?? 0) >= 50
                      ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/30'
                      : 'bg-red-500/10 text-red-400 border border-red-500/30'
                )}
              >
                {(averageScore ?? 0) >= 70 ? 'Boa Compatibilidade' : (averageScore ?? 0) >= 50 ? 'Compatibilidade Parcial' : 'Baixa Compatibilidade'}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Global Insights */}
      <Card className="border border-zinc-800 bg-zinc-900/90">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 text-white">
            <Sparkles className="w-4 h-4 text-primary" />
            Insights Globais
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative p-4 rounded-lg bg-zinc-800/60 border border-zinc-700/50 overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500" />
              <div className="flex items-start gap-3 pl-2">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Ponto Mais Fraco</p>
                  <p className="font-semibold text-red-400">{giWeak}</p>
                  <p className="text-xs text-zinc-500 mt-1">Atributo menos atendido no criativo</p>
                </div>
              </div>
            </div>

            <div className="relative p-4 rounded-lg bg-zinc-800/60 border border-zinc-700/50 overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-green-500" />
              <div className="flex items-start gap-3 pl-2">
                <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Ponto Mais Forte</p>
                  <p className="font-semibold text-green-400">{giStrong}</p>
                  <p className="text-xs text-zinc-500 mt-1">Atributo melhor atendido no criativo</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Target Matches */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Compatibilidade por Target ({sortedMatches.length})</h3>
        {sortedMatches.map((match) => (
          <TargetMatchCard key={match.target_id} match={match} />
        ))}
      </div>
    </div>
  );
};
