import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Info, Sparkles } from 'lucide-react';

interface Target {
  id: string;
  name: string;
}

interface NamingConventionDialogProps {
  creatives: Array<{ 
    id: string; 
    title: string;
    suggested_platforms?: string[];
    suggested_targets?: Array<{
      target_id: string;
      target_name: string;
      affinity_score: number;
      reason: string;
    }>;
  }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function NamingConventionDialog({ creatives, open, onOpenChange, onSuccess }: NamingConventionDialogProps) {
  const [template, setTemplate] = useState('[PLATFORM]_[TARGET]_[FORMAT]_[DATE]');
  const [platform, setPlatform] = useState('');
  const [targetId, setTargetId] = useState('');
  const [format, setFormat] = useState('');
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState('');
  const [useAI, setUseAI] = useState(false);

  useEffect(() => {
    if (open) {
      fetchTargets();
    }
  }, [open]);

  useEffect(() => {
    updatePreview();
  }, [template, platform, targetId, format, targets, useAI, creatives]);

  const fetchTargets = async () => {
    const { data, error } = await supabase
      .from('targets')
      .select('id, name')
      .order('name');

    if (!error && data) {
      setTargets(data);
    }
  };

  const updatePreview = () => {
    let previewText = template;
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '');

    if (useAI && creatives.length > 0) {
      // Preview with AI recommendations from first creative
      const firstCreative = creatives[0];
      const aiPlatform = firstCreative.suggested_platforms?.[0]?.toUpperCase() || 'PLATFORM';
      const aiTarget = firstCreative.suggested_targets?.[0]?.target_name.replace(/\s+/g, '_').toUpperCase() || 'TARGET';
      
      previewText = previewText.replace('[PLATFORM]', aiPlatform);
      previewText = previewText.replace('[TARGET]', aiTarget);
      previewText = previewText.replace('[FORMAT]', format || 'FORMAT');
    } else {
      // Preview with manual selections
      const selectedTarget = targets.find(t => t.id === targetId);
      previewText = previewText.replace('[PLATFORM]', platform || 'PLATFORM');
      previewText = previewText.replace('[TARGET]', selectedTarget?.name || 'TARGET');
      previewText = previewText.replace('[FORMAT]', format || 'FORMAT');
    }
    
    previewText = previewText.replace('[DATE]', date);
    previewText = previewText.replace('[INDEX]', '001');

    setPreview(previewText);
  };

  const handleApply = async () => {
    if (!useAI && (!platform || !targetId || !format)) {
      toast.error('Preencha todos os campos ou ative "Deixa o IA fazer"');
      return;
    }

    setLoading(true);
    try {
      const date = new Date().toISOString().split('T')[0].replace(/-/g, '');

      for (let i = 0; i < creatives.length; i++) {
        const creative = creatives[i];
        let newName = template;
        
        if (useAI) {
          // Use AI recommendations
          const aiPlatform = creative.suggested_platforms?.[0] || 'PLATFORM';
          const aiTarget = creative.suggested_targets?.[0]?.target_name || 'TARGET';
          
          newName = newName.replace('[PLATFORM]', aiPlatform.toUpperCase());
          newName = newName.replace('[TARGET]', aiTarget.replace(/\s+/g, '_').toUpperCase());
          newName = newName.replace('[FORMAT]', format || 'FORMAT');
        } else {
          // Use manual selections
          const selectedTarget = targets.find(t => t.id === targetId);
          newName = newName.replace('[PLATFORM]', platform);
          newName = newName.replace('[TARGET]', selectedTarget?.name || 'TARGET');
          newName = newName.replace('[FORMAT]', format);
        }
        
        newName = newName.replace('[DATE]', date);
        newName = newName.replace('[INDEX]', String(i + 1).padStart(3, '0'));

        const { error } = await supabase
          .from('creatives')
          .update({ title: newName })
          .eq('id', creative.id);

        if (error) throw error;
      }

      toast.success(`${creatives.length} criativo(s) renomeado(s)`);
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || 'Erro ao aplicar convenção');
      console.error(error);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Aplicar Naming Convention</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="bg-muted/50 p-3 rounded-lg flex items-start gap-2">
            <Info className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
            <div className="text-xs text-muted-foreground">
              <p className="font-semibold mb-1">Variáveis disponíveis:</p>
              <p>[PLATFORM] - Plataforma escolhida</p>
              <p>[TARGET] - Nome da target escolhida</p>
              <p>[FORMAT] - Formato escolhido</p>
              <p>[DATE] - Data atual (AAAAMMDD)</p>
              <p>[INDEX] - Número sequencial (001, 002, etc.)</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Template de Nomeação</Label>
            <Input
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder="[PLATFORM]_[TARGET]_[FORMAT]_[DATE]"
            />
          </div>

          <div className="flex items-center space-x-2 p-3 bg-primary/5 border border-primary/20 rounded-lg">
            <Checkbox 
              id="useAI" 
              checked={useAI} 
              onCheckedChange={(checked) => setUseAI(checked as boolean)}
            />
            <div className="flex items-center gap-2 flex-1">
              <Sparkles className="h-4 w-4 text-primary" />
              <Label htmlFor="useAI" className="cursor-pointer font-semibold text-sm">
                Deixa o IA fazer
              </Label>
            </div>
            <span className="text-xs text-muted-foreground">
              Usa as recomendações da IA
            </span>
          </div>

          <div className={`grid grid-cols-3 gap-4 transition-opacity ${useAI ? 'opacity-50 pointer-events-none' : ''}`}>
            <div className="space-y-2">
              <Label>Plataforma</Label>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="META">Meta</SelectItem>
                  <SelectItem value="TIKTOK">TikTok</SelectItem>
                  <SelectItem value="YOUTUBE">YouTube</SelectItem>
                  <SelectItem value="LINKEDIN">LinkedIn</SelectItem>
                  <SelectItem value="DISPLAY">Display</SelectItem>
                  <SelectItem value="SNAPCHAT">Snapchat</SelectItem>
                  <SelectItem value="TWITTER">Twitter</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Target</Label>
              <Select value={targetId} onValueChange={setTargetId}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((target) => (
                    <SelectItem key={target.id} value={target.id}>
                      {target.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Formato</Label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SQUARE">Square</SelectItem>
                  <SelectItem value="VERTICAL">Vertical</SelectItem>
                  <SelectItem value="HORIZONTAL">Horizontal</SelectItem>
                  <SelectItem value="STORY">Story</SelectItem>
                  <SelectItem value="BANNER">Banner</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {preview && (
            <div className="space-y-2">
              <Label>Preview</Label>
              <div className="bg-primary/10 text-primary px-4 py-3 rounded-lg font-mono text-sm">
                {preview}
              </div>
              <p className="text-xs text-muted-foreground">
                {creatives.length} criativo(s) será(ão) renomeado(s) com esta convenção
              </p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleApply} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Aplicar a {creatives.length} Criativo(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
