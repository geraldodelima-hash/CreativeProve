import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Eye, Radio, Plus, Settings, Sparkles, RefreshCw } from "lucide-react";
import { AnalysisPresetCard } from "@/components/presets/AnalysisPresetCard";
import { AnalysisPresetEditor } from "@/components/presets/AnalysisPresetEditor";

interface AnalysisPreset {
  id: string;
  name: string;
  description: string | null;
  type: 'eye_tracking' | 'resonance';
  system_prompt: string;
  gemini_model: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export default function ScoringControlPanel() {
  const [eyeTrackingPresets, setEyeTrackingPresets] = useState<AnalysisPreset[]>([]);
  const [resonancePresets, setResonancePresets] = useState<AnalysisPreset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingPreset, setEditingPreset] = useState<AnalysisPreset | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newPresetType, setNewPresetType] = useState<'eye_tracking' | 'resonance'>('eye_tracking');
  const { toast } = useToast();

  const fetchPresets = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('analysis_presets')
        .select('*')
        .order('is_active', { ascending: false })
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const presets = (data || []) as AnalysisPreset[];
      setEyeTrackingPresets(presets.filter(p => p.type === 'eye_tracking'));
      setResonancePresets(presets.filter(p => p.type === 'resonance'));
    } catch (error) {
      console.error('Error fetching presets:', error);
      toast({
        title: "Erro ao carregar presets",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPresets();
  }, []);

  const handleSavePreset = async (presetData: Partial<AnalysisPreset>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // If setting as active, deactivate others of same type
      if (presetData.is_active) {
        await supabase
          .from('analysis_presets')
          .update({ is_active: false })
          .eq('type', presetData.type)
          .neq('id', presetData.id || '');
      }

      if (presetData.id) {
        // Update existing
        const { error } = await supabase
          .from('analysis_presets')
          .update({
            name: presetData.name,
            description: presetData.description,
            system_prompt: presetData.system_prompt,
            gemini_model: presetData.gemini_model,
            is_default: presetData.is_default,
            is_active: presetData.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq('id', presetData.id);

        if (error) throw error;

        toast({
          title: "Preset atualizado",
          description: `${presetData.name} foi salvo com sucesso.`,
        });
      } else {
        // Create new
        const { error } = await supabase
          .from('analysis_presets')
          .insert({
            name: presetData.name,
            description: presetData.description,
            type: presetData.type,
            system_prompt: presetData.system_prompt,
            gemini_model: presetData.gemini_model,
            is_default: presetData.is_default,
            is_active: presetData.is_active,
            created_by: user?.id,
          });

        if (error) throw error;

        toast({
          title: "Preset criado",
          description: `${presetData.name} foi criado com sucesso.`,
        });
      }

      fetchPresets();
    } catch (error) {
      console.error('Error saving preset:', error);
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar o preset.",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleActivatePreset = async (preset: AnalysisPreset) => {
    try {
      // Deactivate all others of same type
      await supabase
        .from('analysis_presets')
        .update({ is_active: false })
        .eq('type', preset.type);

      // Activate this one
      const { error } = await supabase
        .from('analysis_presets')
        .update({ is_active: true })
        .eq('id', preset.id);

      if (error) throw error;

      toast({
        title: "Preset ativado",
        description: `${preset.name} agora é o preset ativo para ${preset.type === 'eye_tracking' ? 'Eye Tracking' : 'Resonance'}.`,
      });

      fetchPresets();
    } catch (error) {
      console.error('Error activating preset:', error);
      toast({
        title: "Erro ao ativar",
        variant: "destructive",
      });
    }
  };

  const handleDuplicatePreset = (preset: AnalysisPreset) => {
    setEditingPreset({
      ...preset,
      id: '', // Clear ID to create new
      name: `${preset.name} (Cópia)`,
      is_default: false,
      is_active: false,
    });
    setIsCreatingNew(true);
  };

  const handleDeletePreset = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este preset?')) return;

    try {
      const { error } = await supabase
        .from('analysis_presets')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Preset excluído",
      });

      fetchPresets();
    } catch (error) {
      console.error('Error deleting preset:', error);
      toast({
        title: "Erro ao excluir",
        variant: "destructive",
      });
    }
  };

  const handleCreateNew = (type: 'eye_tracking' | 'resonance') => {
    setNewPresetType(type);
    setEditingPreset(null);
    setIsCreatingNew(true);
  };

  const handleCloseEditor = () => {
    setEditingPreset(null);
    setIsCreatingNew(false);
  };

  const activeEyeTracking = eyeTrackingPresets.find(p => p.is_active);
  const activeResonance = resonancePresets.find(p => p.is_active);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <Settings className="w-10 h-10 text-primary" />
            Analysis Presets Manager
          </h1>
          <p className="text-muted-foreground">
            Gérez les prompts système pour Eye Tracking et Dynamic Resonance
          </p>
        </div>

        {/* Active Presets Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Card className="p-4 bg-zinc-900/80 border-zinc-800">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-purple-500/20">
                <Eye className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <p className="text-xs text-zinc-500 uppercase tracking-wide">Eye Tracking Actif</p>
                <p className="text-lg font-semibold text-white">
                  {activeEyeTracking?.name || 'Aucun'}
                </p>
              </div>
            </div>
            {activeEyeTracking && (
              <p className="text-xs text-zinc-500 mt-2">
                Modèle: {activeEyeTracking.gemini_model}
              </p>
            )}
          </Card>

          <Card className="p-4 bg-zinc-900/80 border-zinc-800">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-blue-500/20">
                <Radio className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <p className="text-xs text-zinc-500 uppercase tracking-wide">Resonance Actif</p>
                <p className="text-lg font-semibold text-white">
                  {activeResonance?.name || 'Aucun'}
                </p>
              </div>
            </div>
            {activeResonance && (
              <p className="text-xs text-zinc-500 mt-2">
                Modèle: {activeResonance.gemini_model}
              </p>
            )}
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="eye_tracking" className="space-y-6">
          <div className="flex items-center justify-between">
            <TabsList className="bg-zinc-900 border border-zinc-800">
              <TabsTrigger value="eye_tracking" className="gap-2">
                <Eye className="h-4 w-4" />
                Eye Tracking ({eyeTrackingPresets.length})
              </TabsTrigger>
              <TabsTrigger value="resonance" className="gap-2">
                <Radio className="h-4 w-4" />
                Resonance ({resonancePresets.length})
              </TabsTrigger>
            </TabsList>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchPresets}
              disabled={isLoading}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
          </div>

          <TabsContent value="eye_tracking" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-400" />
                Presets Eye Tracking
              </h2>
              <Button onClick={() => handleCreateNew('eye_tracking')} className="gap-2">
                <Plus className="h-4 w-4" />
                Novo Preset
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="h-8 w-8 animate-spin text-zinc-500" />
              </div>
            ) : eyeTrackingPresets.length === 0 ? (
              <Card className="p-8 bg-zinc-900/50 border-zinc-800 text-center">
                <p className="text-zinc-500">Nenhum preset de Eye Tracking encontrado.</p>
              </Card>
            ) : (
              <div className="space-y-4">
                {eyeTrackingPresets.map((preset) => (
                  <AnalysisPresetCard
                    key={preset.id}
                    preset={preset}
                    onEdit={setEditingPreset}
                    onActivate={handleActivatePreset}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="resonance" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-blue-400" />
                Presets Resonance
              </h2>
              <Button onClick={() => handleCreateNew('resonance')} className="gap-2">
                <Plus className="h-4 w-4" />
                Novo Preset
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="h-8 w-8 animate-spin text-zinc-500" />
              </div>
            ) : resonancePresets.length === 0 ? (
              <Card className="p-8 bg-zinc-900/50 border-zinc-800 text-center">
                <p className="text-zinc-500">Nenhum preset de Resonance encontrado.</p>
              </Card>
            ) : (
              <div className="space-y-4">
                {resonancePresets.map((preset) => (
                  <AnalysisPresetCard
                    key={preset.id}
                    preset={preset}
                    onEdit={setEditingPreset}
                    onActivate={handleActivatePreset}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Editor Modal */}
      {(editingPreset || isCreatingNew) && (
        <AnalysisPresetEditor
          preset={editingPreset}
          type={editingPreset?.type || newPresetType}
          onSave={handleSavePreset}
          onDuplicate={handleDuplicatePreset}
          onDelete={handleDeletePreset}
          onClose={handleCloseEditor}
          isNew={isCreatingNew && !editingPreset?.id}
        />
      )}
    </div>
  );
}
