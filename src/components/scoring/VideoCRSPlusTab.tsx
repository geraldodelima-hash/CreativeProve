import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Slider } from '@/components/ui/slider';
import { 
  TrendingUp, 
  Eye, 
  MessageSquare, 
  Heart, 
  Sparkles, 
  Target,
  Play,
  Pause,
  Clock
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CRSPlusScoreCard } from './CRSPlusScoreCard';
import { SubScoresPanel } from './SubScoresPanel';
import { AlertsPanel } from './AlertsPanel';
import { RecommendationsRanked } from './RecommendationsRanked';
import { PlatformComparison } from './PlatformComparison';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Platform } from '@/lib/crsPlusV13';

interface VideoCRSPlusTabProps {
  creative: any;
  videoAnalysis: any;
  targetId?: string;
  platform?: Platform;
}

export function VideoCRSPlusTab({ 
  creative, 
  videoAnalysis,
  targetId,
  platform = 'tiktok' as Platform
}: VideoCRSPlusTabProps) {
  const { toast } = useToast();
  const [crsData, setCrsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    calculateCRSScore();
  }, [creative.id, targetId, platform]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying && currentTime < videoAnalysis.duration_seconds) {
      interval = setInterval(() => {
        setCurrentTime(t => Math.min(t + 0.1, videoAnalysis.duration_seconds));
      }, 100);
    } else if (currentTime >= videoAnalysis.duration_seconds) {
      setIsPlaying(false);
      setCurrentTime(0);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentTime, videoAnalysis.duration_seconds]);

  const calculateCRSScore = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.functions.invoke('score-video-crs-plus', {
        body: {
          creative_id: creative.id,
          target_id: targetId,
          platform: platform,
          campaign_objective: creative.campaign_objective
        }
      });

      if (error) throw error;

      setCrsData(data);
    } catch (error) {
      console.error('Error calculating CRS+ score:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de calculer le score CRS+',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getCurrentFrameIndex = () => {
    return Math.floor((currentTime / videoAnalysis.duration_seconds) * (videoAnalysis.frames?.length || 1));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!crsData) {
    return (
      <Card className="p-6">
        <p className="text-muted-foreground">Aucune donnée CRS+ disponible</p>
      </Card>
    );
  }

  const currentFrameIndex = getCurrentFrameIndex();
  const currentFrame = videoAnalysis.frames?.[currentFrameIndex];

  return (
    <ScrollArea className="h-[60vh]">
      <div className="space-y-6 p-4">
        {/* Score Global CRS+ */}
        <CRSPlusScoreCard
          score={crsData.crs_plus_score}
          confidenceIndex={crsData.confidence_index}
          objective={creative.campaign_objective || 'brandformance'}
          platform={platform}
        />

        {/* Sous-scores */}
        <SubScoresPanel
          attention={crsData.sub_scores.attention}
          clarity={crsData.sub_scores.clarity}
          emotion={crsData.sub_scores.emotion}
          coherence={crsData.sub_scores.coherence}
          impact={crsData.sub_scores.impact}
        />

        {/* Timeline Interactive avec Eye-Tracking */}
        <Card className="glass-card border-border/50 p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary" />
            Timeline Eye-Tracking Interactive
          </h3>
          
          {/* Current Frame Heatmap */}
          {currentFrame?.heatmap && (
            <div className="mb-4">
              <div className="text-sm text-muted-foreground mb-2">
                Frame #{currentFrame.frame_index} - {formatTime(currentFrame.timestamp)}
              </div>
              <div className="relative bg-muted rounded-lg p-2">
                <div className="grid gap-px" style={{ 
                  gridTemplateColumns: `repeat(${currentFrame.heatmap[0]?.length || 12}, minmax(0, 1fr))` 
                }}>
                  {currentFrame.heatmap.map((row: number[], rowIdx: number) =>
                    row.map((value: number, colIdx: number) => (
                      <div
                        key={`${rowIdx}-${colIdx}`}
                        className="aspect-square rounded-sm transition-all duration-200"
                        style={{
                          backgroundColor: `rgba(239, 68, 68, ${value})`,
                        }}
                      />
                    ))
                  )}
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>Salience Moy: {Math.round(currentFrame.avg_salience * 100)}%</span>
                  <span>Max: {Math.round(currentFrame.max_salience * 100)}%</span>
                </div>
              </div>
            </div>
          )}

          {/* Timeline Control */}
          <div className="space-y-4">
            <div className="relative">
              <Slider
                value={[currentTime]}
                max={videoAnalysis.duration_seconds}
                step={0.1}
                onValueChange={(value) => setCurrentTime(value[0])}
                className="cursor-pointer"
              />
              
              {/* Hook Points Markers */}
              {videoAnalysis.hook_points?.map((hook: any, idx: number) => (
                <motion.div
                  key={idx}
                  className="absolute top-0 w-1 h-4 bg-primary rounded-full"
                  style={{
                    left: `${(hook.timestamp / videoAnalysis.duration_seconds) * 100}%`,
                    transform: 'translateX(-50%)'
                  }}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  title={`Hook: ${hook.description}`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  {isPlaying ? (
                    <><Pause className="w-4 h-4" /> Pause</>
                  ) : (
                    <><Play className="w-4 h-4" /> Play</>
                  )}
                </button>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="font-mono">{formatTime(currentTime)}</span>
                  <span className="text-muted-foreground">/</span>
                  <span className="font-mono text-muted-foreground">
                    {formatTime(videoAnalysis.duration_seconds)}
                  </span>
                </div>
              </div>
              
              <div className="text-sm text-muted-foreground">
                Frame {currentFrameIndex + 1} / {videoAnalysis.frames?.length || 0}
              </div>
            </div>

            {/* Salience Graph */}
            <div className="h-20 border border-border/50 rounded-lg p-2 bg-muted/30">
              <div className="h-full flex items-end gap-px">
                {videoAnalysis.frames?.map((frame: any, idx: number) => {
                  const height = frame.avg_salience * 100;
                  const isActive = idx === currentFrameIndex;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 transition-all ${
                        isActive ? 'bg-primary' : 'bg-primary/30'
                      }`}
                      style={{ height: `${height}%` }}
                      title={`Frame ${idx}: ${Math.round(height)}%`}
                    />
                  );
                })}
              </div>
              <div className="text-xs text-muted-foreground mt-1 text-center">
                Graphe de Salience Moyenne
              </div>
            </div>
          </div>
        </Card>

        {/* Alertes */}
        {crsData.alerts && crsData.alerts.length > 0 && (
          <AlertsPanel alerts={crsData.alerts} />
        )}

        {/* Recommandations */}
        {crsData.recommendations && (
          <RecommendationsRanked recommendations={crsData.recommendations} />
        )}

        {/* Comparatif Plateformes */}
        {crsData.platform_estimates && (
          <PlatformComparison
            currentPlatform={platform}
            currentScore={crsData.crs_plus_score}
            estimatedScores={crsData.platform_estimates}
          />
        )}

        {/* Insights */}
        {crsData.insights && crsData.insights.length > 0 && (
          <Card className="glass-card border-border/50 p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Insights Stratégiques
            </h3>
            <ul className="space-y-2">
              {crsData.insights.map((insight: string, idx: number) => (
                <motion.li
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex items-start gap-2 text-sm"
                >
                  <span className="text-primary mt-1">•</span>
                  <span>{insight}</span>
                </motion.li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}
