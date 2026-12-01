import { motion } from 'framer-motion';
import { Eye, Clock, Zap, Target, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { EyeTrackingAnalysis } from '@/hooks/useEyeTrackingCache';

interface MetricsPanelProps {
  analysis: EyeTrackingAnalysis;
}

export const MetricsPanel = ({ analysis }: MetricsPanelProps) => {
  const atomCount = analysis.atoms.length;
  const avgIntensity = atomCount ? analysis.atoms.reduce((acc, atom) => acc + atom.intensity, 0) / atomCount : 0;
  const avgConfidence = atomCount ? analysis.atoms.reduce((acc, atom) => acc + atom.confidence, 0) / atomCount : 0;

  const metrics = [
    {
      icon: Eye,
      label: 'Zonas de Atenção',
      value: analysis.atoms.length,
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10'
    },
    {
      icon: Clock,
      label: 'Tempo de Leitura',
      value: `${analysis.readingTime}s`,
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/10'
    },
    {
      icon: Zap,
      label: 'Intensidade Média',
      value: `${Math.round(avgIntensity)}%`,
      color: 'text-pink-400',
      bgColor: 'bg-pink-500/10'
    },
    {
      icon: Target,
      label: 'Coerência Visual',
      value: `${analysis.coherence}%`,
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10'
    }
  ];

  return (
    <div className="space-y-4">
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3">
        {metrics.map((metric, index) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="glass-card border-border/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${metric.bgColor}`}>
                    <metric.icon className={`h-5 w-5 ${metric.color}`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground">{metric.label}</p>
                    <p className="text-xl font-bold text-foreground">{metric.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Coherence Details */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-purple-400" />
              Coerência do Caminho Ocular
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-muted-foreground">Coerência</span>
                <span className="font-medium text-foreground">{analysis.coherence}%</span>
              </div>
              <Progress value={analysis.coherence} className="h-2" />
            </div>
            
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-muted-foreground">Confiança</span>
                <span className="font-medium text-foreground">{Math.round(avgConfidence)}%</span>
              </div>
              <Progress value={avgConfidence} className="h-2" />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Recommendations */}
      {analysis.recommendations.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Recomendações</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {analysis.recommendations.map((rec, index) => (
                  <motion.li
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.8 + index * 0.1 }}
                    className="text-xs text-muted-foreground flex items-start gap-2"
                  >
                    <span className="text-pink-400 mt-1">•</span>
                    <span>{rec}</span>
                  </motion.li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
};