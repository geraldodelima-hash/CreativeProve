import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { z } from 'zod';

const targetSchema = z.object({
  name: z.string()
    .trim()
    .min(1, { message: "Nome é obrigatório" })
    .max(100, { message: "Nome deve ter menos de 100 caracteres" }),
  description: z.string()
    .trim()
    .max(500, { message: "Descrição deve ter menos de 500 caracteres" })
    .optional(),
  campaign: z.string()
    .trim()
    .max(100, { message: "Campanha deve ter menos de 100 caracteres" })
    .optional(),
  product: z.string()
    .trim()
    .max(100, { message: "Produto deve ter menos de 100 caracteres" })
    .optional(),
});

interface EditTargetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { name: string; description: string; campaign: string; product: string }) => void;
  target: any | null;
}

export function EditTargetDialog({ open, onOpenChange, onSubmit, target }: EditTargetDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [campaign, setCampaign] = useState('');
  const [product, setProduct] = useState('');
  const [errors, setErrors] = useState<{ name?: string; description?: string; campaign?: string; product?: string }>({});

  useEffect(() => {
    if (target) {
      setName(target.name || '');
      setDescription(target.description || '');
      setCampaign(target.campaign || '');
      setProduct(target.product || '');
    }
  }, [target]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const result = targetSchema.safeParse({ name, description, campaign, product });
    
    if (!result.success) {
      const fieldErrors: { name?: string; description?: string; campaign?: string; product?: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as 'name' | 'description' | 'campaign' | 'product'] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    onSubmit({ 
      name: name.trim(), 
      description: description.trim(), 
      campaign: campaign.trim(),
      product: product.trim(),
    });
    handleClose();
  };

  const handleClose = () => {
    setErrors({});
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Editar Target</DialogTitle>
            <DialogDescription>
              Modifique as informações do target
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                Nome do Target <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors(prev => ({ ...prev, name: undefined }));
                }}
                placeholder="Ex: Famílias Modernas, Geração Z..."
                maxLength={100}
                className={errors.name ? 'border-destructive' : ''}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição (opcional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setErrors(prev => ({ ...prev, description: undefined }));
                }}
                placeholder="Breve resumo do público-alvo..."
                maxLength={500}
                rows={4}
                className={errors.description ? 'border-destructive' : ''}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {description.length}/500 caracteres
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="campaign">Campanha (opcional)</Label>
                <Input
                  id="campaign"
                  value={campaign}
                  onChange={(e) => {
                    setCampaign(e.target.value);
                    setErrors(prev => ({ ...prev, campaign: undefined }));
                  }}
                  placeholder="Ex: Black Friday 2025"
                  maxLength={100}
                  className={errors.campaign ? 'border-destructive' : ''}
                />
                {errors.campaign && (
                  <p className="text-sm text-destructive">{errors.campaign}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="product">Produto (opcional)</Label>
                <Input
                  id="product"
                  value={product}
                  onChange={(e) => {
                    setProduct(e.target.value);
                    setErrors(prev => ({ ...prev, product: undefined }));
                  }}
                  placeholder="Ex: iPhone 15 Pro"
                  maxLength={100}
                  className={errors.product ? 'border-destructive' : ''}
                />
                {errors.product && (
                  <p className="text-sm text-destructive">{errors.product}</p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancelar
            </Button>
            <Button type="submit">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
