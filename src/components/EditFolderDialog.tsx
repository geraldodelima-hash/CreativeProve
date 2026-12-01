import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface EditFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folderId: string;
  folderName: string;
  folderColor: string;
  folderClient?: string | null;
  folderCampaign?: string | null;
  folderPlatforms?: string[] | null;
  onFolderUpdated: () => void;
}

const FOLDER_COLORS = [
  { value: '#3b82f6', label: 'Azul' },
  { value: '#ef4444', label: 'Vermelho' },
  { value: '#10b981', label: 'Verde' },
  { value: '#f59e0b', label: 'Laranja' },
  { value: '#8b5cf6', label: 'Roxo' },
  { value: '#ec4899', label: 'Rosa' },
];

const AVAILABLE_PLATFORMS = [
  { value: 'meta', label: 'Meta' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'display', label: 'Display' },
  { value: 'snapchat', label: 'Snapchat' },
  { value: 'twitter', label: 'Twitter' },
];

export function EditFolderDialog({
  open,
  onOpenChange,
  folderId,
  folderName,
  folderColor,
  folderClient,
  folderCampaign,
  folderPlatforms,
  onFolderUpdated,
}: EditFolderDialogProps) {
  const [name, setName] = useState(folderName);
  const [selectedColor, setSelectedColor] = useState(folderColor);
  const [client, setClient] = useState(folderClient || '');
  const [campaign, setCampaign] = useState(folderCampaign || '');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(folderPlatforms || []);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    setName(folderName);
    setSelectedColor(folderColor);
    setClient(folderClient || '');
    setCampaign(folderCampaign || '');
    setSelectedPlatforms(folderPlatforms || []);
  }, [folderName, folderColor, folderClient, folderCampaign, folderPlatforms]);

  const togglePlatform = (platform: string) => {
    setSelectedPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  const handleUpdateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('O nome da pasta é obrigatório');
      return;
    }

    setUpdating(true);
    try {
      const { error } = await supabase
        .from('folders')
        .update({
          name: name.trim(),
          color: selectedColor,
          client: client.trim() || null,
          campaign: campaign.trim() || null,
          platforms: selectedPlatforms.length > 0 ? selectedPlatforms : [],
        })
        .eq('id', folderId);

      if (error) throw error;

      toast.success('Pasta atualizada com sucesso!');
      onOpenChange(false);
      onFolderUpdated();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao atualizar pasta');
      console.error(error);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Pasta</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleUpdateFolder} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="folder-name">Nome da Pasta *</Label>
            <Input
              id="folder-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Digite o nome da pasta..."
              required
            />
          </div>
          
          <div className="space-y-2">
            <Label>Cor da Pasta</Label>
            <div className="flex gap-2">
              {FOLDER_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setSelectedColor(color.value)}
                  className={`w-10 h-10 rounded-full border-2 transition-all ${
                    selectedColor === color.value ? 'border-foreground scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="folder-client">Cliente</Label>
            <Input
              id="folder-client"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="Nome do cliente..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="folder-campaign">Campanha</Label>
            <Input
              id="folder-campaign"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              placeholder="Nome da campanha..."
            />
          </div>

          <div className="space-y-2">
            <Label>Plataformas</Label>
            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_PLATFORMS.map((platform) => (
                <div key={platform.value} className="flex items-center space-x-2">
                  <Checkbox
                    id={`platform-${platform.value}`}
                    checked={selectedPlatforms.includes(platform.value)}
                    onCheckedChange={() => togglePlatform(platform.value)}
                  />
                  <label
                    htmlFor={`platform-${platform.value}`}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    {platform.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={updating}>
              {updating ? 'Atualizando...' : 'Salvar Alterações'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}