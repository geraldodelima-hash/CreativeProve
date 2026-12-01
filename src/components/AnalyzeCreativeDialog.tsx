import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
interface Target {
  id: string;
  name: string;
}

interface AnalyzeCreativeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  creativeId: string;
  fileUrl: string;
  fileType?: string; // Add file_type to detect YouTube videos
  onAnalysisComplete: () => void;
  defaultPresetId?: string;
}

const PLATFORMS = [
  { value: 'meta', label: 'Meta (Facebook/Instagram)' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'display', label: 'Display/Programmatique' },
  { value: 'snapchat', label: 'Snapchat' },
  { value: 'twitter', label: 'Twitter/X' },
];

export function AnalyzeCreativeDialog({ 
  open, 
  onOpenChange, 
  creativeId,
  fileUrl,
  fileType,
  onAnalysisComplete,
  defaultPresetId
}: AnalyzeCreativeDialogProps) {
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);
  const [letAiSuggestTargets, setLetAiSuggestTargets] = useState(true);
  const [letAiSuggestPlatforms, setLetAiSuggestPlatforms] = useState(true);
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(false);
  const [analysisStarted, setAnalysisStarted] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{ current: number; total: number } | null>(null);

  useEffect(() => {
    if (open) {
      fetchTargets();
      setAnalysisStarted(false);
    }
  }, [open]);

  const fetchTargets = async () => {
    const { data, error } = await supabase
      .from('targets')
      .select('id, name')
      .order('name');
    
    if (!error && data) {
      setTargets(data);
    }
  };


  const togglePlatform = (platform: string) => {
    setSelectedPlatforms(prev => 
      prev.includes(platform) 
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
    // Si on sélectionne manuellement, désactiver "laissez l'IA suggérer"
    if (letAiSuggestPlatforms) {
      setLetAiSuggestPlatforms(false);
    }
  };

  const toggleTarget = (targetId: string) => {
    setSelectedTargetIds(prev => 
      prev.includes(targetId) 
        ? prev.filter(t => t !== targetId)
        : [...prev, targetId]
    );
    // Si on sélectionne manuellement, désactiver "laissez l'IA suggérer"
    if (letAiSuggestTargets) {
      setLetAiSuggestTargets(false);
    }
  };

  const handleAiSuggestPlatforms = (checked: boolean) => {
    setLetAiSuggestPlatforms(checked);
    if (checked) {
      setSelectedPlatforms([]);
    }
  };

  const handleAiSuggestTargets = (checked: boolean) => {
    setLetAiSuggestTargets(checked);
    if (checked) {
      setSelectedTargetIds([]);
    }
  };

  const extractVideoFrames = async (videoUrl: string): Promise<{ frames: string[]; duration: number }> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.preload = 'metadata';
      
      video.onloadedmetadata = () => {
        const duration = Math.floor(video.duration);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        
        // Optimized: smaller resolution to reduce memory (480p max)
        const aspectRatio = video.videoWidth / video.videoHeight;
        canvas.width = Math.min(640, video.videoWidth); // Reduced from 1280
        canvas.height = Math.floor(canvas.width / aspectRatio);
        
        const frames: string[] = [];
        const maxFrames = Math.min(duration, 20); // Reduced from 45 to 20 max
        let currentFrame = 0;
        
        const extractFrame = () => {
          if (currentFrame >= maxFrames) {
            resolve({ frames, duration });
            return;
          }
          
          video.currentTime = currentFrame;
        };
        
        video.onseeked = () => {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          // Increased compression: 0.5 quality instead of 0.7
          const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
          frames.push(dataUrl);
          
          setExtractionProgress({ current: currentFrame + 1, total: maxFrames });
          currentFrame++;
          
          if (currentFrame < maxFrames) {
            setTimeout(extractFrame, 50);
          } else {
            resolve({ frames, duration });
          }
        };
        
        video.onerror = () => {
          reject(new Error('Erro ao carregar vídeo'));
        };
        
        extractFrame();
      };
      
      video.onerror = () => {
        reject(new Error('Erro ao carregar vídeo'));
      };
      
      video.src = videoUrl;
    });
  };

  const handleAnalyze = async () => {
    if (selectedPlatforms.length === 0 && !letAiSuggestPlatforms) {
      toast.error('Selecione pelo menos uma plataforma ou deixe a IA sugerir');
      return;
    }
    if (selectedTargetIds.length === 0 && !letAiSuggestTargets) {
      toast.error('Selecione pelo menos um público-alvo ou deixe a IA sugerir');
      return;
    }

    // Mark that analysis has started
    setAnalysisStarted(true);
    
    // Set analyzing status NOW (not when opening dialog)
    setLoading(true);
    await supabase
      .from('creatives')
      .update({ analyzing_status: 'analyzing' })
      .eq('id', creativeId);

    // Check if it's an uploaded video (not YouTube)
    const isYouTubeVideo = fileType === 'video/youtube' || fileUrl.includes('youtube.com') || fileUrl.includes('youtu.be');
    const isUploadedVideo = (fileType?.includes('video') || fileUrl.includes('.mp4') || fileUrl.includes('.mov')) && !isYouTubeVideo;
    
    let extractedFrames: string[] | undefined;
    let videoDuration: number | undefined;

    // Extract frames for uploaded videos
    if (isUploadedVideo) {
      try {
        toast.info('Extraction des frames (1 FPS)...');
        const { frames, duration } = await extractVideoFrames(fileUrl);
        extractedFrames = frames;
        videoDuration = duration;
        toast.success(`${frames.length} frames extraites avec succès`);
        setExtractionProgress(null);
      } catch (error: any) {
        console.error('Frame extraction failed (fallback to backend):', error);
        toast.info("Extraction locale échouée, tentative d'analyse côté serveur...");
        setExtractionProgress(null);
        // Do NOT return; proceed with backend-only analysis
      }
    }

    // Refresh the list immediately to show the loader
    onAnalysisComplete();

    // Close dialog immediately to allow parallel analyses
    onOpenChange(false);
    const platforms = letAiSuggestPlatforms ? [] : selectedPlatforms;
    const targetIds = letAiSuggestTargets ? [] : selectedTargetIds;
    const aiSuggestPlatforms = letAiSuggestPlatforms;
    const aiSuggestTargets = letAiSuggestTargets;
    
    setSelectedPlatforms([]);
    setSelectedTargetIds([]);
    setLetAiSuggestPlatforms(true);
    setLetAiSuggestTargets(true);
    setLoading(false);

    // Run analysis in background
    const analysisMsg = aiSuggestPlatforms 
      ? 'Análise IA iniciada (IA vai sugerir as melhores plataformas)...'
      : `Análise IA iniciada para ${platforms.length} plataforma(s)...`;
    toast.info(analysisMsg);
    
    try {
      // If we have pre-extracted frames for an uploaded video, run video analysis first
      if (isUploadedVideo && extractedFrames && extractedFrames.length > 0 && videoDuration) {
        toast.info('Analyse vidéo en cours (frames locales) ...');
        const { data: videoData, error: videoError } = await supabase.functions.invoke('analyze-video', {
          body: {
            creative_id: creativeId,
            video_url: fileUrl,
            frames: extractedFrames,
            duration: videoDuration,
          },
        });
        if (videoError) {
          console.error('Video analysis failed:', videoError, videoData);
          toast.error(videoData?.error || 'Erreur lors de l’analyse vidéo');
          // Continue to final analysis anyway; backend may be able to fallback
        } else {
          toast.success('Analyse vidéo terminée');
        }
      }

      // Final AI analysis (platforms/targets/scoring)
      const { data, error } = await supabase.functions.invoke('analyze-creative', {
        body: { 
          creative_id: creativeId,
          file_url: fileUrl,
          platforms: platforms.length > 0 ? platforms : undefined,
          target_ids: targetIds.length > 0 ? targetIds : undefined,
          ai_suggest_platforms: aiSuggestPlatforms,
          ai_suggest_targets: aiSuggestTargets,
          ...(isYouTubeVideo && { youtube_link: fileUrl })
        },
      });

      if (error) {
        if (data?.code === 'WORKER_LIMIT') {
          toast.error('Capacité de calcul dépassée. Réessai avec frames locales conseillé.');
        } else if (data?.code === 'VIDEO_NOT_SUPPORTED' || data?.error?.includes('vídeo') || data?.error?.includes('frames')) {
          toast.error(data?.error || 'Erro: frames requises pour vidéos uploadées');
        } else {
          toast.error(data?.error || 'Erro durante a análise IA');
        }
        throw error;
      }

      if (data?.auto_selected_preset) {
        toast.info(data.message, { duration: 5000 });
      }

      toast.success('Análise IA concluída! Lancement résonance + insights...');
      onAnalysisComplete();
      
      // Trigger orchestrate-analysis with skip_eye_tracking to run resonance + insights
      try {
        const { error: orchError } = await supabase.functions.invoke('orchestrate-analysis', {
          body: {
            creative_id: creativeId,
            skip_eye_tracking: true,
            skip_emotional_analysis: true,
            force_restart: true,
          },
        });
        if (orchError) {
          console.warn('Orchestrator trigger failed:', orchError);
        }
      } catch (orchErr) {
        console.warn('Orchestrator trigger error:', orchErr);
      }

      // Start polling for orchestrator completion (resonance + insights)
      const pollInterval = setInterval(async () => {
        const { data: executions } = await supabase
          .from('analysis_executions')
          .select('status, step')
          .eq('creative_id', creativeId)
          .order('created_at', { ascending: false })
          .limit(1);
        
        const latestExecution = executions?.[0];
        if (latestExecution) {
          if (latestExecution.status === 'completed') {
            clearInterval(pollInterval);
            toast.success('Pipeline completo! Résonance et insights terminés.');
            onAnalysisComplete();
          } else if (latestExecution.status === 'failed') {
            clearInterval(pollInterval);
            toast.error('Pipeline falhou. Verifique os logs.');
            onAnalysisComplete();
          }
        }
      }, 3000);
      
      // Stop polling after 3 minutes max
      setTimeout(() => {
        clearInterval(pollInterval);
        onAnalysisComplete();
      }, 180000);
      
    } catch (error: any) {
      console.error('Error analyzing creative:', error);
      await supabase
        .from('creatives')
        .update({ analyzing_status: null })
        .eq('id', creativeId);
      onAnalysisComplete();
    }
  };

  const handleDialogClose = async (open: boolean) => {
    // If dialog is being closed and analysis hasn't started, make sure status is not stuck
    if (!open && !analysisStarted) {
      await supabase
        .from('creatives')
        .update({ analyzing_status: null })
        .eq('id', creativeId);
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Analisar com IA</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            A IA vai analisar sua criação em detalhes para avaliar sua adequação com o público-alvo e a plataforma.
          </p>
          
          <div className="space-y-3">
            <Label>Público-alvo (selecione um ou mais)</Label>
            <div className="flex items-center space-x-2 mb-3 p-3 bg-primary/10 rounded-md">
              <Checkbox
                id="ai-suggest-targets"
                checked={letAiSuggestTargets}
                onCheckedChange={handleAiSuggestTargets}
              />
              <label
                htmlFor="ai-suggest-targets"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                🤖 Deixa a IA sugerir os melhores públicos-alvo
              </label>
            </div>
            {!letAiSuggestTargets && (
              <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto border rounded-md p-3">
                {targets.map((target) => (
                  <div key={target.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`target-${target.id}`}
                      checked={selectedTargetIds.includes(target.id)}
                      onCheckedChange={() => toggleTarget(target.id)}
                    />
                    <label
                      htmlFor={`target-${target.id}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {target.name}
                    </label>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {letAiSuggestTargets 
                ? 'A IA analisará e recomendará os públicos-alvo mais adequados'
                : 'A IA analisará a afinidade com cada público-alvo selecionado'
              }
            </p>
          </div>

          <div className="space-y-3">
            <Label>Plataformas (selecione uma ou mais)</Label>
            <div className="flex items-center space-x-2 mb-3 p-3 bg-primary/10 rounded-md">
              <Checkbox
                id="ai-suggest-platforms"
                checked={letAiSuggestPlatforms}
                onCheckedChange={handleAiSuggestPlatforms}
              />
              <label
                htmlFor="ai-suggest-platforms"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                🤖 Deixa a IA sugerir as melhores plataformas
              </label>
            </div>
            {!letAiSuggestPlatforms && (
              <div className="grid grid-cols-2 gap-3">
                {PLATFORMS.map((platform) => (
                  <div key={platform.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={platform.value}
                      checked={selectedPlatforms.includes(platform.value)}
                      onCheckedChange={() => togglePlatform(platform.value)}
                    />
                    <label
                      htmlFor={platform.value}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {platform.label}
                    </label>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {letAiSuggestPlatforms 
                ? 'A IA analisará e recomendará as plataformas mais adequadas'
                : 'A IA analisará o criativo para cada plataforma selecionada'
              }
            </p>
          </div>

          {extractionProgress && (
            <div className="text-sm text-muted-foreground text-center">
              Extraction: {extractionProgress.current}/{extractionProgress.total} frames
            </div>
          )}

          <Button onClick={handleAnalyze} disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {extractionProgress ? 'Extraction des frames...' : 'Análise em andamento...'}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Iniciar Análise
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
