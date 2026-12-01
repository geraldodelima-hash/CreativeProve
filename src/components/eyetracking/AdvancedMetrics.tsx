import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { AdvancedMetrics as AdvancedMetricsType } from '@/hooks/useEyeTrackingCache';
import { 
  Eye, 
  Zap, 
  Brain, 
  Route, 
  AlertTriangle, 
  Award, 
  CheckCircle2, 
  Target,
  TrendingUp
} from 'lucide-react';

interface AdvancedMetricsProps {
  metrics: AdvancedMetricsType;
}

const MetricCard = ({ 
  icon: Icon, 
  label, 
  value, 
  description, 
  color = 'purple'
}: { 
  icon: any; 
  label: string; 
  value: number; 
  description: string;
  color?: 'purple' | 'blue' | 'pink' | 'green' | 'amber' | 'red';
}) => {
  const colorMap = {
    purple: 'from-purple-500 to-purple-600',
    blue: 'from-blue-500 to-blue-600',
    pink: 'from-pink-500 to-pink-600',
    green: 'from-green-500 to-green-600',
    amber: 'from-amber-500 to-amber-600',
    red: 'from-red-500 to-red-600'
  };

  return (
    <Card className="glass-card p-4 hover:bg-accent/20 transition-all">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg bg-gradient-to-br ${colorMap[color]}/20`}>
          <Icon className={`h-5 w-5 text-${color}-300`} />
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{label}</p>
            <span className="text-lg font-bold">{value}</span>
          </div>
          <Progress value={value} className="h-2" />
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
    </Card>
  );
};

export const AdvancedMetrics = ({ metrics }: AdvancedMetricsProps) => {
  const metricsData = [
    {
      icon: Eye,
      label: 'Gravidade Visual',
      value: metrics.visualGravity,
      description: 'Força de atração do foco principal',
      color: 'purple' as const
    },
    {
      icon: Zap,
      label: 'Fluxo de Informação',
      value: metrics.informationFlowIndex,
      description: 'Fluidez do percurso visual',
      color: 'blue' as const
    },
    {
      icon: Brain,
      label: 'Carga Cognitiva',
      value: metrics.cognitiveLoadRatio,
      description: 'Carga cognitiva percebida',
      color: 'pink' as const
    },
    {
      icon: Route,
      label: 'Coerência do Caminho Ocular',
      value: metrics.eyePathCoherence,
      description: 'Coerência do caminho ocular',
      color: 'purple' as const
    },
    {
      icon: AlertTriangle,
      label: 'Desperdício de Atenção',
      value: metrics.attentionWasteIndex,
      description: 'Parte de atenção não estratégica',
      color: 'amber' as const
    },
    {
      icon: Award,
      label: 'Lembrança de Marca',
      value: metrics.brandRecallStrength,
      description: 'Força de memorização de marca',
      color: 'green' as const
    },
    {
      icon: CheckCircle2,
      label: 'Conformidade com Plataforma',
      value: metrics.platformComplianceScore,
      description: 'Conformidade com melhores práticas',
      color: 'blue' as const
    },
    {
      icon: Target,
      label: 'Cumprimento da Promessa',
      value: metrics.promiseFulfillmentIndex,
      description: 'Coerência promessa-execução',
      color: 'green' as const
    },
    {
      icon: TrendingUp,
      label: 'Integridade Contextual',
      value: metrics.contextIntegrityScore,
      description: 'Performance em contexto real',
      color: 'purple' as const
    }
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
          <Brain className="h-5 w-5 text-purple-300" />
        </div>
        <div>
          <h3 className="font-semibold">Métricas Avançadas v7.1</h3>
          <p className="text-xs text-muted-foreground">
            Análise cognitiva e atenção visual
          </p>
        </div>
      </div>

      <div className="grid gap-3">
        {metricsData.map((metric, index) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <MetricCard {...metric} />
          </motion.div>
        ))}
      </div>
    </div>
  );
};
