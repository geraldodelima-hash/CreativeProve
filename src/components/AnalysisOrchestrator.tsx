import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface AnalysisOrchestratorProps {
  creativeId: string;
  onComplete?: () => void;
  onError?: (error: string) => void;
}

interface ExecutionStatus {
  status: 'idle' | 'running' | 'completed' | 'failed' | 'already_running';
  currentStep?: 'eye-tracking' | 'emotional-analysis' | 'resonance' | 'insights' | 'completed';
  executionId?: string;
  error?: string;
  allowRetry?: boolean;
}

export function AnalysisOrchestrator({ 
  creativeId, 
  onComplete,
  onError 
}: AnalysisOrchestratorProps) {
  const [executionStatus, setExecutionStatus] = useState<ExecutionStatus>({ status: 'idle' });
  const [isPolling, setIsPolling] = useState(false);

  const startAnalysis = async (forceRestart = false) => {
    setExecutionStatus({ status: 'running', currentStep: 'eye-tracking' });

    try {
      const { data, error } = await supabase.functions.invoke('orchestrate-analysis', {
        body: {
          creative_id: creativeId,
          force_restart: forceRestart
        }
      });

      if (error) {
        throw error;
      }

      // Check if already running
      if (data.status === 'already_running') {
        setExecutionStatus({
          status: 'already_running',
          currentStep: data.current_step,
          executionId: data.execution_id
        });
        
        toast.info('Analyse déjà en cours', {
          description: `Étape actuelle: ${getStepLabel(data.current_step)}`
        });

        // Start polling for completion
        startPolling(data.execution_id);
        return;
      }

      // Analysis completed successfully
      if (data.success) {
        setExecutionStatus({ 
          status: 'completed',
          executionId: data.execution_id
        });
        
        toast.success('Analyse complète réussie', {
          description: 'Eye-tracking, analyse émotionnelle, résonance et insights terminés'
        });

        onComplete?.();
      }

    } catch (err: any) {
      console.error('Orchestrator error:', err);
      
      const errorData = err.message ? JSON.parse(err.message) : err;
      
      setExecutionStatus({
        status: 'failed',
        currentStep: errorData.step,
        error: errorData.details || errorData.error,
        allowRetry: errorData.allow_retry
      });

      toast.error('Erreur d\'analyse', {
        description: getErrorMessage(errorData)
      });

      onError?.(errorData.details || errorData.error);
    }
  };

  const startPolling = (executionId: string) => {
    setIsPolling(true);
    
    const pollInterval = setInterval(async () => {
      const { data, error } = await supabase
        .from('analysis_executions')
        .select('*')
        .eq('id', executionId)
        .single();

      if (error || !data) {
        clearInterval(pollInterval);
        setIsPolling(false);
        return;
      }

      const validSteps = ['eye-tracking', 'emotional-analysis', 'resonance', 'insights', 'completed'];
      const step = validSteps.includes(data.step) ? data.step as 'eye-tracking' | 'emotional-analysis' | 'resonance' | 'insights' | 'completed' : undefined;

      setExecutionStatus({
        status: data.status === 'completed' ? 'completed' : 
                data.status === 'failed' ? 'failed' : 'running',
        currentStep: step,
        executionId: data.id,
        error: data.error_message
      });

      if (data.status === 'completed') {
        clearInterval(pollInterval);
        setIsPolling(false);
        toast.success('Analyse terminée');
        onComplete?.();
      } else if (data.status === 'failed') {
        clearInterval(pollInterval);
        setIsPolling(false);
        toast.error('Analyse échouée', {
          description: data.error_message
        });
        onError?.(data.error_message);
      }
    }, 3000); // Poll every 3 seconds
  };

  const getStepLabel = (step?: string) => {
    switch (step) {
      case 'eye-tracking':
        return 'Analyse Eye-Tracking';
      case 'emotional-analysis':
        return 'Analyse Émotionnelle';
      case 'resonance':
        return 'Analyse de Résonance';
      case 'insights':
        return 'Génération Insights';
      case 'completed':
        return 'Terminé';
      default:
        return 'Initialisation';
    }
  };

  const getErrorMessage = (errorData: any) => {
    if (errorData.step === 'eye-tracking') {
      return 'L\'analyse eye-tracking a échoué. Pipeline arrêté.';
    }
    if (errorData.step === 'emotional-analysis') {
      return 'Eye-tracking OK mais l\'analyse émotionnelle a échoué.';
    }
    if (errorData.step === 'resonance') {
      return 'Analyse émotionnelle OK mais la résonance a échoué.';
    }
    if (errorData.step === 'insights') {
      return 'Résonance OK mais la génération d\'insights a échoué.';
    }
    return errorData.details || errorData.error || 'Erreur inconnue';
  };

  const renderStepStatus = (step: string, current?: string) => {
    const stepOrder = ['eye-tracking', 'emotional-analysis', 'resonance', 'insights'];
    const currentIndex = stepOrder.indexOf(current || '');
    const stepIndex = stepOrder.indexOf(step);

    if (executionStatus.status === 'failed' && current === step) {
      return <XCircle className="h-5 w-5 text-destructive" />;
    }

    if (executionStatus.status === 'completed' || stepIndex < currentIndex || current === 'completed') {
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    }

    if (current === step && executionStatus.status === 'running') {
      return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
    }

    return <div className="h-5 w-5 rounded-full border-2 border-muted" />;
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Pipeline d'Analyse Séquentiel</h3>
          <Badge variant={
            executionStatus.status === 'completed' ? 'default' :
            executionStatus.status === 'failed' ? 'destructive' :
            executionStatus.status === 'running' ? 'secondary' : 'outline'
          }>
            {executionStatus.status === 'idle' && 'Non démarré'}
            {executionStatus.status === 'running' && 'En cours'}
            {executionStatus.status === 'completed' && 'Terminé'}
            {executionStatus.status === 'failed' && 'Échec'}
            {executionStatus.status === 'already_running' && 'En cours'}
          </Badge>
        </div>

        {/* Pipeline Steps */}
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            {renderStepStatus('eye-tracking', executionStatus.currentStep)}
            <div className="flex-1">
              <div className="font-medium">Étape 1: Eye-Tracking</div>
              <div className="text-sm text-muted-foreground">
                Analyse visuelle avec Vertex AI + Gemini
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            {renderStepStatus('emotional-analysis', executionStatus.currentStep)}
            <div className="flex-1">
              <div className="font-medium">Étape 2: Analyse Émotionnelle</div>
              <div className="text-sm text-muted-foreground">
                Correspondance avec les cibles
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            {renderStepStatus('resonance', executionStatus.currentStep)}
            <div className="flex-1">
              <div className="font-medium">Étape 3: Résonance Dynamique</div>
              <div className="text-sm text-muted-foreground">
                Compatibilité avec tous les targets
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            {renderStepStatus('insights', executionStatus.currentStep)}
            <div className="flex-1">
              <div className="font-medium">Étape 4: Insights IA</div>
              <div className="text-sm text-muted-foreground">
                Recommandations et alertes
              </div>
            </div>
          </div>
        </div>

        {/* Error Display */}
        {executionStatus.status === 'failed' && executionStatus.error && (
          <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <AlertCircle className="h-5 w-5 text-destructive mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="font-medium text-destructive">Erreur détectée</div>
              <div className="text-sm text-destructive/80 mt-1">
                {executionStatus.error}
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          {executionStatus.status === 'idle' && (
            <Button onClick={() => startAnalysis(false)} className="flex-1">
              <Loader2 className="h-4 w-4 mr-2" />
              Démarrer l'analyse
            </Button>
          )}

          {executionStatus.status === 'failed' && executionStatus.allowRetry && (
            <Button onClick={() => startAnalysis(true)} variant="destructive" className="flex-1">
              Relancer l'analyse
            </Button>
          )}

          {executionStatus.status === 'already_running' && (
            <Button variant="outline" disabled className="flex-1">
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Analyse en cours...
            </Button>
          )}

          {executionStatus.status === 'completed' && (
            <Button onClick={() => startAnalysis(true)} variant="outline" className="flex-1">
              Relancer l'analyse
            </Button>
          )}
        </div>

        {/* Info Box */}
        <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-blue-500/80">
              <strong>Pipeline séquentiel:</strong> Eye-tracking → Analyse émotionnelle → Résonance → Insights. 
              Chaque étape dépend du succès de la précédente.
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
