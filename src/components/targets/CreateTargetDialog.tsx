import { useState } from 'react';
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
import { Upload, X, FileText } from 'lucide-react';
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

interface CreateTargetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { name: string; description: string; campaign: string; product: string; files: File[] }) => void;
}

const ACCEPTED_FILE_TYPES = [
  '.docx',
  '.xlsx',
  '.json',
  '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/json',
  'application/pdf'
];

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export function CreateTargetDialog({ open, onOpenChange, onSubmit }: CreateTargetDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [campaign, setCampaign] = useState('');
  const [product, setProduct] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<{ name?: string; description?: string; campaign?: string; product?: string; files?: string }>({});

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    
    // Validate file types and sizes
    const validFiles: File[] = [];
    let fileError = '';

    for (const file of selectedFiles) {
      if (file.size > MAX_FILE_SIZE) {
        fileError = `${file.name} excede o tamanho máximo de 20MB`;
        break;
      }
      
      const fileExt = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!ACCEPTED_FILE_TYPES.includes(file.type) && !ACCEPTED_FILE_TYPES.includes(fileExt)) {
        fileError = `${file.name} não é um tipo de arquivo suportado`;
        break;
      }
      
      validFiles.push(file);
    }

    if (fileError) {
      setErrors(prev => ({ ...prev, files: fileError }));
    } else {
      setFiles(prev => [...prev, ...validFiles]);
      setErrors(prev => ({ ...prev, files: undefined }));
    }
    
    // Reset input
    e.target.value = '';
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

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
      files 
    });
    handleClose();
  };

  const handleClose = () => {
    setName('');
    setDescription('');
    setCampaign('');
    setProduct('');
    setFiles([]);
    setErrors({});
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Criar Novo Target</DialogTitle>
            <DialogDescription>
              Defina um nome e descrição para o novo público-alvo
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

            <div className="space-y-2">
              <Label htmlFor="files">Arquivos (opcional)</Label>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Input
                    id="files"
                    type="file"
                    multiple
                    accept={ACCEPTED_FILE_TYPES.join(',')}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('files')?.click()}
                    className="w-full gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    Adicionar arquivos
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tipos aceitos: Word (.docx), Excel (.xlsx), JSON, PDF (máx. 20MB)
                </p>
                {errors.files && (
                  <p className="text-sm text-destructive">{errors.files}</p>
                )}
                
                {files.length > 0 && (
                  <div className="space-y-2 mt-2">
                    {files.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 p-2 bg-muted rounded-lg"
                      >
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm flex-1 truncate">{file.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeFile(index)}
                          className="h-6 w-6 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancelar
            </Button>
            <Button type="submit">Criar Target</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
