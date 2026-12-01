import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface Target {
  id: string;
  name: string;
}

interface CreativeScoreModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetId: string;
  assetTitle: string;
  targets: Target[];
}

export function CreativeScoreModal({ 
  open, 
  onOpenChange, 
  assetId, 
  assetTitle,
  targets 
}: CreativeScoreModalProps) {
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleScore = async () => {
    if (!selectedTargetId) {
      toast.error('Sélectionnez une cible');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('score-creative', {
        body: {
          asset_id: assetId,
          target_id: selectedTargetId,
        },
      });

      if (error) throw error;

      toast.success('Scoring terminé !');
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error scoring creative:', error);
      toast.error('Erreur lors du scoring');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Score Creative: {assetTitle}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Sélectionner une cible</Label>
            <Select value={selectedTargetId} onValueChange={setSelectedTargetId}>
              <SelectTrigger>
                <SelectValue placeholder="Choisir une cible..." />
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
          <Button onClick={handleScore} disabled={loading} className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Scoring...
              </>
            ) : (
              'Lancer le Scoring'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
