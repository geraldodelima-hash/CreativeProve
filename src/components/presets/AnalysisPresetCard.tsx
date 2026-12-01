import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Eye, Zap, Check } from "lucide-react";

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

interface AnalysisPresetCardProps {
  preset: AnalysisPreset;
  onEdit: (preset: AnalysisPreset) => void;
  onActivate: (preset: AnalysisPreset) => void;
}

export function AnalysisPresetCard({ preset, onEdit, onActivate }: AnalysisPresetCardProps) {
  const promptPreview = preset.system_prompt.substring(0, 200) + '...';
  const estimatedTokens = Math.ceil(preset.system_prompt.length / 4);

  return (
    <Card className={`p-4 bg-zinc-900/80 border transition-all ${
      preset.is_active 
        ? 'border-primary/50 shadow-[0_0_20px_rgba(220,38,38,0.15)]' 
        : 'border-zinc-800 hover:border-zinc-700'
    }`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-semibold text-white truncate">{preset.name}</h3>
            {preset.is_active && (
              <Badge className="bg-primary/20 text-primary border-primary/30 gap-1">
                <Check className="h-3 w-3" />
                Actif
              </Badge>
            )}
            {preset.is_default && (
              <Badge variant="secondary" className="bg-zinc-800 text-zinc-400">
                Default
              </Badge>
            )}
          </div>
          
          {preset.description && (
            <p className="text-sm text-zinc-400 mb-3">{preset.description}</p>
          )}

          <div className="flex items-center gap-3 text-xs text-zinc-500 mb-3">
            <span className="flex items-center gap-1">
              <Zap className="h-3 w-3" />
              {preset.gemini_model}
            </span>
            <span>·</span>
            <span>~{estimatedTokens.toLocaleString()} tokens</span>
          </div>

          <div className="bg-zinc-800/50 rounded p-3 border border-zinc-700/50">
            <p className="text-xs text-zinc-500 font-mono line-clamp-3">{promptPreview}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(preset)}
            className="gap-2"
          >
            <Edit className="h-4 w-4" />
            Editar
          </Button>
          {!preset.is_active && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onActivate(preset)}
              className="gap-2"
            >
              <Eye className="h-4 w-4" />
              Ativar
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
