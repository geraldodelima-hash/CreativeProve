import { useEffect, useState } from 'react';
import { Layout } from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { Activity, AlertCircle, CheckCircle, Clock, XCircle, Image as ImageIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface AnalysisExecution {
  id: string;
  creative_id: string;
  execution_type: string;
  status: string;
  step: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  failed_at: string | null;
  retry_count: number;
}

interface Creative {
  id: string;
  title: string;
  analyzed_at: string | null;
  overall_score: number | null;
  analyzing_status: string | null;
  created_at: string;
  updated_at: string;
}

interface PresetLog {
  id: string;
  preset_id: string | null;
  changed_by: string | null;
  changes: any;
  created_at: string;
}

export default function ActivityLogs() {
  const [analyses, setAnalyses] = useState<AnalysisExecution[]>([]);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [presetLogs, setPresetLogs] = useState<PresetLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    try {
      // Charger les exécutions d'analyses
      const { data: analysisData } = await supabase
        .from('analysis_executions')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(100);

      if (analysisData) setAnalyses(analysisData);

      // Charger les creatives avec historique d'analyse
      const { data: creativesData } = await supabase
        .from('creatives')
        .select('id, title, analyzed_at, overall_score, analyzing_status, created_at, updated_at')
        .not('analyzed_at', 'is', null)
        .order('analyzed_at', { ascending: false })
        .limit(100);

      if (creativesData) setCreatives(creativesData);

      // Charger les logs de presets
      const { data: presetData } = await supabase
        .from('scoring_preset_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (presetData) setPresetLogs(presetData);
    } catch (error) {
      console.error('Error loading logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", icon: any }> = {
      completed: { variant: "default", icon: CheckCircle },
      pending: { variant: "secondary", icon: Clock },
      processing: { variant: "outline", icon: Activity },
      failed: { variant: "destructive", icon: XCircle },
      error: { variant: "destructive", icon: AlertCircle }
    };

    const config = variants[status] || variants.processing;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    );
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Historique d'activité</h1>
          <p className="text-muted-foreground">
            Consultez l'historique complet des analyses et modifications
          </p>
        </div>

        <Tabs defaultValue="creatives" className="space-y-4">
          <TabsList>
            <TabsTrigger value="creatives">Analyses créatives</TabsTrigger>
            <TabsTrigger value="executions">Exécutions détaillées</TabsTrigger>
            <TabsTrigger value="presets">Modifications de presets</TabsTrigger>
          </TabsList>

          <TabsContent value="creatives" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Historique des analyses</CardTitle>
                <CardDescription>
                  Historique des 100 dernières analyses de creatives
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  {loading ? (
                    <div className="space-y-3">
                      {[...Array(5)].map((_, i) => (
                        <Skeleton key={i} className="h-24 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {creatives.map((creative) => (
                        <Card key={creative.id} className="border-l-4" style={{
                          borderLeftColor: creative.overall_score 
                            ? creative.overall_score >= 70 ? 'hsl(var(--primary))' 
                            : creative.overall_score >= 50 ? 'hsl(142 76% 36%)' 
                            : 'hsl(var(--destructive))'
                            : 'hsl(var(--muted))'
                        }}>
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="space-y-1 flex-1">
                                <div className="flex items-center gap-2">
                                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                                  <span className="font-medium">{creative.title}</span>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  {creative.overall_score && (
                                    <Badge variant="outline" className="gap-1">
                                      Score: {creative.overall_score}/100
                                    </Badge>
                                  )}
                                  {creative.analyzing_status && (
                                    <Badge variant="secondary">{creative.analyzing_status}</Badge>
                                  )}
                                </div>
                                <p className="text-xs font-mono text-muted-foreground">
                                  ID: {creative.id.slice(0, 8)}...
                                </p>
                              </div>
                              <div className="text-right text-xs text-muted-foreground">
                                <p>Créé: {format(new Date(creative.created_at), 'dd/MM/yyyy HH:mm')}</p>
                                {creative.analyzed_at && (
                                  <p className="text-primary font-medium">
                                    Analysé: {format(new Date(creative.analyzed_at), 'dd/MM/yyyy HH:mm')}
                                  </p>
                                )}
                                <p className="text-xs">
                                  MAJ: {format(new Date(creative.updated_at), 'dd/MM/yyyy HH:mm')}
                                </p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                      {creatives.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                          Aucune creative analysée trouvée
                        </div>
                      )}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="executions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Exécutions d'analyses</CardTitle>
                <CardDescription>
                  Historique des 100 dernières exécutions (nettoyées automatiquement après 24h)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  {loading ? (
                    <div className="space-y-3">
                      {[...Array(5)].map((_, i) => (
                        <Skeleton key={i} className="h-24 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {analyses.map((analysis) => (
                        <Card key={analysis.id} className="border-l-4" style={{
                          borderLeftColor: analysis.status === 'completed' ? 'hsl(var(--primary))' :
                                         analysis.status === 'failed' ? 'hsl(var(--destructive))' :
                                         'hsl(var(--muted))'
                        }}>
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  {getStatusBadge(analysis.status)}
                                  <Badge variant="outline">{analysis.execution_type}</Badge>
                                  {analysis.step && (
                                    <span className="text-sm text-muted-foreground">
                                      Étape: {analysis.step}
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm font-mono text-muted-foreground">
                                  ID: {analysis.creative_id.slice(0, 8)}...
                                </p>
                                {analysis.error_message && (
                                  <div className="mt-2 rounded-md bg-destructive/10 p-2">
                                    <p className="text-xs text-destructive font-mono">
                                      {analysis.error_message}
                                    </p>
                                  </div>
                                )}
                                {analysis.retry_count > 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    Tentatives: {analysis.retry_count}
                                  </p>
                                )}
                              </div>
                              <div className="text-right text-xs text-muted-foreground">
                                <p>Démarré: {format(new Date(analysis.started_at), 'dd/MM/yyyy HH:mm:ss')}</p>
                                {analysis.completed_at && (
                                  <p className="text-green-600">
                                    Terminé: {format(new Date(analysis.completed_at), 'HH:mm:ss')}
                                  </p>
                                )}
                                {analysis.failed_at && (
                                  <p className="text-destructive">
                                    Échoué: {format(new Date(analysis.failed_at), 'HH:mm:ss')}
                                  </p>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                      {analyses.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                          <p>Aucune exécution en cours</p>
                          <p className="text-xs mt-2">Les exécutions terminées sont automatiquement nettoyées après 24h</p>
                        </div>
                      )}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="presets" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Modifications de presets</CardTitle>
                <CardDescription>
                  Historique des 100 dernières modifications de presets de scoring
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  {loading ? (
                    <div className="space-y-3">
                      {[...Array(5)].map((_, i) => (
                        <Skeleton key={i} className="h-32 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {presetLogs.map((log) => (
                        <Card key={log.id}>
                          <CardContent className="p-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Activity className="h-4 w-4 text-primary" />
                                  <span className="font-medium">Modification de preset</span>
                                </div>
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(log.created_at), 'dd/MM/yyyy HH:mm:ss')}
                                </span>
                              </div>
                              {log.preset_id && (
                                <p className="text-sm font-mono text-muted-foreground">
                                  Preset ID: {log.preset_id.slice(0, 8)}...
                                </p>
                              )}
                              {log.changed_by && (
                                <p className="text-sm text-muted-foreground">
                                  Modifié par: {log.changed_by.slice(0, 8)}...
                                </p>
                              )}
                              <div className="mt-2 rounded-md bg-muted p-3">
                                <p className="text-xs font-semibold mb-1">Changements:</p>
                                <pre className="text-xs overflow-x-auto">
                                  {JSON.stringify(log.changes, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                      {presetLogs.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                          Aucune modification trouvée
                        </div>
                      )}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
