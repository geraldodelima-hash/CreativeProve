import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Platform } from '@/lib/crsPlusV13';

interface PlatformScore {
  platform: Platform;
  score: number;
  label: string;
}

interface PlatformComparisonProps {
  currentPlatform: Platform;
  currentScore: number;
  // Dans une vraie implémentation, on pourrait avoir les scores pour toutes les plateformes
  estimatedScores?: PlatformScore[];
}

const PLATFORM_LABELS: Record<Platform, string> = {
  tiktok: 'TikTok',
  youtube: 'YouTube',
  youtube_shorts: 'Shorts',
  meta: 'Meta',
  meta_reels: 'Reels',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  display: 'Display',
  x: 'X',
  snapchat: 'Snapchat',
  dooh: 'DOOH',
  spotify: 'Spotify',
  twitch: 'Twitch'
};

export function PlatformComparison({ currentPlatform, currentScore, estimatedScores }: PlatformComparisonProps) {
  // Si pas de scores estimés, générer des estimations simples basées sur le score actuel
  const scores: PlatformScore[] = estimatedScores || [
    { platform: currentPlatform, score: currentScore, label: PLATFORM_LABELS[currentPlatform] },
    // Estimations factices pour démo (dans une vraie implémentation, recalculer avec les règles de chaque plateforme)
    { platform: 'meta' as Platform, score: Math.max(0, currentScore - 5), label: 'Meta' },
    { platform: 'youtube' as Platform, score: Math.max(0, currentScore - 3), label: 'YouTube' },
    { platform: 'linkedin' as Platform, score: Math.max(0, currentScore - 8), label: 'LinkedIn' }
  ];

  const sortedScores = scores.sort((a, b) => b.score - a.score);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <Card className="glass-card border-border/50 p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <span className="text-primary">📊</span>
        Comparatif Plateformes
      </h3>
      <div className="space-y-3">
        {sortedScores.map((platformScore, index) => {
          const isCurrent = platformScore.platform === currentPlatform;
          const scoreColor = getScoreColor(platformScore.score);

          return (
            <div
              key={platformScore.platform}
              className={`flex items-center justify-between p-3 rounded-lg transition-all ${
                isCurrent 
                  ? 'bg-primary/10 border border-primary/30' 
                  : 'bg-muted/30 hover:bg-muted/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-muted-foreground">
                  #{index + 1}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{platformScore.label}</span>
                    {isCurrent && (
                      <Badge variant="secondary" className="bg-primary/20 text-primary border-none text-xs">
                        Actuelle
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className={`text-2xl font-bold ${scoreColor}`}>
                {platformScore.score}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-border/30">
        <p className="text-xs text-muted-foreground text-center">
          💡 Les scores peuvent varier selon les règles spécifiques de chaque plateforme
        </p>
      </div>
    </Card>
  );
}
