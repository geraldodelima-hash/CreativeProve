import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { motion } from 'framer-motion';
import { CampaignObjective, Platform } from '@/lib/crsPlusV13';

interface CRSPlusScoreCardProps {
  score: number;
  confidenceIndex: number;
  objective: CampaignObjective;
  platform: Platform;
}

const OBJECTIVE_COLORS: Record<CampaignObjective, { bg: string; text: string; glow: string }> = {
  awareness: {
    bg: 'bg-blue-500/10',
    text: 'text-blue-400',
    glow: 'shadow-[0_0_40px_rgba(59,130,246,0.4)]'
  },
  conversion: {
    bg: 'bg-green-500/10',
    text: 'text-green-400',
    glow: 'shadow-[0_0_40px_rgba(34,197,94,0.4)]'
  },
  brandformance: {
    bg: 'bg-purple-500/10',
    text: 'text-purple-400',
    glow: 'shadow-[0_0_40px_rgba(168,85,247,0.4)]'
  }
};

const OBJECTIVE_LABELS: Record<CampaignObjective, string> = {
  awareness: 'Awareness',
  conversion: 'Conversion',
  brandformance: 'Brandformance'
};

export function CRSPlusScoreCard({ score, confidenceIndex, objective, platform }: CRSPlusScoreCardProps) {
  const colors = OBJECTIVE_COLORS[objective];
  const scoreColor = score >= 80 ? 'text-green-400' : score >= 60 ? 'text-yellow-400' : 'text-red-400';
  const scoreGrade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 60 ? 'C' : 'D';
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <Card className={`glass-card border-border/50 p-6 ${colors.glow} transition-shadow duration-500 max-w-full`}>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8">
        {/* Ring Chart + Score */}
        <div className="relative flex-shrink-0 mx-auto sm:mx-0">
          <svg className="w-28 h-28 sm:w-32 sm:h-32 -rotate-90">
            <circle
              cx="64"
              cy="64"
              r="45"
              fill="none"
              stroke="hsl(var(--muted))"
              strokeWidth="8"
              opacity="0.2"
            />
            <motion.circle
              cx="64"
              cy="64"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
              className={scoreColor}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              transition={{ duration: 1, ease: "easeOut" }}
              style={{
                strokeDasharray: circumference,
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className={`text-3xl sm:text-4xl font-bold ${scoreColor}`}>{score}</div>
            <div className="text-xs text-muted-foreground">Grade {scoreGrade}</div>
          </div>
        </div>

        {/* Métriques compactes */}
        <div className="flex-1 space-y-3 min-w-0 w-full">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className={`${colors.bg} ${colors.text} text-xs`}>
              {OBJECTIVE_LABELS[objective]}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {platform.toUpperCase()}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              CI: {Math.round(confidenceIndex * 100)}%
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground break-words">
            {score >= 80 && '✨ Excellent potentiel'}
            {score >= 60 && score < 80 && '👍 Optimisable'}
            {score < 60 && '⚠️ Améliorations requises'}
          </p>
          <div className="text-xs text-muted-foreground">
            CRS+ v13.1 • Eye-tracking intégré
          </div>
        </div>
      </div>
    </Card>
  );
}
