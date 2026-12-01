import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { 
  Upload, 
  Search, 
  Loader2, 
  FileImage, 
  Trash2, 
  Sparkles, 
  Eye, 
  Youtube, 
  Edit, 
  FileSpreadsheet, 
  Wand2, 
  Settings, 
  X, 
  Folder, 
  FolderOpen, 
  CheckSquare, 
  Square,
  BarChart3,
  Glasses,
  Video,
  Grid3x3,
  List,
  TrendingUp,
  Play,
  Zap,
  Target,
  Filter,
  AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { AnalysisDetailModal } from '@/components/AnalysisDetailModal';
import { AnalyzeCreativeDialog } from '@/components/AnalyzeCreativeDialog';
import { UnifiedUploadDialog } from '@/components/UnifiedUploadDialog';
import { AtomsMappingModal } from '@/components/AtomsMappingModal';
import { EditCreativeNameDialog } from '@/components/EditCreativeNameDialog';
import { NamingConventionDialog } from '@/components/NamingConventionDialog';
import { AnimatedLogoLoader } from '@/components/AnimatedLogoLoader';
import { EyeTrackingModal } from '@/components/EyeTrackingModal';
import { ResonanceModal } from '@/components/ResonanceModal';
import { InsightsModal } from '@/components/InsightsModal';
import { FolderManager } from '@/components/FolderManager';
import { EditFolderDialog } from '@/components/EditFolderDialog';
import { AnalyticsMode } from '@/components/AnalyticsMode';
import { VideoAnalysisModal } from '@/components/VideoAnalysisModal';
import { ViewAnalysisButton } from '@/components/ViewAnalysisButton';
import { ScoreCircular } from '@/components/ScoreCircular';
import { useEyeTrackingCache } from '@/hooks/useEyeTrackingCache';
import * as XLSX from 'xlsx';

interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  tags: string[];
  ai_analysis: any;
  overall_score: number | null;
  score_breakdown: any;
  recommendations: string[] | null;
  verdict: string | null;
  analytical_summary: string | null;
  strategic_interpretation: string | null;
  suggested_platforms: string[] | null;
  analyzing_status: string | null;
  analyzed_at: string | null;
  created_at: string;
  folder_id: string | null;
  suggested_targets: Array<{
    target_id: string;
    target_name: string;
    affinity_score: number;
    reason: string;
  }> | null;
  best_practices_score?: number | null;
  format?: string | null;
  ratio?: string | null;
  channel?: string | null;
  context?: string | null;
  duration?: number | null;
}

interface FolderType {
  id: string;
  name: string;
  color: string;
  created_at: string;
  client?: string | null;
  campaign?: string | null;
  platforms?: string[] | null;
}

