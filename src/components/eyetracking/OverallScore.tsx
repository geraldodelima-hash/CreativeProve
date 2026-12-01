import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { AdvancedMetrics } from '@/hooks/useEyeTrackingCache';
import { Award, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface OverallScoreProps {
  metrics: AdvancedMetrics;
  coherence: number;
  globalScore?: number; // v8 score from AI
}

export const OverallScore = ({ metrics, coherence, globalScore }: OverallScoreProps) => {
  // Use v8 globalScore if available, otherwise calculate from metrics
  const calculateOverallScore = (): number => {
    if (globalScore && globalScore > 0) {
      return globalScore;
    }
    
    const scores = [
      metrics.visualGravity * 0.15,
      metrics.informationFlowIndex * 0.12,
      (100 - metrics.cognitiveLoadRatio) * 0.1,
      metrics.eyePathCoherence * 0.13,
      (100 - metrics.attentionWasteIndex) * 0.1,
      metrics.brandRecallStrength * 0.15,
      metrics.platformComplianceScore * 0.1,
      metrics.promiseFulfillmentIndex * 0.1,
      metrics.contextIntegrityScore * 0.05
    ];
    
    return Math.round(scores.reduce((a, b) => a + b, 0));
  };

  const overallScore = calculateOverallScore();

  const getScoreGrade = (score: number): { grade: string; label: string; color: string } => {
    if (score >= 90) return { grade: 'A+', label: 'Excepcional', color: 'from-green-500 to-emerald-600' };
    if (score >= 80) return { grade: 'A', label: 'Excelente', color: 'from-green-500 to-green-600' };
    if (score >= 70) return { grade: 'B', label: 'Bom', color: 'from-blue-500 to-blue-600' };
    if (score >= 60) return { grade: 'C', label: 'Satisfatório', color: 'from-amber-500 to-amber-600' };
    if (score >= 50) return { grade: 'D', label: 'Médio', color: 'from-orange-500 to-orange-600' };
    return { grade: 'F', label: 'A melhorar', color: 'from-red-500 to-red-600' };
  };

  const scoreData = getScoreGrade(overallScore);

  const getTrendIcon = (value: number) => {
    if (value >= 75) return <TrendingUp className="h-4 w-4 text-green-400" />;
    if (value >= 50) return <Minus className="h-4 w-4 text-amber-400" />;
    return <TrendingDown className="h-4 w-4 text-red-400" />;
  };

  const keyInsights = [
    {
      label: 'Atenção visual',
      value: metrics.visualGravity,
      description: 'Capacidade de capturar o olhar'
    },
    {
      label: 'Memorização de marca',
      value: metrics.brandRecallStrength,
      description: 'Força da lembrança de marca'
    },
    {
      label: 'Fluidez cognitiva',
      value: 100 - metrics.cognitiveLoadRatio,
      description: 'Facilidade de compreensão'
    },
    {
      label: 'Eficiência de atenção',
      value: 100 - metrics.attentionWasteIndex,
      description: 'Otimização do olhar'
    }
  ];

  return (
    <div className="space-y-4">
      {/* Overall Score Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Card className={`glass-card p-6 bg-gradient-to-br ${scoreData.color}/10 border-${scoreData.color}/30`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-full bg-gradient-to-br ${scoreData.color}/20`}>
                <Award className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-muted-foreground">Pontuação Global</h3>
                <p className="text-xs text-muted-foreground/70">Índice Criativo Converged</p>
              </div>
            </div>
            <div className="text-right">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.3, type: 'spring', stiffness: 200 }}
                className="text-5xl font-bold"
              >
                {overallScore}
              </motion.div>
              <Badge className={`mt-1 bg-gradient-to-r ${scoreData.color}`}>
                {scoreData.grade} • {scoreData.label}
              </Badge>
            </div>
          </div>
          <Progress value={overallScore} className="h-3" />
        </Card>
      </motion.div>

      {/* Key Insights */}
      <div className="grid grid-cols-2 gap-3">
        {keyInsights.map((insight, index) => (
          <motion.div
            key={insight.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 + index * 0.1 }}
          >
            <Card className="glass-card p-4 hover:bg-accent/20 transition-all">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-xs font-medium">{insight.label}</p>
                  <p className="text-[10px] text-muted-foreground">{insight.description}</p>
                </div>
                {getTrendIcon(insight.value)}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">{Math.round(insight.value)}</span>
                <span className="text-xs text-muted-foreground">/100</span>
              </div>
              <Progress value={insight.value} className="h-1.5 mt-2" />
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Performance Breakdown */}
      <Card className="glass-card p-4">
        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-purple-400" />
          Distribuição de Performance
        </h4>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Atração visual (15%)</span>
            <span className="font-medium">{Math.round(metrics.visualGravity * 0.15)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Memorização de marca (15%)</span>
            <span className="font-medium">{Math.round(metrics.brandRecallStrength * 0.15)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Coerência visual (13%)</span>
            <span className="font-medium">{Math.round(metrics.eyePathCoherence * 0.13)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Fluidez do percurso (12%)</span>
            <span className="font-medium">{Math.round(metrics.informationFlowIndex * 0.12)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Otimizações diversas (45%)</span>
            <span className="font-medium">{overallScore - Math.round(
              metrics.visualGravity * 0.15 +
              metrics.brandRecallStrength * 0.15 +
              metrics.eyePathCoherence * 0.13 +
              metrics.informationFlowIndex * 0.12
            )}</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
