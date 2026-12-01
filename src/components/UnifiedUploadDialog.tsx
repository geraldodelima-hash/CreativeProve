import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Upload, Youtube, Info } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface UnifiedUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploadComplete: () => void;
}

const CAMPAIGN_OBJECTIVES = [
  { value: 'awareness', label: 'Awareness - Construção de marca' },
  { value: 'action', label: 'Action - Conversão direta' },
  { value: 'brandformance', label: 'Brandformance - Marca + Performance' },
];

export function UnifiedUploadDialog({ 
  open, 
  onOpenChange,
  onUploadComplete
}: UnifiedUploadDialogProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'file' | 'youtube'>('file');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [youtubeLink, setYoutubeLink] = useState('');
  const [campaignObjective, setCampaignObjective] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const handleReset = () => {
    setTitle('');
    setFile(null);
    setYoutubeLink('');
    setCampaignObjective('');
    setActiveTab('file');
  };

  const extractVideoId = (url: string): string | null => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
      /^([a-zA-Z0-9_-]{11})$/
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  };

  const handleFileUpload = async () => {
    if (!file || !user) {
      toast.error('Selecione um arquivo');
      return;
    }

    setUploading(true);

    try {
      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('assets')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('assets')
        .getPublicUrl(filePath);

      // Create creative record
      const creativeTitle = title || file.name;
      const { error: insertError } = await supabase
        .from('creatives')
        .insert({
          title: creativeTitle,
          file_url: publicUrl,
          file_type: file.type,
          uploaded_by: user.id,
          campaign_objective: campaignObjective || null,
        });

      if (insertError) throw insertError;

      toast.success('Criativo enviado com sucesso!');
      handleReset();
      onOpenChange(false);
      onUploadComplete();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(error.message || 'Erro ao enviar arquivo');
    } finally {
      setUploading(false);
    }
  };

  const handleYouTubeUpload = async () => {
    if (!youtubeLink || !user) {
      toast.error('Insira um link do YouTube');
      return;
    }

    const videoId = extractVideoId(youtubeLink);
    if (!videoId) {
      toast.error('Link do YouTube inválido');
      return;
    }

    setUploading(true);

    try {
      // Create creative record with YouTube link
      const creativeTitle = title || `YouTube - ${videoId}`;
      const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
      
      const { error: insertError } = await supabase
        .from('creatives')
        .insert({
          title: creativeTitle,
          file_url: youtubeLink,
          file_type: 'video/youtube',
          uploaded_by: user.id,
          campaign_objective: campaignObjective || null,
        });

      if (insertError) throw insertError;

      toast.success('Link do YouTube adicionado com sucesso!');
      handleReset();
      onOpenChange(false);
      onUploadComplete();
    } catch (error: any) {
      console.error('YouTube upload error:', error);
      toast.error(error.message || 'Erro ao adicionar link do YouTube');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) handleReset();
      onOpenChange(isOpen);
    }}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Novo Criativo
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'file' | 'youtube')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="file">Arquivo</TabsTrigger>
            <TabsTrigger value="youtube">YouTube</TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="file-upload">Arquivo</Label>
              <Input
                id="file-upload"
                type="file"
                accept="image/*,video/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                disabled={uploading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="file-title">Título (opcional)</Label>
              <Input
                id="file-title"
                placeholder="Ex: Banner Black Friday 2024"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={uploading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="file-objective">Objetivo de Campanha (opcional)</Label>
              <Select value={campaignObjective || 'none'} onValueChange={(v) => setCampaignObjective(v === 'none' ? '' : v)} disabled={uploading}>
                <SelectTrigger id="file-objective">
                  <SelectValue placeholder="Selecione o objetivo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum (IA vai detectar)</SelectItem>
                  {CAMPAIGN_OBJECTIVES.map((obj) => (
                    <SelectItem key={obj.value} value={obj.value}>
                      {obj.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-md">
              <Info className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                Você poderá escolher o público-alvo e plataformas após o upload, na etapa de análise.
              </p>
            </div>

            <Button 
              onClick={handleFileUpload} 
              disabled={!file || uploading}
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Upload e Continuar
                </>
              )}
            </Button>
          </TabsContent>

          <TabsContent value="youtube" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="youtube-link">Link do YouTube</Label>
              <Input
                id="youtube-link"
                placeholder="https://www.youtube.com/watch?v=..."
                value={youtubeLink}
                onChange={(e) => setYoutubeLink(e.target.value)}
                disabled={uploading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="youtube-title">Título (opcional)</Label>
              <Input
                id="youtube-title"
                placeholder="Ex: Campanha TikTok Q4"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={uploading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="youtube-objective">Objetivo de Campanha (opcional)</Label>
              <Select value={campaignObjective || 'none'} onValueChange={(v) => setCampaignObjective(v === 'none' ? '' : v)} disabled={uploading}>
                <SelectTrigger id="youtube-objective">
                  <SelectValue placeholder="Selecione o objetivo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum (IA vai detectar)</SelectItem>
                  {CAMPAIGN_OBJECTIVES.map((obj) => (
                    <SelectItem key={obj.value} value={obj.value}>
                      {obj.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-md">
              <Info className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                Você poderá escolher o público-alvo e plataformas após adicionar o vídeo, na etapa de análise.
              </p>
            </div>

            <Button 
              onClick={handleYouTubeUpload} 
              disabled={!youtubeLink || uploading}
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Adicionando...
                </>
              ) : (
                <>
                  <Youtube className="h-4 w-4 mr-2" />
                  Adicionar e Continuar
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
