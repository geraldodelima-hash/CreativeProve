import { useState, useEffect } from 'react';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Save, X, Sparkles, Loader2 } from 'lucide-react';

interface ChecklistCriterion {
  criterion: string;
  description: string;
  impact: 'Crítico' | 'Alto' | 'Médio' | 'Baixo';
  weight: number;
}

interface ChecklistPreset {
  id: string;
  name: string;
  description: string | null;
  platform: string;
  criteria: ChecklistCriterion[];
  system_prompt: string | null;
  is_default: boolean;
  created_at: string;
}

const PLATFORMS = [
  { value: 'meta-stories', label: 'Meta Stories/Reels' },
  { value: 'meta-feed', label: 'Meta Feed' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube-video', label: 'YouTube Vídeo' },
  { value: 'youtube-shorts', label: 'YouTube Shorts' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'display', label: 'Display Ads' },
  { value: 'pinterest', label: 'Pinterest' },
  { value: 'snapchat', label: 'Snapchat' },
  { value: 'twitter', label: 'Twitter/X' },
  { value: 'dooh', label: 'DOOH' },
];

const IMPACTS = ['Crítico', 'Alto', 'Médio', 'Baixo'] as const;

export default function ChecklistPresetsAdmin() {
  const [presets, setPresets] = useState<ChecklistPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<ChecklistPreset | null>(null);
  
  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [criteria, setCriteria] = useState<ChecklistCriterion[]>([]);
  const [generatingCriteria, setGeneratingCriteria] = useState(false);

  useEffect(() => {
    fetchPresets();
  }, []);

  const fetchPresets = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('platform_checklist_presets')
      .select('*')
      .order('platform')
      .order('is_default', { ascending: false });

    if (error) {
      toast.error('Erro ao carregar presets');
      console.error(error);
    } else {
      setPresets((data || []).map(preset => ({
        ...preset,
        criteria: preset.criteria as unknown as ChecklistCriterion[]
      })));
    }
    setLoading(false);
  };

  const openCreateDialog = () => {
    setEditingPreset(null);
    setName('');
    setDescription('');
    setPlatform('');
    setSystemPrompt('');
    setCriteria([]);
    setDialogOpen(true);
  };

  const openEditDialog = (preset: ChecklistPreset) => {
    setEditingPreset(preset);
    setName(preset.name);
    setDescription(preset.description || '');
    setPlatform(preset.platform);
    setSystemPrompt(preset.system_prompt || '');
    setCriteria(preset.criteria);
    setDialogOpen(true);
  };

  const addCriterion = () => {
    setCriteria([
      ...criteria,
      {
        criterion: '',
        description: '',
        impact: 'Médio',
        weight: 1.0,
      },
    ]);
  };

  const updateCriterion = (index: number, field: keyof ChecklistCriterion, value: any) => {
    const newCriteria = [...criteria];
    newCriteria[index] = { ...newCriteria[index], [field]: value };
    setCriteria(newCriteria);
  };

  const removeCriterion = (index: number) => {
    setCriteria(criteria.filter((_, i) => i !== index));
  };

  const generateCriteriaFromPrompt = async () => {
    if (!systemPrompt.trim()) {
      toast.error('Digite um system prompt primeiro');
      return;
    }

    setGeneratingCriteria(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-checklist-criteria', {
        body: { systemPrompt, platform }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      if (data.criteria && data.criteria.length > 0) {
        setCriteria(data.criteria);
        toast.success(`${data.criteria.length} critérios gerados com sucesso`);
      } else {
        toast.error('Nenhum critério encontrado no prompt');
      }
    } catch (error: any) {
      console.error('Error generating criteria:', error);
      toast.error(error.message || 'Erro ao gerar critérios');
    } finally {
      setGeneratingCriteria(false);
    }
  };

  const savePreset = async () => {
    if (!name || !platform || criteria.length === 0) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }

    const presetData = {
      name,
      description: description || null,
      platform,
      system_prompt: systemPrompt || null,
      criteria: criteria as any,
    };

    try {
      if (editingPreset) {
        const { error } = await supabase
          .from('platform_checklist_presets')
          .update(presetData)
          .eq('id', editingPreset.id);

        if (error) throw error;
        toast.success('Preset atualizado com sucesso');
      } else {
        const { error } = await supabase
          .from('platform_checklist_presets')
          .insert(presetData);

        if (error) throw error;
        toast.success('Preset criado com sucesso');
      }

      setDialogOpen(false);
      fetchPresets();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao salvar preset');
      console.error(error);
    }
  };

  const deletePreset = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este preset?')) return;

    try {
      const { error } = await supabase
        .from('platform_checklist_presets')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Preset excluído com sucesso');
      fetchPresets();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao excluir preset');
      console.error(error);
    }
  };

  const setAsDefault = async (id: string, platform: string) => {
    try {
      // Remove default from all presets of this platform
      await supabase
        .from('platform_checklist_presets')
        .update({ is_default: false })
        .eq('platform', platform);

      // Set this one as default
      const { error } = await supabase
        .from('platform_checklist_presets')
        .update({ is_default: true })
        .eq('id', id);

      if (error) throw error;
      toast.success('Preset definido como padrão');
      fetchPresets();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao definir padrão');
      console.error(error);
    }
  };

  return (
    <Layout>
      <div className="container mx-auto py-8 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Presets de Checklist Plataforma</h1>
            <p className="text-muted-foreground">
              Gerencie os critérios de avaliação para cada plataforma
            </p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Preset
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Carregando presets...</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {presets.map((preset) => (
              <Card key={preset.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CardTitle>{preset.name}</CardTitle>
                        {preset.is_default && (
                          <Badge variant="default">Padrão</Badge>
                        )}
                      </div>
                      {preset.description && (
                        <CardDescription>{preset.description}</CardDescription>
                      )}
                      <div className="flex gap-2 mt-2">
                        <Badge variant="outline">
                          {PLATFORMS.find(p => p.value === preset.platform)?.label || preset.platform}
                        </Badge>
                        <Badge variant="outline">
                          {preset.criteria.length} critérios
                        </Badge>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {!preset.is_default && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAsDefault(preset.id, preset.platform)}
                        >
                          Definir como Padrão
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(preset)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => deletePreset(preset.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {preset.system_prompt && (
                    <div className="mb-4 p-3 bg-zinc-900/50 rounded-lg border border-zinc-800">
                      <p className="text-xs text-muted-foreground mb-1">System Prompt:</p>
                      <p className="text-sm font-mono text-zinc-300 line-clamp-3">
                        {preset.system_prompt}
                      </p>
                    </div>
                  )}
                  <div className="space-y-2">
                    {preset.criteria.map((criterion, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{criterion.criterion}</p>
                          <p className="text-xs text-muted-foreground">{criterion.description}</p>
                        </div>
                        <div className="flex gap-2 items-center">
                          <Badge variant="outline" className="text-xs">
                            {criterion.impact}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            Peso: {criterion.weight}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingPreset ? 'Editar Preset' : 'Novo Preset'}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome do Preset *</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Meta Stories - Padrão"
                />
              </div>

              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrição opcional do preset"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Plataforma *</Label>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a plataforma" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>System Prompt (Regras da plataforma)</Label>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={generateCriteriaFromPrompt}
                    disabled={generatingCriteria || !systemPrompt.trim()}
                  >
                    {generatingCriteria ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4 mr-2" />
                    )}
                    Gerar Critérios
                  </Button>
                </div>
                <Textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="Defina as regras específicas desta plataforma. Ex: 'Para Meta Stories, o logo deve aparecer nos primeiros 2 segundos, textos devem ter no máximo 20% da área, CTA deve estar centralizado...'"
                  rows={6}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Escreva as regras e clique em "Gerar Critérios" para criar automaticamente os critérios de avaliação
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Critérios *</Label>
                  <Button size="sm" onClick={addCriterion}>
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar Critério
                  </Button>
                </div>

                <div className="space-y-3">
                  {criteria.map((criterion, idx) => (
                    <Card key={idx}>
                      <CardContent className="pt-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 space-y-3">
                            <div>
                              <Label className="text-xs">Critério</Label>
                              <Input
                                value={criterion.criterion}
                                onChange={(e) =>
                                  updateCriterion(idx, 'criterion', e.target.value)
                                }
                                placeholder="Nome do critério"
                              />
                            </div>

                            <div>
                              <Label className="text-xs">Descrição</Label>
                              <Input
                                value={criterion.description}
                                onChange={(e) =>
                                  updateCriterion(idx, 'description', e.target.value)
                                }
                                placeholder="Descrição do critério"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <Label className="text-xs">Impacto</Label>
                                <Select
                                  value={criterion.impact}
                                  onValueChange={(value) =>
                                    updateCriterion(idx, 'impact', value)
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {IMPACTS.map((impact) => (
                                      <SelectItem key={impact} value={impact}>
                                        {impact}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div>
                                <Label className="text-xs">Peso</Label>
                                <Input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="2"
                                  value={criterion.weight}
                                  onChange={(e) =>
                                    updateCriterion(
                                      idx,
                                      'weight',
                                      parseFloat(e.target.value)
                                    )
                                  }
                                />
                              </div>
                            </div>
                          </div>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => removeCriterion(idx)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={savePreset}>
                  <Save className="h-4 w-4 mr-2" />
                  Salvar Preset
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