export default function CreativeLibrary() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCreative, setSelectedCreative] = useState<Creative | null>(null);
  const [scoreModalOpen, setScoreModalOpen] = useState(false);
  const [analyzeDialogOpen, setAnalyzeDialogOpen] = useState(false);
  const [creativeToAnalyze, setCreativeToAnalyze] = useState<{ id: string; url: string; fileType?: string } | null>(null);
  const [sortBy, setSortBy] = useState<'date' | 'score'>('date');
  const [scoreOrder, setScoreOrder] = useState<'desc' | 'asc'>('desc');
  const [targets, setTargets] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedTargetIds, setSelectedTargetIds] = useState<Set<string>>(new Set());
  const [targetMatches, setTargetMatches] = useState<Map<string, number>>(new Map());
  const [unifiedUploadDialogOpen, setUnifiedUploadDialogOpen] = useState(false);
  const [atomsMappingOpen, setAtomsMappingOpen] = useState(false);
  const [selectedCreativeForAtoms, setSelectedCreativeForAtoms] = useState<Creative | null>(null);
  const [editNameDialogOpen, setEditNameDialogOpen] = useState(false);
  const [creativeToEdit, setCreativeToEdit] = useState<{ id: string; title: string } | null>(null);
  const [namingConventionOpen, setNamingConventionOpen] = useState(false);
  const [selectedCreativesForNaming, setSelectedCreativesForNaming] = useState<Array<{
    id: string;
    title: string;
    suggested_platforms?: string[];
    suggested_targets?: Array<{
      target_id: string;
      target_name: string;
      affinity_score: number;
      reason: string;
    }>;
  }>>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [scoringPresets, setScoringPresets] = useState<Array<{ id: string; name: string }>>([]);
  const [eyeTrackingOpen, setEyeTrackingOpen] = useState(false);
  const [selectedCreativeForEyeTracking, setSelectedCreativeForEyeTracking] = useState<Creative | null>(null);
  const [resonanceModalOpen, setResonanceModalOpen] = useState(false);
  const [selectedCreativeForResonance, setSelectedCreativeForResonance] = useState<Creative | null>(null);
  const [insightsModalOpen, setInsightsModalOpen] = useState(false);
  const [selectedCreativeForInsights, setSelectedCreativeForInsights] = useState<Creative | null>(null);
  
  // Folder management
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(new Set());
  const [draggedCreative, setDraggedCreative] = useState<string | null>(null);
  
  // Multi-selection
  const [selectedCreativeIds, setSelectedCreativeIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  
  // Edit folder dialog
  const [editFolderOpen, setEditFolderOpen] = useState(false);
  const [folderToEdit, setFolderToEdit] = useState<FolderType | null>(null);
  const [showAnalyticsMode, setShowAnalyticsMode] = useState(false);
  
  // Video analysis
  const [videoAnalysisOpen, setVideoAnalysisOpen] = useState(false);
  const [videoAnalysisData, setVideoAnalysisData] = useState<any>(null);
  const [selectedCreativeForVideo, setSelectedCreativeForVideo] = useState<Creative | null>(null);
  const [analyzingVideo, setAnalyzingVideo] = useState<string | null>(null);
  const [analysisSteps, setAnalysisSteps] = useState<Map<string, { step: string; progress: number }>>(new Map());
  
  // View mode
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  const { getAnalysis } = useEyeTrackingCache();

  useEffect(() => {
    fetchCreatives();
    loadScoringPresets();
    loadTargets();
    loadFolders();
    
    // Check URL params for target filter
    const targetParam = searchParams.get('target');
    if (targetParam) {
      setSelectedTargetIds(new Set([targetParam]));
    }
  }, []);

  useEffect(() => {
    if (selectedTargetIds.size > 0) {
      selectedTargetIds.forEach(targetId => loadTargetMatches(targetId));
    } else {
      setTargetMatches(new Map());
    }
  }, [selectedTargetIds]);

  const loadScoringPresets = async () => {
    const { data, error } = await supabase
      .from('scoring_presets')
      .select('id, name')
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading presets:', error);
      return;
    }

    if (data && data.length > 0) {
      setScoringPresets(data);
      // Select the first default preset or the first preset
      const defaultPreset = data.find(p => p.name.toLowerCase().includes('default')) || data[0];
      setSelectedPresetId(defaultPreset.id);
    }
  };

  const loadTargets = async () => {
    const { data, error } = await supabase
      .from('targets')
      .select('id, name')
      .eq('status', 'active')
      .order('name');

    if (!error && data) {
      setTargets(data);
    }
  };

  const loadTargetMatches = async (targetId: string) => {
    const { data, error } = await supabase
      .from('target_creative_matches')
      .select('creative_id, emotional_match, affinity_score')
      .eq('target_id', targetId);

    if (!error && data) {
      const matchMap = new Map<string, number>();
      data.forEach(match => {
        // Use affinity_score (global score) instead of emotional_match (sub-dimension)
        matchMap.set(match.creative_id, match.affinity_score || match.emotional_match || 0);
      });
      setTargetMatches(matchMap);
    }
  };

  const handleClearTargetFilter = () => {
    setSelectedTargetIds(new Set());
    searchParams.delete('target');
    setSearchParams(searchParams);
  };
  
  const toggleFolderSelection = (folderId: string) => {
    const newSelection = new Set(selectedFolderIds);
    if (newSelection.has(folderId)) {
      newSelection.delete(folderId);
    } else {
      newSelection.add(folderId);
    }
    setSelectedFolderIds(newSelection);
  };
  
  const toggleTargetSelection = (targetId: string) => {
    const newSelection = new Set(selectedTargetIds);
    if (newSelection.has(targetId)) {
      newSelection.delete(targetId);
    } else {
      newSelection.add(targetId);
    }
    setSelectedTargetIds(newSelection);
    
    // Update URL params
    if (newSelection.size > 0) {
      searchParams.set('target', Array.from(newSelection).join(','));
    } else {
      searchParams.delete('target');
    }
    setSearchParams(searchParams);
  };

  const loadFolders = async () => {
    const { data, error } = await supabase
      .from('folders')
      .select('*')
      .order('name');

    if (!error && data) {
      setFolders(data);
    }
  };

  const handleDragStart = (creativeId: string) => {
    setDraggedCreative(creativeId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDropOnFolder = async (folderId: string | null) => {
    if (!draggedCreative) return;

    try {
      const { error } = await supabase
        .from('creatives')
        .update({ folder_id: folderId })
        .eq('id', draggedCreative);

      if (error) throw error;

      toast.success(folderId ? 'Criativo movido para a pasta' : 'Criativo removido da pasta');
      fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao mover criativo');
      console.error(error);
    } finally {
      setDraggedCreative(null);
    }
  };

  const handleDropOnCreative = async (targetCreativeId: string) => {
    if (!draggedCreative || draggedCreative === targetCreativeId) {
      setDraggedCreative(null);
      return;
    }

    // Criar pasta automaticamente com os dois criativos
    const creative1 = creatives.find(c => c.id === draggedCreative);
    const creative2 = creatives.find(c => c.id === targetCreativeId);

    if (!creative1 || !creative2) return;

    const folderName = `${creative1.title.substring(0, 20)} + ${creative2.title.substring(0, 20)}`;

    try {
      // Criar pasta
      const { data: newFolder, error: folderError } = await supabase
        .from('folders')
        .insert({ name: folderName })
        .select()
        .single();

      if (folderError) throw folderError;

      // Mover ambos criativos para a pasta
      const { error: updateError } = await supabase
        .from('creatives')
        .update({ folder_id: newFolder.id })
        .in('id', [draggedCreative, targetCreativeId]);

      if (updateError) throw updateError;

      toast.success(`Pasta "${folderName}" criada com 2 criativos`);
      loadFolders();
      fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao criar pasta');
      console.error(error);
    } finally {
      setDraggedCreative(null);
    }
  };

  const toggleSelectAll = () => {
    const currentCreatives = getCurrentFolderCreatives();
    if (selectedCreativeIds.size === currentCreatives.length) {
      setSelectedCreativeIds(new Set());
    } else {
      setSelectedCreativeIds(new Set(currentCreatives.map(c => c.id)));
    }
  };

  const toggleCreativeSelection = (creativeId: string) => {
    const newSelection = new Set(selectedCreativeIds);
    if (newSelection.has(creativeId)) {
      newSelection.delete(creativeId);
    } else {
      newSelection.add(creativeId);
    }
    setSelectedCreativeIds(newSelection);
  };

  const handleBulkMoveToFolder = async (folderId: string | null) => {
    if (selectedCreativeIds.size === 0) return;

    try {
      const { error } = await supabase
        .from('creatives')
        .update({ folder_id: folderId })
        .in('id', Array.from(selectedCreativeIds));

      if (error) throw error;

      toast.success(`${selectedCreativeIds.size} criativo(s) movido(s)`);
      setSelectedCreativeIds(new Set());
      setSelectionMode(false);
      fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao mover criativos');
      console.error(error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedCreativeIds.size === 0) return;
    if (!confirm(`Tem certeza que deseja excluir ${selectedCreativeIds.size} criativo(s)?`)) return;

    const creativeIds = Array.from(selectedCreativeIds);

    try {
      await Promise.all(
        creativeIds.map(async (creativeId) => {
          try {
            const { error } = await supabase.functions.invoke('delete-creative', {
              body: { creativeId },
            });

            if (error) throw error;
          } catch (error) {
            const { data: existingCreative, error: lookupError } = await supabase
              .from('creatives')
              .select('id')
              .eq('id', creativeId)
              .maybeSingle();

            if (lookupError || existingCreative) {
              throw error;
            }
          }
        })
      );

      setCreatives((prev) => prev.filter((creative) => !selectedCreativeIds.has(creative.id)));
      toast.success(`${selectedCreativeIds.size} criativo(s) excluído(s)`);
      setSelectedCreativeIds(new Set());
      setSelectionMode(false);
      await fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao excluir criativos');
      console.error('Bulk delete error:', error);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!confirm('Excluir esta pasta? Os criativos não serão excluídos.')) return;

    try {
      const { error } = await supabase
        .from('folders')
        .delete()
        .eq('id', folderId);

      if (error) throw error;

      toast.success('Pasta excluída');
      if (selectedFolderIds.has(folderId)) {
        const newSelection = new Set(selectedFolderIds);
        newSelection.delete(folderId);
        setSelectedFolderIds(newSelection);
      }
      loadFolders();
      fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao excluir pasta');
      console.error(error);
    }
  };

  const getCurrentFolderCreatives = () => {
    return filteredCreatives.filter(c => 
      selectedFolderIds.size === 0 ? true : selectedFolderIds.has(c.folder_id || '')
    );
  };

  const fetchCreatives = async () => {
    const { data, error } = await supabase
      .from('creatives')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Erro ao carregar criativos');
      console.error(error);
    } else {
      // Cast suggested_targets to the correct type
      const creativesWithTypedTargets = (data || []).map(creative => ({
        ...creative,
        suggested_targets: creative.suggested_targets as Array<{
          target_id: string;
          target_name: string;
          affinity_score: number;
          reason: string;
        }> | null
      }));
      setCreatives(creativesWithTypedTargets);
    }
    setLoading(false);
  };

  const handleOpenAnalyzeDialog = async (creativeId: string, fileUrl: string, fileType?: string) => {
    // Ne PAS définir analyzing_status ici - seulement ouvrir le dialog
    // Le statut sera défini quand l'utilisateur clique sur "Iniciar Análise"
    setCreativeToAnalyze({ id: creativeId, url: fileUrl, fileType });
    setAnalyzeDialogOpen(true);
  };

  const handleAnalysisComplete = () => {
    fetchCreatives();
  };

  const handleViewAnalysis = async (creative: Creative) => {
    // Check if it's a video - if so, show video analysis
    if (creative.file_type.startsWith('video')) {
      await handleViewVideoAnalysis(creative);
      return;
    }
    
    // For static images, open analysis modal directly (eye-tracking fallback handled inside)
    // Otherwise show static analysis
    // Récupérer le best_practices_score depuis creative_scores
    const { data: scoreData } = await supabase
      .from('creative_scores')
      .select('best_practices_score')
      .eq('asset_id', creative.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Ajouter le score au creative
    const creativeWithScore = {
      ...creative,
      best_practices_score: scoreData?.best_practices_score || null
    };

    setSelectedCreative(creativeWithScore);
    setScoreModalOpen(true);
  };

  const handleUnifiedAnalyze = async (creative: Creative) => {
    // For both videos and static images, use the analyze dialog
    // This ensures analyze-creative is called, which properly updates analyzed_at and overall_score
    handleOpenAnalyzeDialog(creative.id, creative.file_url, creative.file_type);
  };

  // Função para iniciar a análise completa (Eye Tracking → Ressonância)
  const handleStartFullAnalysis = async (creative: Creative, skipEyeTracking: boolean = false) => {
    try {
      setAnalyzingVideo(creative.id);
      const initialStep = skipEyeTracking ? 'emotional-analysis' : 'eye-tracking';
      setAnalysisSteps(prev => new Map(prev).set(creative.id, { step: skipEyeTracking ? 'Ressonância' : 'Eye Tracking', progress: skipEyeTracking ? 40 : 10 }));
      
      // Update status to analyzing
      await supabase
        .from('creatives')
        .update({ analyzing_status: 'analyzing' })
        .eq('id', creative.id);

      toast.info(skipEyeTracking ? 'Completando análise de Ressonância...' : 'Iniciando análise Eye Tracking...');

      // Call orchestrate-analysis which handles the full pipeline
      const { data, error } = await supabase.functions.invoke('orchestrate-analysis', {
        body: { 
          creative_id: creative.id, 
          force_restart: true,
          skip_eye_tracking: skipEyeTracking
        }
      });

      if (error) throw error;

      // Start polling for status
      const pollInterval = setInterval(async () => {
        const { data: execData } = await supabase
          .from('analysis_executions')
          .select('status, step')
          .eq('creative_id', creative.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (execData) {
          const stepProgress: Record<string, { step: string; progress: number }> = {
            'eye-tracking': { step: 'Eye Tracking', progress: 25 },
            'emotional-analysis': { step: 'Análise Emocional', progress: 50 },
            'scoring': { step: 'Ressonância', progress: 75 },
          };
          
          const currentStep = stepProgress[execData.step || 'eye-tracking'] || { step: 'Processando...', progress: 30 };
          setAnalysisSteps(prev => new Map(prev).set(creative.id, currentStep));

          if (execData.status === 'completed' || execData.status === 'failed') {
            clearInterval(pollInterval);
            setAnalysisSteps(prev => {
              const newMap = new Map(prev);
              newMap.delete(creative.id);
              return newMap;
            });
            setAnalyzingVideo(null);
            fetchCreatives();
            
            if (execData.status === 'completed') {
              toast.success('Análise concluída!');
            } else {
              toast.error('Erro na análise');
            }
          }
        }
      }, 2000);

      // Clear interval after 5 minutes max
      setTimeout(() => {
        clearInterval(pollInterval);
        setAnalyzingVideo(null);
        setAnalysisSteps(prev => {
          const newMap = new Map(prev);
          newMap.delete(creative.id);
          return newMap;
        });
        fetchCreatives();
      }, 300000);

    } catch (error: any) {
      console.error('Error starting analysis:', error);
      toast.error('Erro ao iniciar análise');
      
      // Reset status on error
      await supabase
        .from('creatives')
        .update({ analyzing_status: null })
        .eq('id', creative.id);
      setAnalyzingVideo(null);
      setAnalysisSteps(prev => {
        const newMap = new Map(prev);
        newMap.delete(creative.id);
        return newMap;
      });
    }
  };

  // Fonction pour compléter uniquement l'analyse de résonance (skip eye-tracking)
  const handleCompleteResonanceOnly = (creative: Creative) => {
    handleStartFullAnalysis(creative, true);
  };

  // Helper pour vérifier si une analyse COMPLÈTE existe (eye_tracking ET resonance)
  const hasAnalysis = (creative: Creative) => {
    const ai = creative.ai_analysis as any;
    const hasEyeTracking = Boolean(ai?.eye_tracking);
    const hasResonance = Boolean(ai?.resonance?.analise_comparativa?.length > 0);
    // Afficher le bouton seulement si les deux analyses principales sont présentes
    return hasEyeTracking && hasResonance;
  };

  // Helper pour vérifier si une analyse partielle existe (seulement eye_tracking)
  const hasPartialAnalysis = (creative: Creative) => {
    const ai = creative.ai_analysis as any;
    const hasEyeTracking = Boolean(ai?.eye_tracking);
    const hasResonance = Boolean(ai?.resonance?.analise_comparativa?.length > 0);
    return hasEyeTracking && !hasResonance;
  };

  const handleViewVideoAnalysis = async (creative: Creative) => {
    try {
      const { data, error } = await supabase
        .from('video_analysis')
        .select('*')
        .eq('creative_id', creative.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        toast.info('Aucune analyse vidéo disponible. Lancez une analyse d\'abord.');
        return;
      }

      // Fetch frames too
      const { data: framesData } = await supabase
        .from('video_frames')
        .select('*')
        .eq('video_analysis_id', data.id)
        .order('frame_index');

      setVideoAnalysisData({ ...data, frames: framesData || [] });
      setSelectedCreativeForVideo(creative);
      setVideoAnalysisOpen(true);
    } catch (error: any) {
      console.error('Error fetching video analysis:', error);
      toast.error('Erreur lors du chargement de l\'analyse');
    }
  };

  const handleDeleteCreative = async (creativeId: string, _fileUrl: string) => {
    if (!confirm('Tem certeza que deseja excluir este criativo?')) {
      return;
    }

    try {
      try {
        const { error } = await supabase.functions.invoke('delete-creative', {
          body: { creativeId },
        });

        if (error) throw error;
      } catch (error) {
        const { data: existingCreative, error: lookupError } = await supabase
          .from('creatives')
          .select('id')
          .eq('id', creativeId)
          .maybeSingle();

        if (lookupError || existingCreative) {
          throw error;
        }
      }

      setCreatives((prev) => prev.filter((creative) => creative.id !== creativeId));
      setAnalysisSteps((prev) => {
        const next = new Map(prev);
        next.delete(creativeId);
        return next;
      });
      toast.success('Criativo excluído');
      await fetchCreatives();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao excluir');
      console.error('Delete error:', error);
    }
  };


  const handleExportExcel = () => {
    if (creatives.length === 0) {
      toast.error('Nenhum criativo para exportar');
      return;
    }

    // Create multiple rows for each creative x platform combination
    const exportData: any[] = [];
    
    creatives.forEach((creative) => {
      const platforms = creative.suggested_platforms && creative.suggested_platforms.length > 0 
        ? creative.suggested_platforms 
        : ['N/A'];
      
      const topTarget = creative.suggested_targets?.[0];
      
      platforms.forEach((platform) => {
        exportData.push({
          'Nome': creative.title,
          'Plataforma': platform,
          'Score': creative.overall_score || 'N/A',
          'Target Principal': topTarget?.target_name || 'N/A',
          'Score Afinidade': topTarget?.affinity_score || 'N/A',
          'Todas Targets Sugeridas': creative.suggested_targets
            ?.map(t => `${t.target_name} (${t.affinity_score}%)`)
            .join(', ') || 'N/A',
          'Veredicto': creative.verdict || 'N/A',
          'Data Análise': creative.analyzed_at 
            ? new Date(creative.analyzed_at).toLocaleDateString('pt-BR') 
            : 'N/A',
          'Tags': creative.tags?.join(', ') || 'N/A',
        });
      });
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Criativos');

    // Auto-size columns
    worksheet['!cols'] = [
      { wch: 30 }, // Nome
      { wch: 15 }, // Plataforma
      { wch: 10 }, // Score
      { wch: 20 }, // Target Principal
      { wch: 15 }, // Score Afinidade
      { wch: 40 }, // Todas Targets
      { wch: 30 }, // Veredicto
      { wch: 15 }, // Data Análise
      { wch: 25 }, // Tags
    ];

    const fileName = `criativos_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    toast.success(`Excel exportado: ${fileName}`);
  };

  const handleOpenNamingConvention = () => {
    if (creatives.length === 0) {
      toast.error('Nenhum criativo disponível');
      return;
    }
    setSelectedCreativesForNaming(creatives.map(c => ({
      id: c.id,
      title: c.title,
      suggested_platforms: c.suggested_platforms || undefined,
      suggested_targets: c.suggested_targets || undefined
    })));
    setNamingConventionOpen(true);
  };

  const filteredCreatives = creatives.filter(creative => {
    // Text search filter
    const matchesSearch = creative.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      creative.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    // Target filter
    if (selectedTargetIds.size > 0 && targetMatches.size > 0) {
      return matchesSearch && targetMatches.has(creative.id);
    }
    
    return matchesSearch;
  });

  // Sort creatives
  const sortedCreatives = [...filteredCreatives].sort((a, b) => {
    // If filtering by target, sort by affinity score first
    if (selectedTargetIds.size > 0 && targetMatches.size > 0) {
      const matchA = targetMatches.get(a.id) ?? 0;
      const matchB = targetMatches.get(b.id) ?? 0;
      if (matchA !== matchB) {
        return matchB - matchA; // Higher affinity first
      }
    }
    
    if (sortBy === 'score') {
      const scoreA = a.overall_score ?? -1;
      const scoreB = b.overall_score ?? -1;
      return scoreOrder === 'desc' ? scoreB - scoreA : scoreA - scoreB;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // Calculate global score
  const analyzedCreatives = creatives.filter(c => c.overall_score !== null && c.overall_score !== undefined);
  const globalScore = analyzedCreatives.length > 0
    ? Math.round(analyzedCreatives.reduce((sum, c) => sum + (c.overall_score || 0), 0) / analyzedCreatives.length)
    : null;

  return (
    <Layout>
      <div className="space-y-8 animate-fade-in-up">
        {/* Hero Header with Glassmorphism */}
        <div className="glass-card glass-card-hover rounded-2xl p-8 border border-border/50">
          <div className="flex items-start justify-between gap-6">
            <div className="flex-1 space-y-3">
              <div className="flex items-center gap-4 flex-wrap">
                <h1 className="text-5xl font-bold tracking-tight bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                   Creative Library
                </h1>
                <Button
                  onClick={() => setShowAnalyticsMode(!showAnalyticsMode)}
                  variant={showAnalyticsMode ? "default" : "outline"}
                  size="sm"
                  className="gap-2 hover:scale-105 transition-transform"
                >
                  <Glasses className="h-4 w-4" />
                  {showAnalyticsMode ? t('library.normalMode') : t('library.analyticsMode')}
                </Button>
              </div>
              <p className="text-muted-foreground text-lg">{t('library.subtitle')}</p>
              
              {globalScore !== null && (
                <div className="glass-card rounded-xl p-4 inline-flex items-center gap-4 animate-scale-in">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <span className="text-sm font-semibold text-muted-foreground">{t('library.scoreGlobal')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-4xl font-bold ${
                      globalScore >= 80 ? 'text-green-500' : 
                      globalScore >= 60 ? 'text-yellow-500' : 
                      'text-red-500'
                    }`}>
                      {globalScore}
                    </span>
                    <span className="text-2xl font-medium text-muted-foreground">/100</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ({analyzedCreatives.length} {t('library.analyzed')}{analyzedCreatives.length > 1 ? 's' : ''})
                  </span>
                </div>
              )}
            </div>
            
            <div className="flex gap-3">
              <Button 
                onClick={() => setUnifiedUploadDialogOpen(true)}
                className="gap-2 hover:scale-105 hover-lift transition-all shadow-lg hover:shadow-glow"
              >
                <Upload className="h-4 w-4" />
                {t('library.newCreative')}
              </Button>
            </div>
          </div>
        </div>
        
        {/* Action Bar */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h2 className="text-3xl font-bold">{t('library.creativeLibraryTitle')}</h2>
          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Toggle */}
            <div className="glass-card rounded-lg p-1 flex gap-1">
              <Button
                onClick={() => setViewMode('grid')}
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                className="gap-2 transition-all"
              >
                <Grid3x3 className="h-4 w-4" />
                Grid
              </Button>
              <Button
                onClick={() => setViewMode('list')}
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                className="gap-2 transition-all"
              >
                <List className="h-4 w-4" />
                List
              </Button>
            </div>
            
            <FolderManager onFolderCreated={loadFolders} />
            <Button 
              onClick={() => setSelectionMode(!selectionMode)}
              variant={selectionMode ? 'default' : 'outline'}
              size="sm"
              className="gap-2 hover:scale-105 transition-transform"
            >
              {selectionMode ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
              {selectionMode ? t('library.cancel') : t('library.select')}
            </Button>
            <Button
              onClick={handleExportExcel}
              variant="outline"
              size="sm"
              className="gap-2 hover:scale-105 transition-transform"
              disabled={creatives.length === 0}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {t('library.export')}
            </Button>
          </div>
        </div>

        {/* Folders Navigation */}
        <div className="space-y-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Folder className="h-5 w-5 text-primary" />
              {t('library.folders')}
            </h3>
            {selectedFolderIds.size > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedFolderIds(new Set())}
                className="gap-2 hover:scale-105 transition-transform"
              >
                <X className="h-4 w-4" />
                {t('library.viewAll')} ({selectedFolderIds.size})
              </Button>
            )}
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            {folders.map((folder) => {
              const folderCreatives = creatives.filter(c => c.folder_id === folder.id);
              const folderCount = folderCreatives.length;
              const previewCreatives = folderCreatives.slice(0, 4);
              
              // Calculate average score for folder
              const creativesWithScore = folderCreatives.filter(c => c.overall_score !== null && c.overall_score !== undefined);
              const avgScore = creativesWithScore.length > 0 
                ? Math.round(creativesWithScore.reduce((sum, c) => sum + (c.overall_score || 0), 0) / creativesWithScore.length)
                : null;
              
              const isSelected = selectedFolderIds.has(folder.id);
              
              return (
                <div key={folder.id} className="relative group w-[220px] animate-scale-in" style={{ animationDelay: `${folders.indexOf(folder) * 0.05}s` }}>
                  <div
                    className={`relative glass-card glass-card-hover rounded-xl p-4 cursor-pointer h-[260px] flex flex-col transition-all duration-300 ${
                      isSelected
                        ? 'ring-2 ring-primary shadow-glow' 
                        : ''
                    }`}
                    onClick={() => toggleFolderSelection(folder.id)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDropOnFolder(folder.id)}
                  >
                    {/* Preview Grid */}
                    <div className="mb-3 grid grid-cols-2 gap-1.5 w-full h-28 rounded-lg overflow-hidden bg-background/50 flex-shrink-0 backdrop-blur-sm">
                      {previewCreatives.length > 0 ? (
                        previewCreatives.map((creative, idx) => (
                          <div key={idx} className="relative bg-muted rounded overflow-hidden group-hover:scale-105 transition-transform duration-300">
                            {creative.file_type.startsWith('image') ? (
                              <img
                                src={creative.file_url}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                                <FileImage className="h-4 w-4 text-primary" />
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="col-span-2 flex items-center justify-center">
                          <FolderOpen className="h-10 w-10 text-muted-foreground/20" />
                        </div>
                      )}
                    </div>
                    
                    {/* Folder Info */}
                    <div className="space-y-2 flex-1 min-h-0">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${folder.color}20` }}>
                          <FolderOpen className="h-4 w-4 flex-shrink-0" style={{ color: folder.color }} />
                        </div>
                        <span className="font-semibold text-sm truncate">
                          {folder.name}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {folderCount} item{folderCount !== 1 ? 's' : ''}
                        </span>
                        {avgScore !== null && (
                          <div className={`font-bold text-base ${
                            avgScore >= 80 ? 'text-green-500' :
                            avgScore >= 60 ? 'text-yellow-500' :
                            'text-red-500'
                          }`}>
                            {avgScore}/100
                          </div>
                        )}
                      </div>
                      
                      {/* Categories */}
                      {(folder.client || folder.campaign || (folder.platforms && folder.platforms.length > 0)) && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {folder.client && (
                            <Badge variant="outline" className="text-xs truncate max-w-full backdrop-blur-sm">
                              {folder.client}
                            </Badge>
                          )}
                          {folder.campaign && (
                            <Badge variant="outline" className="text-xs truncate max-w-full backdrop-blur-sm">
                              {folder.campaign}
                            </Badge>
                          )}
                          {folder.platforms && folder.platforms.length > 0 && (
                            <Badge variant="secondary" className="text-xs backdrop-blur-sm">
                              {folder.platforms.length} plataforma{folder.platforms.length !== 1 ? 's' : ''}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="absolute -top-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFolderToEdit(folder);
                        setEditFolderOpen(true);
                      }}
                      className="h-7 w-7 p-0 bg-primary text-primary-foreground rounded-full hover:bg-primary/90"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFolder(folder.id);
                      }}
                      className="h-7 w-7 p-0 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bulk Actions Bar */}
          {selectionMode && (
            <Card className="glass-card p-5 border-primary/50 animate-scale-in">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <Checkbox
                    checked={selectedCreativeIds.size === getCurrentFolderCreatives().length && getCurrentFolderCreatives().length > 0}
                    onCheckedChange={toggleSelectAll}
                    id="select-all"
                    className="scale-110"
                  />
                  <Label htmlFor="select-all" className="font-bold cursor-pointer text-base">
                    {selectedCreativeIds.size} selecionado(s)
                  </Label>
                </div>
                {selectedCreativeIds.size > 0 && (
                  <div className="flex items-center gap-2">
                    <Select onValueChange={handleBulkMoveToFolder}>
                      <SelectTrigger className="w-[200px] glass-card border-border/50">
                        <SelectValue placeholder="Mover para pasta..." />
                      </SelectTrigger>
                      <SelectContent className="glass-card z-50 border-border/50">
                        <SelectItem value="null">Sem pasta</SelectItem>
                        {folders.map((folder) => (
                          <SelectItem key={folder.id} value={folder.id}>
                            <div className="flex items-center gap-2">
                              <FolderOpen className="h-4 w-4" style={{ color: folder.color }} />
                              {folder.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const selected = creatives.filter(c => selectedCreativeIds.has(c.id));
                        setSelectedCreativesForNaming(selected.map(c => ({
                          id: c.id,
                          title: c.title,
                          suggested_platforms: c.suggested_platforms || undefined,
                          suggested_targets: c.suggested_targets || undefined
                        })));
                        setNamingConventionOpen(true);
                      }}
                      className="gap-2 hover:scale-105 transition-transform"
                    >
                      <Wand2 className="h-4 w-4" />
                      Renomear
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleBulkDelete}
                      className="gap-2 hover:scale-105 transition-transform"
                    >
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4 animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[300px]">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground h-5 w-5" />
              <Input
                placeholder="Buscar por nome ou tags..."
                className="pl-12 h-11 glass-card border-border/50 hover:border-primary/50 transition-colors text-base"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            {/* Target Filter */}
            <div className="flex items-center gap-2">
              <Select>
                <SelectTrigger className="w-[220px] h-11 glass-card border-border/50 hover:border-primary/50 transition-colors">
                  <SelectValue placeholder={
                    selectedTargetIds.size === 0 
                      ? "Filtrar por Target" 
                      : `${selectedTargetIds.size} target${selectedTargetIds.size > 1 ? 's' : ''}`
                  } />
                </SelectTrigger>
                <SelectContent className="glass-card z-50 border-border/50">
                  {targets.map(target => (
                    <div
                      key={target.id}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-primary/10 rounded-md transition-colors"
                      onClick={() => toggleTargetSelection(target.id)}
                    >
                      <Checkbox
                        checked={selectedTargetIds.has(target.id)}
                        onCheckedChange={() => toggleTargetSelection(target.id)}
                      />
                      <span className="text-sm">{target.name}</span>
                    </div>
                  ))}
                </SelectContent>
              </Select>
              {selectedTargetIds.size > 0 && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleClearTargetFilter}
                  className="gap-2 hover:scale-105 transition-transform"
                >
                  <X className="h-4 w-4" />
                  Limpar
                </Button>
              )}
            </div>
            
            <div className="flex gap-2">
              <Button 
                variant={sortBy === 'date' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => setSortBy('date')}
                className="hover:scale-105 transition-transform"
              >
                Mais recente
              </Button>
              <Button 
                variant={sortBy === 'score' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => {
                  if (sortBy === 'score') {
                    setScoreOrder(scoreOrder === 'desc' ? 'asc' : 'desc');
                  } else {
                    setSortBy('score');
                    setScoreOrder('desc');
                  }
                }}
                className="hover:scale-105 transition-transform"
              >
                {sortBy === 'score' 
                  ? (scoreOrder === 'desc' ? 'Score Alto ↓' : 'Score Baixo ↑')
                  : 'Score'
                }
              </Button>
            </div>
          </div>

          {selectedTargetIds.size > 0 && (
            <div className="glass-card rounded-xl p-4 border border-primary/30 animate-scale-in">
              <p className="text-sm">
                Mostrando <span className="font-semibold text-primary">{sortedCreatives.length} criação(ões)</span> compatível(eis) com {selectedTargetIds.size} target{selectedTargetIds.size > 1 ? 's' : ''}, ordenado por afinidade emocional
              </p>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : showAnalyticsMode ? (
          <AnalyticsMode selectedFolderIds={selectedFolderIds} />
        ) : viewMode === 'grid' ? (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 items-stretch animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            {getCurrentFolderCreatives().map((creative, index) => (
              <Card 
                key={creative.id} 
                className={`group overflow-hidden relative animate-scale-in rounded-2xl flex flex-col h-full
                  bg-zinc-900/90 backdrop-blur-xl border border-white/10
                  transition-all duration-500 ease-out
                  ${selectedCreativeIds.has(creative.id) 
                    ? 'ring-2 ring-primary/60 shadow-[0_0_40px_hsl(355_85%_50%/0.35)] border-primary/40' 
                    : 'hover:border-primary/30 hover:shadow-[0_0_30px_hsl(355_85%_50%/0.15)]'
                  } ${draggedCreative === creative.id ? 'opacity-20 scale-90' : 'hover:scale-[1.02] hover:-translate-y-2'}`}
                style={{ animationDelay: `${index * 0.03}s` }}
                draggable
                onDragStart={() => handleDragStart(creative.id)}
                onDragOver={handleDragOver}
                onDrop={() => handleDropOnCreative(creative.id)}
              >
                {/* Drag indicator */}
                {draggedCreative && draggedCreative !== creative.id && (
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-dashed border-primary/40 z-30 flex items-center justify-center backdrop-blur-md rounded-3xl">
                    <div className="glass-card px-6 py-4 rounded-2xl shadow-xl">
                      <p className="text-sm font-bold">Soltar para criar pasta</p>
                    </div>
                  </div>
                )}
                
                {/* Selection Checkbox */}
                {selectionMode && (
                  <div className="absolute top-4 left-4 z-20">
                    <Checkbox
                      checked={selectedCreativeIds.has(creative.id)}
                      onCheckedChange={() => toggleCreativeSelection(creative.id)}
                      className="w-6 h-6 rounded-lg glass-card border-2 border-white/30 shadow-lg"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                )}

                {/* Target Match Badge */}
                {selectedTargetIds.size > 0 && targetMatches.has(creative.id) && (
                  <div className="absolute top-4 right-4 z-10">
                    <Badge className="glass-card backdrop-blur-xl shadow-xl rounded-xl px-3 py-1.5 text-xs font-bold border border-primary/30">
                      <Target className="h-3 w-3 mr-1.5" />
                      {targetMatches.get(creative.id)}% match
                    </Badge>
                  </div>
                )}

                {/* Eye Tracking Badge */}
                {(() => {
                  const hasET = !!getAnalysis(creative.file_url);
                  return hasET && creative.analyzing_status === 'analyzing' && (
                    <div className="absolute top-14 right-4 z-10">
                      <Badge variant="secondary" className="glass-card backdrop-blur-xl shadow-lg flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold">
                        <Eye className="h-3 w-3" />
                        Eye Tracking ✓
                      </Badge>
                    </div>
                  );
                })()}

                {/* Thumbnail - Enhanced */}
                <CardHeader 
                  className="p-0 relative cursor-pointer overflow-hidden" 
                  onClick={() => {
                    setSelectedCreativeForEyeTracking(creative);
                    setEyeTrackingOpen(true);
                  }}
                >
                  <div className="relative w-full h-64 bg-gradient-to-br from-muted to-muted/50 group-hover:scale-105 transition-transform duration-500">
                    {creative.file_type.startsWith('image') ? (
                      <img
                        src={creative.file_url}
                        alt={creative.title}
                        className="w-full h-full object-cover transition-all duration-500 group-hover:brightness-110"
                      />
                    ) : creative.file_type.startsWith('video') ? (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-[1] pointer-events-none" />
                        <div className="absolute bottom-4 left-4 z-[2] pointer-events-none">
                          <Badge className="bg-black/80 backdrop-blur-sm text-white border-white/20 rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-xl">
                            <Play className="h-3 w-3" />
                            Vídeo
                          </Badge>
                        </div>
                        {creative.file_url.includes('youtube.com') || creative.file_url.includes('youtu.be') ? (
                          <iframe
                            src={`https://www.youtube.com/embed/${creative.file_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/)?.[1] || ''}`}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <video
                            src={creative.file_url}
                            className="w-full h-full object-cover"
                            controls
                            onClick={(e) => e.stopPropagation()}
                          />
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 via-primary/10 to-background flex items-center justify-center">
                        <FileImage className="h-20 w-20 text-primary opacity-40" />
                      </div>
                    )}
                    {(creative as any).campaign_objective && (
                      <div className="absolute bottom-4 left-4 z-[3] pointer-events-none">
                        <Badge
                          className={`rounded-full px-3 py-1.5 font-medium text-xs border backdrop-blur-sm shadow-xl ${
                            (creative as any).campaign_objective === 'awareness'
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : (creative as any).campaign_objective === 'action'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                          }`}
                        >
                          {(creative as any).campaign_objective === 'awareness'
                            ? 'Awareness'
                            : (creative as any).campaign_objective === 'action'
                            ? 'Action'
                            : 'Brandformance'}
                        </Badge>
                      </div>
                    )}
                    {creative.analyzing_status === 'analyzing' && (
                      <div className="absolute inset-0 bg-black/90 backdrop-blur-lg flex items-center justify-center z-20">
                        <AnimatedLogoLoader />
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-6 flex-1 flex flex-col">
                  {/* Title + Edit Button */}
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <h3 className="text-lg font-medium tracking-tight line-clamp-2 flex-1 leading-snug text-white">
                      {creative.title}
                    </h3>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setCreativeToEdit({ id: creative.id, title: creative.title });
                        setEditNameDialogOpen(true);
                      }}
                      className="h-8 w-8 rounded-xl hover:bg-white/5 hover:text-primary transition-colors flex-shrink-0"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  
                  <div className="flex-1 space-y-5">
                  {/* Dual Score Display - Eye Tracking (A-F) + Resonance (moyenne) */}
                  {(creative.ai_analysis?.eye_tracking || creative.ai_analysis?.resonance) && (
                    <div className="space-y-5 border-t border-white/5 pt-5">
                      <div className="grid grid-cols-2 gap-3">
                        {/* Eye Tracking Score (A-F) */}
                        {(() => {
                          const eyeScore = creative.ai_analysis?.eye_tracking?.global_score;
                          const getLetterGrade = (score: number | undefined) => {
                            if (!score && score !== 0) return '-';
                            if (score >= 90) return 'A';
                            if (score >= 80) return 'B';
                            if (score >= 70) return 'C';
                            if (score >= 60) return 'D';
                            if (score >= 50) return 'E';
                            return 'F';
                          };
                          const getGradeColor = (grade: string) => {
                            if (grade === 'A') return 'text-emerald-400';
                            if (grade === 'B') return 'text-green-400';
                            if (grade === 'C') return 'text-yellow-400';
                            if (grade === 'D') return 'text-orange-400';
                            if (grade === 'E') return 'text-red-400';
                            return 'text-red-500';
                          };
                          const grade = getLetterGrade(eyeScore);
                          return (
                            <div 
                              className="score-card flex flex-col items-center p-4 rounded-xl cursor-pointer hover:bg-white/10 transition-all"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCreativeForEyeTracking(creative);
                                setEyeTrackingOpen(true);
                              }}
                            >
                              <div className={`text-4xl font-bold ${grade !== '-' ? getGradeColor(grade) : 'text-zinc-600'} ${grade !== '-' ? 'score-glow' : ''}`}>
                                {grade}
                              </div>
                              <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-semibold mt-2 text-center">
                                Attention
                              </div>
                            </div>
                          );
                        })()}
                        
                        {/* Resonance Score (moyenne) */}
                        {(() => {
                          const resonanceData = creative.ai_analysis?.resonance;
                          const resonanceResults = creative.ai_analysis?.resonance_results;
                          let avgScore = 0;
                          let targetCount = 0;
                          
                          // Helper: normalize decimal scores (0-1 → 0-100)
                          const normalizeScore = (s: number) => s < 2 ? s * 100 : s;
                          
                          // Try multiple data structures
                          if (resonanceData?.analise_comparativa && Array.isArray(resonanceData.analise_comparativa)) {
                            const scores = resonanceData.analise_comparativa
                              .map((t: any) => normalizeScore(t.match_score))
                              .filter((s: any) => typeof s === 'number' && s > 0);
                            if (scores.length > 0) {
                              avgScore = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length);
                              targetCount = scores.length;
                            }
                          } else if (resonanceData?.target_results && Array.isArray(resonanceData.target_results)) {
                            const scores = resonanceData.target_results
                              .map((t: any) => normalizeScore(t.match_score))
                              .filter((s: any) => typeof s === 'number' && s > 0);
                            if (scores.length > 0) {
                              avgScore = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length);
                              targetCount = scores.length;
                            }
                          } else if (resonanceResults?.target_results && Array.isArray(resonanceResults.target_results)) {
                            const scores = resonanceResults.target_results
                              .map((t: any) => normalizeScore(t.match_score))
                              .filter((s: any) => typeof s === 'number' && s > 0);
                            if (scores.length > 0) {
                              avgScore = Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length);
                              targetCount = scores.length;
                            }
                          } else if (resonanceData?.global_insights?.resonance_moyenne) {
                            avgScore = Math.round(resonanceData.global_insights.resonance_moyenne);
                            targetCount = resonanceData.global_insights.targets_analyzed || 0;
                          } else if (typeof creative.ai_analysis?.resonance_average_score === 'number') {
                            avgScore = Math.round(creative.ai_analysis.resonance_average_score);
                          }
                          
                          return (
                            <div 
                              className="score-card flex flex-col items-center p-4 rounded-xl cursor-pointer hover:bg-white/10 transition-all"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCreativeForResonance(creative);
                                setResonanceModalOpen(true);
                              }}
                            >
                              <div className={`text-4xl font-bold ${avgScore > 0 ? 'text-primary score-glow-primary' : 'text-zinc-600'}`}>
                                {avgScore > 0 ? avgScore : '-'}
                              </div>
                              <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-semibold mt-2 text-center">
                                Resonance
                              </div>
                              {targetCount > 0 && (
                                <div className="text-[10px] text-zinc-600 mt-1">
                                  {targetCount} target{targetCount > 1 ? 's' : ''}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Suggested Platforms - Soft Badge Style */}
                  {creative.suggested_platforms && creative.suggested_platforms.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {creative.suggested_platforms.slice(0, 3).map((platform, idx) => (
                        <Badge
                          key={idx}
                          className="bg-primary/10 text-primary/90 border border-primary/20 rounded-full px-3 py-1 font-medium text-xs hover:bg-primary/15 transition-colors"
                        >
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Suggested Targets - Soft Outline */}
                  {creative.suggested_targets && creative.suggested_targets.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {creative.suggested_targets.slice(0, 2).map((target, idx) => (
                        <Badge 
                          key={idx}
                          variant="outline" 
                          className="rounded-full px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 border-zinc-700 text-zinc-400 bg-zinc-800/50"
                        >
                          <Target className="h-3 w-3" />
                          {target.target_name}
                        </Badge>
                      ))}
                    </div>
                  )}

                  </div>
                  {/* Action Buttons - Gradient & Glow */}
                  <div className="space-y-3 border-t border-white/5 pt-5 mt-auto">
                    {hasAnalysis(creative) ? (
                      <Button
                        onClick={() => {
                          setSelectedCreativeForInsights(creative);
                          setInsightsModalOpen(true);
                        }}
                        disabled={creative.analyzing_status === 'analyzing'}
                        className="w-full rounded-xl py-5 text-sm font-semibold btn-gradient hover:scale-[1.02] transition-all"
                      >
                        <Zap className="h-4 w-4 mr-2" />
                         {t('library.viewInsights')}
                      </Button>
                    ) : hasPartialAnalysis(creative) ? (
                      <div className="space-y-2">
                        <Button
                          onClick={() => handleCompleteResonanceOnly(creative)}
                          disabled={creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id}
                          className="w-full rounded-xl py-5 text-sm font-semibold bg-amber-600 hover:bg-amber-700 text-white hover:scale-[1.02] transition-all"
                        >
                          {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) ? (
                            <div className="flex items-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>
                                {analysisSteps.get(creative.id)?.step || 'Résonance'}
                              </span>
                            </div>
                          ) : (
                            <>
                              <AlertTriangle className="h-4 w-4 mr-2" />
                              {t('library.completeAnalysis')}
                            </>
                          )}
                        </Button>
                        <p className="text-xs text-amber-400/80 text-center">{t('library.eyeTrackingOk')}</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <Button
                          onClick={() => handleStartFullAnalysis(creative)}
                          disabled={creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id}
                          className="w-full rounded-xl py-5 text-sm font-semibold btn-gradient hover:scale-[1.02] transition-all"
                        >
                          {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) ? (
                            <div className="flex items-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>
                                {analysisSteps.get(creative.id)?.step || 'Eye Tracking'}
                              </span>
                            </div>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4 mr-2" />
                               {t('library.startAnalysis')}
                            </>
                          )}
                        </Button>
                        {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) && (
                          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-primary/80 to-primary rounded-full transition-all duration-500 ease-out animate-pulse"
                              style={{ width: `${analysisSteps.get(creative.id)?.progress || 10}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 items-stretch">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setSelectedCreativeForEyeTracking(creative);
                          setEyeTrackingOpen(true);
                        }}
                        disabled={creative.analyzing_status === 'analyzing'}
                        className="rounded-xl h-11 border-zinc-800 bg-zinc-900/50 hover:bg-white/5 hover:text-primary hover:border-primary/30 transition-all flex items-center justify-center"
                        title="Eye Tracking"
                      >
                        <Glasses className="h-4 w-4" />
                      </Button>

                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleUnifiedAnalyze(creative)}
                        disabled={creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id}
                        className="rounded-xl h-11 border-zinc-800 bg-zinc-900/50 hover:bg-white/5 hover:text-primary hover:border-primary/30 transition-all flex items-center justify-center"
                        title="Reanalisar"
                      >
                        {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Zap className="h-4 w-4" />
                        )}
                      </Button>

                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleDeleteCreative(creative.id, creative.file_url)}
                        className="rounded-xl h-11 hover:bg-red-500/10 hover:text-red-400 transition-all flex items-center justify-center"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          /* List View */
          <div className="space-y-4 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            {getCurrentFolderCreatives().map((creative, index) => (
              <Card
                key={creative.id}
                className={`glass-card glass-card-hover overflow-hidden transition-all duration-300 relative animate-scale-in ${
                  selectedCreativeIds.has(creative.id) ? 'ring-2 ring-primary shadow-glow' : ''
                } ${draggedCreative === creative.id ? 'opacity-30' : ''}`}
                style={{ animationDelay: `${index * 0.03}s` }}
                draggable
                onDragStart={() => handleDragStart(creative.id)}
                onDragOver={handleDragOver}
                onDrop={() => handleDropOnCreative(creative.id)}
              >
                <div className="flex flex-col md:flex-row gap-4 p-4">
                  {/* Thumbnail */}
                  <div 
                    className="relative w-full md:w-48 h-32 flex-shrink-0 rounded-lg overflow-hidden cursor-pointer group"
                    onClick={() => {
                      setSelectedCreativeForEyeTracking(creative);
                      setEyeTrackingOpen(true);
                    }}
                  >
                    {creative.file_type.startsWith('image') ? (
                      <img
                        src={creative.file_url}
                        alt={creative.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                    ) : creative.file_type.startsWith('video') ? (
                      creative.file_url.includes('youtube.com') || creative.file_url.includes('youtu.be') ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${creative.file_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/)?.[1] || ''}`}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <video
                          src={creative.file_url}
                          className="w-full h-full object-cover"
                          onClick={(e) => e.stopPropagation()}
                        />
                      )
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                        <FileImage className="h-12 w-12 text-primary" />
                      </div>
                    )}
                    {creative.analyzing_status === 'analyzing' && (
                      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center">
                        <AnimatedLogoLoader />
                      </div>
                    )}
                    {selectionMode && (
                      <div className="absolute top-2 left-2">
                        <Checkbox
                          checked={selectedCreativeIds.has(creative.id)}
                          onCheckedChange={() => toggleCreativeSelection(creative.id)}
                          className="glass-card border-2"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-xl font-bold truncate">{creative.title}</h3>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setCreativeToEdit({ id: creative.id, title: creative.title });
                              setEditNameDialogOpen(true);
                            }}
                            className="h-7 w-7 p-0"
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                        </div>
                        
                        {(() => {
                          const displayScore =
                            creative.overall_score ??
                            (creative.score_breakdown as any)?.total ??
                            (creative.ai_analysis as any)?.crs_plus?.crs_plus_score ??
                            null;

                          return displayScore !== null ? (
                            <div className="flex items-center gap-4 flex-wrap">
                              <div className={`text-3xl font-bold ${
                                displayScore >= 80 ? 'text-green-500' :
                                displayScore >= 60 ? 'text-yellow-500' :
                                'text-red-500'
                              }`}>
                                {Math.round(displayScore)}/100
                              </div>
                              {selectedTargetIds.size > 0 && targetMatches.has(creative.id) && (
                                <Badge variant="secondary" className="glass-card backdrop-blur-md">
                                  {targetMatches.get(creative.id)}% match
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <Badge variant="outline" className="backdrop-blur-sm">Não analisado</Badge>
                          );
                        })()}
                      </div>
                    </div>

                    {creative.verdict && (
                      <p className="text-sm text-muted-foreground italic line-clamp-2">
                        "{creative.verdict}"
                      </p>
                    )}

                    {/* Tags and Platforms */}
                    <div className="flex flex-wrap gap-2">
                      {creative.suggested_platforms?.slice(0, 3).map((platform, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 glass-card rounded-md font-medium text-primary">
                          {platform}
                        </span>
                      ))}
                      {creative.tags?.slice(0, 3).map((tag, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 bg-secondary/50 rounded-md backdrop-blur-sm">
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 flex-wrap pt-2">
                      {hasAnalysis(creative) ? (
                        <>
                          <ViewAnalysisButton
                            onClick={() => handleViewAnalysis(creative)}
                            disabled={creative.analyzing_status === 'analyzing'}
                            isAnalyzing={creative.analyzing_status === 'analyzing'}
                            hasEyeTracking={
                              !!creative.ai_analysis?.eye_tracking ||
                              !!getAnalysis(creative.id) ||
                              !!getAnalysis(creative.file_url)
                            }
                            hasCRSPlus={!!creative.ai_analysis?.crs_plus}
                          />
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              setSelectedCreativeForEyeTracking(creative);
                              setEyeTrackingOpen(true);
                            }}
                            disabled={creative.analyzing_status === 'analyzing'}
                            title={creative.analyzing_status === 'analyzing' ? 'Analyse en cours...' : 'Eye Tracking'}
                            className="hover:scale-105 transition-transform"
                          >
                            {creative.analyzing_status === 'analyzing' ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Glasses className="h-4 w-4" />
                            )}
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => handleUnifiedAnalyze(creative)}
                            disabled={creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id}
                            title="Reanalisar"
                            className="hover:scale-105 transition-transform"
                          >
                            {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleDeleteCreative(creative.id, creative.file_url)}
                            className="hover:scale-105 transition-transform"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => {
                              setSelectedCreativeForEyeTracking(creative);
                              setEyeTrackingOpen(true);
                            }}
                            disabled={creative.analyzing_status === 'analyzing' && !getAnalysis(creative.file_url)}
                            title={
                              creative.analyzing_status === 'analyzing' && !getAnalysis(creative.file_url)
                                ? 'Analyse en cours...'
                                : getAnalysis(creative.file_url)
                                ? 'Eye Tracking disponível'
                                : 'Eye Tracking'
                            }
                            className="hover:scale-105 transition-transform"
                          >
                            {creative.analyzing_status === 'analyzing' && !getAnalysis(creative.file_url) ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                          <div className="flex flex-col gap-1">
                            <Button 
                              variant="default" 
                              size="sm" 
                              onClick={() => handleStartFullAnalysis(creative)}
                              disabled={creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id}
                              title="Iniciar Análise"
                              className="hover:scale-105 transition-transform"
                            >
                              {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  {analysisSteps.get(creative.id)?.step || 'Processando...'}
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-4 w-4 mr-2" />
                                  Iniciar Análise
                                </>
                              )}
                            </Button>
                            {(creative.analyzing_status === 'analyzing' || analyzingVideo === creative.id) && (
                              <div className="w-full h-1 bg-muted/30 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-primary/60 to-primary rounded-full transition-all duration-500 ease-out"
                                  style={{ width: `${analysisSteps.get(creative.id)?.progress || 10}%` }}
                                />
                              </div>
                            )}
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleDeleteCreative(creative.id, creative.file_url)}
                            className="hover:scale-105 transition-transform"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {!loading && sortedCreatives.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Nenhum criativo. Faça upload do seu primeiro criativo!</p>
          </div>
        )}
      </div>

      <AnalysisDetailModal
        creative={selectedCreative}
        open={scoreModalOpen}
        onOpenChange={setScoreModalOpen}
      />

      {creativeToAnalyze && (
        <AnalyzeCreativeDialog
          open={analyzeDialogOpen}
          onOpenChange={setAnalyzeDialogOpen}
          creativeId={creativeToAnalyze.id}
          fileUrl={creativeToAnalyze.url}
          fileType={creativeToAnalyze.fileType}
          onAnalysisComplete={handleAnalysisComplete}
          defaultPresetId={selectedPresetId || undefined}
        />
      )}

      <UnifiedUploadDialog
        open={unifiedUploadDialogOpen}
        onOpenChange={setUnifiedUploadDialogOpen}
        onUploadComplete={handleAnalysisComplete}
      />

      <AtomsMappingModal
        creative={selectedCreativeForAtoms}
        open={atomsMappingOpen}
        onOpenChange={setAtomsMappingOpen}
      />

      <EditCreativeNameDialog
        creative={creativeToEdit}
        open={editNameDialogOpen}
        onOpenChange={setEditNameDialogOpen}
        onSuccess={fetchCreatives}
      />

      <NamingConventionDialog
        creatives={selectedCreativesForNaming}
        open={namingConventionOpen}
        onOpenChange={setNamingConventionOpen}
        onSuccess={fetchCreatives}
      />

      <EyeTrackingModal
        creative={selectedCreativeForEyeTracking}
        open={eyeTrackingOpen}
        onOpenChange={setEyeTrackingOpen}
      />

      <ResonanceModal
        creative={selectedCreativeForResonance}
        open={resonanceModalOpen}
        onOpenChange={setResonanceModalOpen}
        onAnalysisComplete={fetchCreatives}
      />

      <InsightsModal
        creative={selectedCreativeForInsights}
        open={insightsModalOpen}
        onOpenChange={setInsightsModalOpen}
        onInsightsGenerated={fetchCreatives}
      />

      <VideoAnalysisModal
        open={videoAnalysisOpen}
        onOpenChange={setVideoAnalysisOpen}
        analysis={videoAnalysisData}
        creative={selectedCreativeForVideo}
      />

      {folderToEdit && (
        <EditFolderDialog
          open={editFolderOpen}
          onOpenChange={setEditFolderOpen}
          folderId={folderToEdit.id}
          folderName={folderToEdit.name}
          folderColor={folderToEdit.color}
          folderClient={folderToEdit.client}
          folderCampaign={folderToEdit.campaign}
          folderPlatforms={folderToEdit.platforms}
          onFolderUpdated={() => {
            loadFolders();
            fetchCreatives();
          }}
        />
      )}
    </Layout>
  );
}