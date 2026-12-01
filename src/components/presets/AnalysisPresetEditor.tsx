import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, X, Copy, Trash2, FlaskConical } from "lucide-react";
import { PresetTestDialog } from "./PresetTestDialog";

interface AnalysisPreset {
  id: string;
  name: string;
  description: string | null;
  type: 'eye_tracking' | 'resonance';
  system_prompt: string;
  gemini_model: string;
  is_default: boolean;
  is_active: boolean;
}

interface AnalysisPresetEditorProps {
  preset: AnalysisPreset | null;
  type: 'eye_tracking' | 'resonance';
  onSave: (preset: Partial<AnalysisPreset>) => Promise<void>;
  onDuplicate?: (preset: AnalysisPreset) => void;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
  isNew?: boolean;
}

// Google AI Studio models only
const GEMINI_MODELS = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Rapide)' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite (Ultra-rapide)' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Précision)' },
  { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview (Vision avancée)' },
];

export function AnalysisPresetEditor({
  preset,
  type,
  onSave,
  onDuplicate,
  onDelete,
  onClose,
  isNew = false,
}: AnalysisPresetEditorProps) {
  const [name, setName] = useState(preset?.name || '');
  const [description, setDescription] = useState(preset?.description || '');
  const [systemPrompt, setSystemPrompt] = useState(preset?.system_prompt || '');
  const [geminiModel, setGeminiModel] = useState(preset?.gemini_model || 'gemini-2.5-flash');
  const [isDefault, setIsDefault] = useState(preset?.is_default || false);
  const [isActive, setIsActive] = useState(preset?.is_active ?? true);
  const [isSaving, setIsSaving] = useState(false);
  const [showTestDialog, setShowTestDialog] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !systemPrompt.trim()) return;

    setIsSaving(true);
    try {
      await onSave({
        id: preset?.id,
        name: name.trim(),
        description: description.trim() || null,
        type,
        system_prompt: systemPrompt,
        gemini_model: geminiModel,
        is_default: isDefault,
        is_active: isActive,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const promptLength = systemPrompt.length;
  const estimatedTokens = Math.ceil(promptLength / 4);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-hidden bg-zinc-900 border-zinc-800">
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <h2 className="text-xl font-semibold text-white">
            {isNew ? 'Novo Preset' : 'Editar Preset'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Name & Description */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome do Preset *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Eye Tracking Avançado v2"
                className="bg-zinc-800 border-zinc-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Modelo Gemini</Label>
              <Select value={geminiModel} onValueChange={setGeminiModel}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GEMINI_MODELS.map((model) => (
                    <SelectItem key={model.value} value={model.value}>
                      {model.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brève description du preset..."
              className="bg-zinc-800 border-zinc-700"
            />
          </div>

          {/* System Prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="prompt">Prompt Système *</Label>
              <span className="text-xs text-zinc-500">
                {promptLength.toLocaleString()} caractères · ~{estimatedTokens.toLocaleString()} tokens
              </span>
            </div>
            <Textarea
              id="prompt"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="# TITRE DU MOTEUR..."
              className="bg-zinc-800 border-zinc-700 min-h-[400px] font-mono text-sm"
            />
          </div>

          {/* Toggles */}
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-3">
              <Switch
                id="is_active"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
              <Label htmlFor="is_active" className="text-sm">
                Preset Actif
              </Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="is_default"
                checked={isDefault}
                onCheckedChange={setIsDefault}
              />
              <Label htmlFor="is_default" className="text-sm">
                Preset par Défaut
              </Label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-zinc-800 bg-zinc-900/50">
          <div className="flex items-center gap-2">
            {preset && !isNew && onDuplicate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDuplicate(preset)}
                className="gap-2"
              >
                <Copy className="h-4 w-4" />
                Dupliquer
              </Button>
            )}
            {preset && !isNew && !preset.is_default && onDelete && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onDelete(preset.id)}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Supprimer
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowTestDialog(true)}
              disabled={!systemPrompt.trim()}
              className="gap-2"
            >
              <FlaskConical className="h-4 w-4" />
              Testar
            </Button>
            <Button variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button
              onClick={handleSave}
              disabled={!name.trim() || !systemPrompt.trim() || isSaving}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </div>

        <PresetTestDialog
          open={showTestDialog}
          onOpenChange={setShowTestDialog}
          presetType={type}
          systemPrompt={systemPrompt}
          geminiModel={geminiModel}
          presetName={name || 'Novo Preset'}
        />
      </Card>
    </div>
  );
}
