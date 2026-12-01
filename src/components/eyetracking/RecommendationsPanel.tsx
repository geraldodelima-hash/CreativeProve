import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Lightbulb, TrendingUp, AlertCircle } from 'lucide-react';

interface RecommendationsPanelProps {
  recommendations: string[];
  metrics?: {
    visualGravity?: number;
    attentionWasteIndex?: number;
    brandRecallStrength?: number;
  };
}

export const RecommendationsPanel = ({ 
  recommendations, 
  metrics 
}: RecommendationsPanelProps) => {
  const getPriorityLevel = (rec: string): 'high' | 'medium' | 'low' => {
    const lowerRec = rec.toLowerCase();
    if (lowerRec.includes('cta') || lowerRec.includes('logo') || lowerRec.includes('crucial')) {
      return 'high';
    }
    if (lowerRec.includes('considere') || lowerRec.includes('pode melhorar')) {
      return 'medium';
    }
    return 'low';
  };

  const getPriorityColor = (priority: 'high' | 'medium' | 'low') => {
    switch (priority) {
      case 'high':
        return 'destructive';
      case 'medium':
        return 'default';
      case 'low':
        return 'secondary';
    }
  };

  const getPriorityLabel = (priority: 'high' | 'medium' | 'low') => {
    switch (priority) {
      case 'high':
        return 'Prioritaire';
      case 'medium':
        return 'Important';
      case 'low':
        return 'Suggestion';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/20">
          <Lightbulb className="h-5 w-5 text-amber-300" />
        </div>
        <div>
          <h3 className="font-semibold">Recomendações Inteligentes</h3>
          <p className="text-xs text-muted-foreground">
            Otimizações baseadas em rastreamento ocular
          </p>
        </div>
      </div>

      {/* Quick Insights */}
      {metrics && (
        <Card className="glass-card p-4 border-amber-500/30">
          <div className="flex items-start gap-3 mb-3">
            <TrendingUp className="h-5 w-5 text-amber-400 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-medium mb-2">Impacto Potencial</h4>
              <div className="space-y-1 text-xs text-muted-foreground">
                {(metrics.visualGravity ?? 0) < 60 && (
                  <p>• Renforcer le focus principal: +{Math.round((100 - (metrics.visualGravity ?? 0)) * 0.4)} pts</p>
                )}
                {(metrics.attentionWasteIndex ?? 0) > 40 && (
                  <p>• Réduire les distractions: +{Math.round((metrics.attentionWasteIndex ?? 0) * 0.3)} pts</p>
                )}
                {(metrics.brandRecallStrength ?? 0) < 70 && (
                  <p>• Améliorer la visibilité marque: +{Math.round((100 - (metrics.brandRecallStrength ?? 0)) * 0.5)} pts</p>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Recommendations List */}
      <div className="space-y-3">
        {recommendations.map((rec, index) => {
          const priority = getPriorityLevel(rec);
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="glass-card p-4 hover:bg-accent/30 transition-all">
                <div className="flex items-start gap-3">
                  <AlertCircle className={`h-5 w-5 mt-0.5 ${
                    priority === 'high' ? 'text-red-400' :
                    priority === 'medium' ? 'text-amber-400' :
                    'text-blue-400'
                  }`} />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={getPriorityColor(priority)} className="text-xs">
                        {getPriorityLabel(priority)}
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed">{rec}</p>
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {recommendations.length === 0 && (
        <Card className="glass-card p-8 text-center">
          <Lightbulb className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            Nenhuma recomendação específica detectada.
            <br />
            A criação parece otimizada.
          </p>
        </Card>
      )}
    </div>
  );
};
