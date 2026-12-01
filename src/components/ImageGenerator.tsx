import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Sparkles, Download } from 'lucide-react';

interface ImageGeneratorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assets?: Array<{ id: string; title: string }>;
  targets?: Array<{ id: string; name: string }>;
}

export const ImageGenerator = ({ open, onOpenChange, assets = [], targets = [] }: ImageGeneratorProps) => {
  const [selectedAsset, setSelectedAsset] = useState<string>('');
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [usedPrompt, setUsedPrompt] = useState<string>('');

  const handleGenerate = async () => {
    if (!selectedAsset && !selectedTarget) {
      toast.error('Sélectionnez au moins un asset ou une target');
      return;
    }

    setGenerating(true);
    setGeneratedImage(null);

    try {
      const { data, error } = await supabase.functions.invoke('generate-image', {
        body: {
          asset_id: selectedAsset || undefined,
          target_id: selectedTarget || undefined,
        },
      });

      if (error) throw error;

      setGeneratedImage(data.image_url);
      setUsedPrompt(data.prompt);
      toast.success('Image générée avec succès !');
    } catch (error: any) {
      console.error('Error generating image:', error);
      if (error.message?.includes('429') || error.message?.includes('rate limit')) {
        toast.error('Limite de taux dépassée. Réessayez plus tard.');
      } else if (error.message?.includes('402') || error.message?.includes('payment')) {
        toast.error('Crédit insuffisant. Ajoutez des fonds à votre workspace.');
      } else {
        toast.error('Erreur lors de la génération de l\'image');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    
    const link = document.createElement('a');
    link.href = generatedImage;
    link.download = `generated-image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Image téléchargée');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Générer une Image Alternative avec IA
          </DialogTitle>
          <DialogDescription>
            L'IA générera une image basée sur vos assets et targets sélectionnés
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configuration</CardTitle>
              <CardDescription>
                Sélectionnez un asset et/ou une target pour inspirer la génération
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Asset source (optionnel)</label>
                <Select value={selectedAsset} onValueChange={setSelectedAsset}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un asset..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun asset</SelectItem>
                    {assets.map((asset) => (
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Target (optionnel)</label>
                <Select value={selectedTarget} onValueChange={setSelectedTarget}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une target..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune target</SelectItem>
                    {targets.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button 
                onClick={handleGenerate} 
                disabled={generating || (!selectedAsset && !selectedTarget)}
                className="w-full"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Génération en cours...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Générer l'Image
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {generatedImage && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Image Générée</CardTitle>
                  <Button variant="outline" size="sm" onClick={handleDownload}>
                    <Download className="h-4 w-4 mr-2" />
                    Télécharger
                  </Button>
                </div>
                {usedPrompt && (
                  <CardDescription className="text-xs mt-2">
                    Prompt utilisé: {usedPrompt}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <img 
                  src={generatedImage} 
                  alt="Generated" 
                  className="w-full rounded-lg border"
                />
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};