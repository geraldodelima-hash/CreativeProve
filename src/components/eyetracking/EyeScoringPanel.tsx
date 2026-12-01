import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { EyeScoringModule } from '@/hooks/useEyeTrackingCache';
import { Eye, Route, Brain, GitBranch, Award, CheckCircle, AlertCircle, XCircle, Target, Zap, HelpCircle, type LucideIcon } from 'lucide-react';

interface EyeScoringPanelProps {
  scoring: EyeScoringModule;
  globalScore: number;
}

const getGrade = (score: number): { grade: string; color: string } => {
  if (score >= 90) return { grade: 'A+', color: 'text-emerald-400' };
  if (score >= 80) return { grade: 'A', color: 'text-emerald-500' };
  if (score >= 70) return { grade: 'B', color: 'text-blue-400' };
  if (score >= 60) return { grade: 'C', color: 'text-yellow-400' };
  if (score >= 50) return { grade: 'D', color: 'text-orange-400' };
  return { grade: 'F', color: 'text-red-400' };
};

const getScoreIcon = (score: number) => {
  if (score >= 70) return <CheckCircle className="h-4 w-4 text-emerald-400" />;
  if (score >= 50) return <AlertCircle className="h-4 w-4 text-yellow-400" />;
  return <XCircle className="h-4 w-4 text-red-400" />;
};

const getScoreColor = (score: number): string => {
  if (score >= 70) return 'bg-emerald-500';
  if (score >= 50) return 'bg-yellow-500';
  return 'bg-red-500';
};

const metricConfig: Record<string, { label: string; icon: LucideIcon; description: string }> = {
  gravidade_visual: {
    label: 'Gravidade Visual',
    icon: Eye,
    description: 'Força do ponto focal principal'
  },
  fluxo_informacao: {
    label: 'Fluxo de Informação',
    icon: Route,
    description: 'Facilidade de navegação visual'
  },
  fluidez_cognitiva: {
    label: 'Fluidez Cognitiva',
    icon: Zap,
    description: 'Fluidez do caminho visual (sem ping-pong)'
  },
  atencao_produto: {
    label: 'Atenção ao Produto',
    icon: Target,
    description: 'Produto nos primeiros pontos do scanpath'
  },
  carga_cognitiva: {
    label: 'Carga Cognitiva',
    icon: Brain,
    description: 'Esforço mental para processar'
  },
  coerencia_caminho: {
    label: 'Coerência do Caminho',
    icon: GitBranch,
    description: 'Lógica do fluxo visual'
  },
  lembranca_marca: {
    label: 'Lembrança de Marca',
    icon: Award,
    description: 'Probabilidade de recall do logo'
  }
};

export const EyeScoringPanel = ({ scoring, globalScore }: EyeScoringPanelProps) => {
  const { grade, color } = getGrade(globalScore);
  
  const metrics = Object.entries(scoring) as [keyof EyeScoringModule, { score: number; reason: string }][];
  
  return (
    <div className="space-y-4">
      {/* Global Score Card */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card className="glass-card p-6 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10" />
          <div className="relative">
            <h3 className="text-sm text-muted-foreground mb-2">Global Score</h3>
            <div className="flex items-center justify-center gap-4">
              <div className="relative">
                <svg className="w-24 h-24 -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-muted/20"
                  />
                  <motion.circle
                    cx="48"
                    cy="48"
                    r="40"
                    fill="none"
                    stroke="url(#scoreGradient)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(globalScore / 100) * 251.2} 251.2`}
                    initial={{ strokeDasharray: "0 251.2" }}
                    animate={{ strokeDasharray: `${(globalScore / 100) * 251.2} 251.2` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  />
                  <defs>
                    <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-2xl font-bold">{globalScore}</span>
                </div>
              </div>
              <div className="text-left">
                <div className={`text-4xl font-bold ${color}`}>{grade}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {globalScore >= 70 ? 'Bom desempenho' : globalScore >= 50 ? 'Pode melhorar' : 'Precisa otimização'}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>
      
      {/* Individual Metrics */}
      <div className="space-y-3">
        {metrics.map(([key, metric], index) => {
          // Skip if metric is invalid or missing required fields
          if (!metric || typeof metric.score !== 'number') return null;
          
          const config = metricConfig[key] || {
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
            icon: HelpCircle,
            description: 'Métrica adicional'
          };
          const Icon = config.icon;
          
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="glass-card p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
                      <Icon className="h-4 w-4 text-purple-300" />
                    </div>
                    <div>
                      <h4 className="text-sm font-medium">{config.label}</h4>
                      <p className="text-[10px] text-muted-foreground">{config.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getScoreIcon(metric.score)}
                    <span className="text-lg font-bold">{metric.score}</span>
                  </div>
                </div>
                
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden mb-2">
                  <motion.div
                    className={`h-full ${getScoreColor(metric.score)}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${metric.score}%` }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                  />
                </div>
                
                <p className="text-xs text-muted-foreground italic">
                  "{metric.reason}"
                </p>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
