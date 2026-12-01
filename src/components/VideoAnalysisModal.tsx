import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Video, 
  TrendingUp, 
  Eye, 
  Target, 
  Palette,
  Clock,
  MessageSquare,
  Award,
  Activity
} from "lucide-react";
import { VideoCRSPlusTab } from "./scoring/VideoCRSPlusTab";
import { VideoEyeTrackingTimeline } from "./eyetracking/VideoEyeTrackingTimeline";


interface VideoAnalysisModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysis: any;
  creative: any;
}

export function VideoAnalysisModal({ 
  open, 
  onOpenChange, 
  analysis,
  creative 
}: VideoAnalysisModalProps) {
  if (!analysis) return null;

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-500";
    if (score >= 60) return "text-yellow-500";
    return "text-red-500";
  };

  // A metric the analysis could not measure is stored as null. It is shown
  // as "not available" rather than as a 0% that would read as a bad score.
  const NOT_AVAILABLE = 'Não disponível';
  const hasValue = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
  const pct = (value: unknown) => (hasValue(value) ? `${Math.round(value * 100)}%` : NOT_AVAILABLE);
  const bar = (value: unknown) => (hasValue(value) ? value * 100 : 0);
  const scoreClass = (value: unknown) => (hasValue(value) ? getScoreColor(value * 100) : 'text-muted-foreground');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl w-[90vw] max-h-[90vh] p-6 gap-4 bg-background">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="w-5 h-5" />
              Análise Completa de Vídeo - {creative?.title}
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="h-[calc(90vh-120px)]">
            <div className="mx-auto max-w-5xl">
              <Tabs defaultValue="frames" className="w-full">
                <TabsList className="flex w-full flex-wrap gap-2 justify-center overflow-x-auto">
                  <TabsTrigger className="shrink-0" value="frames">Frames</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="crs-plus">CRS+ Pontuação</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="overview">Visão Geral</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="narrative">Narrativa</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="attention">Atenção</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="brand">Marca</TabsTrigger>
                  <TabsTrigger className="shrink-0" value="audio">Áudio</TabsTrigger>
                </TabsList>

            {/* Frames Tab - Panorama + Timeline */}
            <TabsContent value="frames">
              <div className="p-4 space-y-6 mx-auto max-w-5xl">
              {/* Interactive timeline with video overlay + heatmap */}
              {analysis.frames && analysis.frames.length > 0 && (
                <div className="border rounded-lg p-4">
                  <VideoEyeTrackingTimeline
                    frames={analysis.frames.map((f: any) => ({
                      index: f.frame_index,
                      timestamp: Number(f.timestamp) || 0,
                      heatmap: f.heatmap || [],
                      objects: (f.detected_objects || []).map((o: any) => ({ label: o.label || o.name || 'obj', confidence: o.confidence || 0.7 })),
                      avg_salience: Number(f.avg_salience) || 0,
                      max_salience: Number(f.max_salience) || 0,
                    }))}
                    duration={Number(analysis.duration_seconds) || (analysis.frames.length || 1)}
                    videoUrl={creative?.file_url}
                    attentionMetrics={{
                      hook_points: (analysis.hook_points || []).map((h: any) => Number(h.timestamp) || 0),
                      hook_visibility: Math.round((Number(analysis.hook_0_2s_visibility) || 0) * 100),
                    }}
                    narrativeStructure={{
                      story_arc: ['setup','hook','climax','resolution'],
                      clarity: Math.round((Number(analysis.narrative_clarity) || 0) * 100),
                    }}
                  />
                </div>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5" />
                    Panorama dos Frames (clique para rolar)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {analysis.frames && analysis.frames.length > 0 ? (
                    <ScrollArea className="w-full">
                      <div 
                        className="flex gap-4 pb-4 cursor-pointer"
                        onClick={(e) => {
                          const container = e.currentTarget.parentElement?.querySelector('[data-radix-scroll-area-viewport]');
                          if (container) {
                            container.scrollBy({ left: 400, behavior: 'smooth' });
                          }
                        }}
                      >
                        {analysis.frames.map((frame: any) => (
                          <div 
                            key={frame.id} 
                            className="flex-shrink-0 w-[350px] space-y-2 border rounded-lg p-3 hover:border-primary transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold">
                                Frame #{frame.frame_index}
                              </span>
                              <Badge variant="outline">
                                {formatDuration(frame.timestamp)}
                              </Badge>
                            </div>
                            
                            {/* Heatmap Visualization */}
                            {frame.heatmap && (
                              <div className="relative bg-muted rounded-lg p-2">
                                <div className="grid gap-px" style={{ 
                                  gridTemplateColumns: `repeat(${frame.heatmap[0]?.length || 12}, minmax(0, 1fr))` 
                                }}>
                                  {frame.heatmap.map((row: number[], rowIdx: number) =>
                                    row.map((value: number, colIdx: number) => (
                                      <div
                                        key={`${rowIdx}-${colIdx}`}
                                        className="aspect-square rounded-sm"
                                        style={{
                                          backgroundColor: `rgba(239, 68, 68, ${value})`,
                                        }}
                                        title={`Salience: ${Math.round(value * 100)}%`}
                                      />
                                    ))
                                  )}
                                </div>
                                <div className="text-xs text-muted-foreground mt-2 flex items-center justify-between">
                                  <span>Salience Moy: {Math.round(frame.avg_salience * 100)}%</span>
                                  <span>Max: {Math.round(frame.max_salience * 100)}%</span>
                                </div>
                              </div>
                            )}

                            {/* Detected Objects */}
                            {frame.detected_objects && frame.detected_objects.length > 0 && (
                              <div className="text-xs space-y-1">
                                <p className="font-semibold">Objets:</p>
                                <div className="flex flex-wrap gap-1">
                                  {frame.detected_objects.slice(0, 5).map((obj: any, idx: number) => (
                                    <Badge key={idx} variant="secondary" className="text-xs">
                                      {obj.label} ({Math.round(obj.confidence * 100)}%)
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* OCR Text */}
                            {frame.ocr_text && (
                              <div className="text-xs">
                                <p className="font-semibold">Texte:</p>
                                <p className="text-muted-foreground line-clamp-2">
                                  {frame.ocr_text}
                                </p>
                              </div>
                            )}

                            {/* Faces */}
                            {frame.faces && frame.faces.length > 0 && (
                              <Badge variant="outline" className="text-xs">
                                {frame.faces.length} visage{frame.faces.length > 1 ? 's' : ''}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Nenhum frame disponível
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* CRS+ Scoring Tab */}
          <TabsContent value="crs-plus">
            <VideoCRSPlusTab 
              creative={creative}
              videoAnalysis={analysis}
              platform="tiktok"
            />
          </TabsContent>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 p-4">
                {/* Key Metrics */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="w-5 h-5" />
                      Métriques Clés
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Durée</p>
                        <p className="text-2xl font-bold">
                          {formatDuration(analysis.duration_seconds)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Frames analysées</p>
                        <p className="text-2xl font-bold">{analysis.total_frames}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">FPS</p>
                        <p className="text-2xl font-bold">{analysis.fps_analyzed}</p>
                      </div>
                    </div>
                    {analysis.frame_analysis_summary?.source && (
                      <p className="mt-4 text-xs text-muted-foreground">
                        Estimativas geradas por IA a partir {analysis.frame_analysis_summary.source === 'client_frames' ? 'dos frames extraídos do vídeo' : 'do arquivo de vídeo'}:{' '}
                        {analysis.frame_analysis_summary.frames_analyzed} de {analysis.frame_analysis_summary.frames_requested} frames analisados.{' '}
                        {analysis.frame_analysis_summary.audio_available ? 'Áudio analisado.' : 'Áudio não disponível: as métricas de áudio ficaram de fora da pontuação.'}
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Scores */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5" />
                      Scores de Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="text-sm">Clarté Narrative</span>
                        <span className={`text-sm font-bold ${scoreClass(analysis.narrative_clarity)}`}>
                          {pct(analysis.narrative_clarity)}
                        </span>
                      </div>
                      <Progress value={bar(analysis.narrative_clarity)} />
                    </div>

                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="text-sm">Cohérence Tonale</span>
                        <span className={`text-sm font-bold ${scoreClass(analysis.tonal_coherence)}`}>
                          {pct(analysis.tonal_coherence)}
                        </span>
                      </div>
                      <Progress value={bar(analysis.tonal_coherence)} />
                    </div>

                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="text-sm">Sync Audio/Visuel</span>
                        <span className={`text-sm font-bold ${scoreClass(analysis.visual_audio_sync)}`}>
                          {pct(analysis.visual_audio_sync)}
                        </span>
                      </div>
                      <Progress value={bar(analysis.visual_audio_sync)} />
                    </div>

                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="text-sm">Lisibilité Sous-titres</span>
                        <span className={`text-sm font-bold ${scoreClass(analysis.subtitle_readability)}`}>
                          {pct(analysis.subtitle_readability)}
                        </span>
                      </div>
                      <Progress value={bar(analysis.subtitle_readability)} />
                    </div>
                  </CardContent>
                </Card>

                {/* Visual Quality */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Palette className="w-5 h-5" />
                      Qualité Visuelle
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Clutter Visuel</p>
                        <div className="flex items-center gap-2">
                          <Progress value={bar(analysis.visual_clutter_avg)} className="flex-1" />
                          <span className="text-sm">{pct(analysis.visual_clutter_avg)}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Pénalité Clutter</p>
                        <div className="flex items-center gap-2">
                          <Progress value={bar(analysis.clutter_penalty)} className="flex-1" />
                          <span className="text-sm">{pct(analysis.clutter_penalty)}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Narrative Tab */}
          <TabsContent value="narrative">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 p-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Structure Narrative</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {analysis.story_arc && (
                      <>
                        {/* Setup */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">Setup</h4>
                            <Badge variant="outline">
                              {formatDuration(analysis.story_arc.setup?.start)} - {formatDuration(analysis.story_arc.setup?.end)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Clarté:</span>
                            <Progress value={bar(analysis.story_arc.setup?.clarity)} className="flex-1" />
                            <span className="text-sm font-bold">
                              {pct(analysis.story_arc.setup?.clarity)}
                            </span>
                          </div>
                        </div>

                        {/* Tension */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">Tension</h4>
                            <Badge variant="outline">
                              {formatDuration(analysis.story_arc.tension?.start)} - {formatDuration(analysis.story_arc.tension?.end)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Clarté:</span>
                            <Progress value={bar(analysis.story_arc.tension?.clarity)} className="flex-1" />
                            <span className="text-sm font-bold">
                              {pct(analysis.story_arc.tension?.clarity)}
                            </span>
                          </div>
                        </div>

                        {/* Resolution */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">Résolution</h4>
                            <Badge variant="outline">
                              {formatDuration(analysis.story_arc.resolution?.start)} - {formatDuration(analysis.story_arc.resolution?.end)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Clarté:</span>
                            <Progress value={bar(analysis.story_arc.resolution?.clarity)} className="flex-1" />
                            <span className="text-sm font-bold">
                              {pct(analysis.story_arc.resolution?.clarity)}
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Emotions */}
                {analysis.dominant_emotions && analysis.dominant_emotions.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Émotions Détectées</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {analysis.dominant_emotions.map((emotion: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between">
                            <span className="text-sm">{emotion.emotion}</span>
                            <div className="flex items-center gap-2">
                              <Progress value={(emotion.duration / analysis.duration_seconds) * 100} className="w-32" />
                              <span className="text-xs text-muted-foreground">
                                {formatDuration(emotion.duration)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Attention Tab */}
          <TabsContent value="attention">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 p-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Eye className="w-5 h-5" />
                      Points d'Attention (Hook Points)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {analysis.hook_points?.map((hook: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                          <div>
                            <p className="font-semibold">Frame #{hook.frame_index}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatDuration(hook.timestamp)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Salience</p>
                            <p className={`text-lg font-bold ${getScoreColor(hook.avg_salience * 100)}`}>
                              {Math.round(hook.avg_salience * 100)}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Hook 0-2s
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Visibilité Produit/Offre (premières 2s)</span>
                      <span className={`text-2xl font-bold ${scoreClass(analysis.hook_0_2s_visibility)}`}>
                        {pct(analysis.hook_0_2s_visibility)}
                      </span>
                    </div>
                    <Progress value={bar(analysis.hook_0_2s_visibility)} className="mt-2" />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Lisibilité</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between mb-2">
                          <span className="text-sm">Lisibilité Texte Moyenne</span>
                          <span className="text-sm font-bold">
                            {pct(analysis.text_legibility_avg)}
                          </span>
                        </div>
                        <Progress value={bar(analysis.text_legibility_avg)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Brand Tab */}
          <TabsContent value="brand">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 p-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Award className="w-5 h-5" />
                      Présence de la Marque
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Logo Dwell Time</p>
                      <div className="flex items-center justify-between">
                        <Progress value={Math.min((analysis.logo_dwell / 10) * 100, 100)} className="flex-1 mr-4" />
                        <span className="text-xl font-bold">{analysis.logo_dwell?.toFixed(2)}s</span>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Brand Object Dwell Time</p>
                      <div className="flex items-center justify-between">
                        <Progress value={Math.min((analysis.brand_object_dwell / 15) * 100, 100)} className="flex-1 mr-4" />
                        <span className="text-xl font-bold">{analysis.brand_object_dwell?.toFixed(2)}s</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Platform Fit */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="w-5 h-5" />
                      Adaptation Plateforme
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {analysis.safezone_alignment && Object.entries(analysis.safezone_alignment).map(([platform, score]: [string, any]) => (
                        <div key={platform}>
                          <div className="flex justify-between mb-2">
                            <span className="text-sm capitalize">{platform.replace('_', ' ')}</span>
                            <span className={`text-sm font-bold ${scoreClass(score)}`}>
                              {pct(score)}
                            </span>
                          </div>
                          <Progress value={bar(score)} />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Audio Tab */}
          <TabsContent value="audio">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-4 p-4">
                {analysis.audio_transcript && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <MessageSquare className="w-5 h-5" />
                        Transcription Audio
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm whitespace-pre-wrap">{analysis.audio_transcript}</p>
                    </CardContent>
                  </Card>
                )}

                {analysis.audio_sentiment && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Sentiment Audio</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <div className="flex justify-between mb-2">
                          <span className="text-sm">Valence</span>
                          <span className="text-sm font-bold">
                            {Math.round((analysis.audio_sentiment.valence + 1) * 50)}%
                          </span>
                        </div>
                        <Progress value={(analysis.audio_sentiment.valence + 1) * 50} />
                      </div>

                      <div>
                        <div className="flex justify-between mb-2">
                          <span className="text-sm">Arousal (Énergie)</span>
                          <span className="text-sm font-bold">
                            {Math.round(analysis.audio_sentiment.arousal * 100)}%
                          </span>
                        </div>
                        <Progress value={analysis.audio_sentiment.arousal * 100} />
                      </div>

                      <div>
                        <p className="text-sm text-muted-foreground">Émotion Dominante</p>
                        <Badge variant="secondary" className="mt-1">
                          {analysis.audio_sentiment.dominant_emotion}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>Densité Verbale</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Mots par Seconde</p>
                        <p className="text-2xl font-bold">{hasValue(analysis.words_per_second) ? analysis.words_per_second.toFixed(1) : NOT_AVAILABLE}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Score de Densité</p>
                        <div className="flex items-center gap-2">
                          <Progress value={bar(analysis.verbal_density_score)} className="flex-1" />
                          <span className="text-sm font-bold">
                            {pct(analysis.verbal_density_score)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          </TabsContent>
            </Tabs>
            </div>
          </ScrollArea>
        </DialogContent>
    </Dialog>
  );
}