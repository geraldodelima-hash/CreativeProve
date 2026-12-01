import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, Video, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface VideoFrame {
  index: number;
  timestamp: number;
  heatmap: number[][];
  objects: Array<{ label: string; confidence: number }>;
  ocr_text?: string;
  avg_salience: number;
  max_salience: number;
}

interface VideoEyeTrackingTimelineProps {
  frames: VideoFrame[];
  duration: number;
  videoUrl?: string;
  narrativeStructure?: {
    story_arc: string[];
    clarity: number;
  };
  attentionMetrics?: {
    hook_points: number[];
    hook_visibility: number;
  };
}

export function VideoEyeTrackingTimeline({
  frames,
  duration,
  videoUrl,
  narrativeStructure,
  attentionMetrics
}: VideoEyeTrackingTimelineProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Playback loop synced to video element if provided
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const start = performance.now();
    const startT = currentTime;
    const tick = (t: number) => {
      const dt = (t - start) / 1000;
      let next = startT + dt;
      if (next > duration) next = duration;
      setCurrentTime(next);
      if (videoRef.current) videoRef.current.currentTime = next;
      if (next < duration && isPlaying) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, duration]);

  useEffect(() => {
    if (videoRef.current && Math.abs(videoRef.current.currentTime - currentTime) > 0.05) {
      videoRef.current.currentTime = currentTime;
    }
  }, [currentTime]);

  const currentFrameIndex = Math.min(
    Math.floor((currentTime / duration) * frames.length),
    frames.length - 1
  );
  const currentFrame = frames[currentFrameIndex] || frames[0];

  const getNarrativePhase = (time: number): string => {
    if (!narrativeStructure?.story_arc) return 'unknown';
    const progress = time / duration;
    if (progress < 0.15) return narrativeStructure.story_arc[0] || 'setup';
    if (progress < 0.35) return narrativeStructure.story_arc[1] || 'hook';
    if (progress < 0.75) return narrativeStructure.story_arc[2] || 'climax';
    return narrativeStructure.story_arc[3] || 'resolution';
  };

  const getPhaseColor = (phase: string): string => {
    switch (phase) {
      case 'setup': return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      case 'hook': return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'climax': return 'bg-pink-500/20 text-pink-300 border-pink-500/30';
      case 'resolution': return 'bg-green-500/20 text-green-300 border-green-500/30';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const currentPhase = getNarrativePhase(currentTime);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20">
            <Video className="h-5 w-5 text-purple-300" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Timeline Eye Tracking Vidéo</h3>
            <p className="text-xs text-muted-foreground">
              Analyse temporelle • {frames.length} frames • {duration}s
            </p>
          </div>
        </div>
        <Badge variant="outline" className={getPhaseColor(currentPhase)}>
          {currentPhase.toUpperCase()}
        </Badge>
      </div>

      {/* Current Frame Heatmap */}
      <Card className="glass-card p-6">
        <div className="relative aspect-video w-full max-w-3xl mx-auto bg-background/50 rounded-lg overflow-hidden">
          {/* Video background */}
          {videoUrl && (
            <video
              ref={videoRef}
              src={videoUrl}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full object-contain"
              muted
              playsInline
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (duration === 0 && v.duration && Number.isFinite(v.duration)) {
                  setCurrentTime(0);
                }
              }}
            />
          )}

          {/* Heatmap visualization overlay */}
          <div className="absolute inset-0 pointer-events-none">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
              <defs>
                <radialGradient id={`heatmap-gradient-${currentFrameIndex}`}>
                  <stop offset="0%" stopColor="rgba(255, 0, 0, 0.8)" />
                  <stop offset="50%" stopColor="rgba(255, 165, 0, 0.4)" />
                  <stop offset="100%" stopColor="rgba(255, 255, 0, 0.1)" />
                </radialGradient>
              </defs>
              {currentFrame?.heatmap?.map((row: number[], rowIndex: number) =>
                row.map((intensity: number, colIndex: number) => {
                  if (intensity < 0.25) return null;
                  const x = (colIndex / 12) * 100;
                  const y = (rowIndex / 12) * 100;
                  const size = 10 + intensity * 10;
                  return (
                    <motion.circle
                      key={`${rowIndex}-${colIndex}`}
                      cx={x + 4.17}
                      cy={y + 4.17}
                      r={size / 2}
                      fill={`url(#heatmap-gradient-${currentFrameIndex})`}
                      opacity={Math.min(0.75, intensity * 0.7)}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: Math.min(0.75, intensity * 0.7) }}
                      transition={{ duration: 0.2 }}
                    />
                  );
                })
              )}
            </svg>
          </div>

          {/* Frame info overlay */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
            <Badge variant="secondary" className="backdrop-blur-sm bg-background/80">
              Frame {currentFrameIndex + 1}/{frames.length}
            </Badge>
            <Badge variant="secondary" className="backdrop-blur-sm bg-background/80">
              {currentFrame?.avg_salience 
                ? `${(currentFrame.avg_salience * 100).toFixed(0)}% attention`
                : 'N/A'}
            </Badge>
          </div>
        </div>

        {/* Objects detected */}
        {currentFrame?.objects && currentFrame.objects.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {currentFrame.objects.slice(0, 6).map((obj: any, idx: number) => (
              <Badge key={idx} variant="outline" className="text-xs">
                <Eye className="h-3 w-3 mr-1" />
                {obj.label} ({(obj.confidence * 100).toFixed(0)}%)
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Timeline Controls */}
      <Card className="glass-card p-4">
        <div className="space-y-4">
          {/* Timeline slider */}
          <div className="relative">
            <Slider
              value={[currentTime]}
              min={0}
              max={duration}
              step={0.1}
              onValueChange={([value]) => setCurrentTime(value)}
              className="w-full"
            />
            
            {/* Hook points markers */}
            {attentionMetrics?.hook_points?.map((hookTime: number, idx: number) => (
              <motion.div
                key={idx}
                className="absolute top-0 w-1 h-4 bg-purple-500 rounded-full"
                style={{ left: `${(hookTime / duration) * 100}%` }}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: idx * 0.1 }}
              />
            ))}
          </div>

          {/* Time display */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{currentTime.toFixed(1)}s</span>
            <span>{duration.toFixed(1)}s</span>
          </div>

          {/* Play/Pause button */}
          <div className="flex justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPlaying(!isPlaying)}
              className="gap-2"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Play
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Metrics Summary */}
      {(narrativeStructure || attentionMetrics) && (
        <Card className="glass-card p-4">
          <h4 className="text-sm font-semibold mb-3">Métriques Vidéo</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {narrativeStructure && (
              <div>
                <p className="text-muted-foreground text-xs mb-1">Clarté Narrative</p>
                <p className="font-semibold text-lg">{narrativeStructure.clarity}%</p>
              </div>
            )}
            {attentionMetrics && (
              <>
                <div>
                  <p className="text-muted-foreground text-xs mb-1">Hook Visibility</p>
                  <p className="font-semibold text-lg">
                    {attentionMetrics.hook_visibility}%
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground text-xs mb-1">Hook Points</p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {attentionMetrics.hook_points.map((time: number, idx: number) => (
                      <Badge key={idx} variant="secondary" className="text-xs">
                        {time.toFixed(1)}s
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
