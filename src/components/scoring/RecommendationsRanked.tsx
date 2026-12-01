import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { Recommendation } from '@/lib/crsPlusV13';

interface RecommendationsRankedProps {
  recommendations: Recommendation[];
}

const PRIORITY_CONFIG = {
  high: {
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
    label: 'Prioritaire'
  },
  medium: {
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    label: 'Recommandé'
  },
  low: {
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    label: 'Optionnel'
  }
};

export function RecommendationsRanked({ recommendations }: RecommendationsRankedProps) {
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(null);

  if (recommendations.length === 0) {
    return (
      <Card className="glass-card border-border/50 p-6">
        <div className="flex items-center gap-3 text-green-400">
          <span className="text-2xl">🎯</span>
          <div>
            <h3 className="font-semibold text-sm">Performance optimale</h3>
            <p className="text-xs text-muted-foreground">Aucune recommandation majeure</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-border/50 p-6">
      <h3 className="font-semibold mb-4 flex items-center gap-2 text-sm">
        <span>💡</span>
        Recommandations ({recommendations.length})
      </h3>
      <div className="space-y-2">
        {recommendations.slice(0, 3).map((reco, index) => {
          const priority = reco.priority || 'medium';
          const config = PRIORITY_CONFIG[priority];
          const isExpanded = expandedIndex === index;

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className={`rounded-lg border ${config.bgColor} ${config.borderColor} transition-all hover:border-primary/50 overflow-hidden`}
            >
              <button
                onClick={() => setExpandedIndex(isExpanded ? null : index)}
                className="w-full p-3 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium flex-1 line-clamp-1">{reco.action}</span>
                  <Badge className="bg-green-500/20 text-green-400 text-xs shrink-0">
                    +{reco.expected_gain_pts.toFixed(1)}
                  </Badge>
                </div>
              </button>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-border/30 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Gain total estimé</span>
        <div className="flex items-center gap-1 text-green-400 font-bold">
          <TrendingUp className="h-3 w-3" />
          <span>+{recommendations.reduce((sum, r) => sum + r.expected_gain_pts, 0).toFixed(1)}</span>
        </div>
      </div>
    </Card>
  );
}
