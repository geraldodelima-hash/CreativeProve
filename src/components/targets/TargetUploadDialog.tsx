import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, FileText, FileSpreadsheet, FileJson, File } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface TargetUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetId: string;
  onUploadComplete: () => void;
}

export function TargetUploadDialog({ open, onOpenChange, targetId, onUploadComplete }: TargetUploadDialogProps) {
  const [uploading, setUploading] = useState(false);
  const { user } = useAuth();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0 || !user) return;

    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        // Upload to storage
        const fileExt = file.name.split('.').pop();
        const fileName = `${targetId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('assets')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('assets')
          .getPublicUrl(fileName);

        // Save to database
        const { error: dbError } = await supabase
          .from('target_uploads')
          .insert({
            target_id: targetId,
            file_name: file.name,
            file_type: fileExt || 'unknown',
            file_url: publicUrl,
            uploaded_by: user.id
          });

        if (dbError) throw dbError;
      }

      toast.success('Arquivos enviados com sucesso');
      onUploadComplete();
      onOpenChange(false);
    } catch (error) {
      console.error('Error uploading files:', error);
      toast.error('Erro ao enviar arquivos');
    } finally {
      setUploading(false);
    }
  };

  const getFileIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'docx':
      case 'doc':
        return <FileText className="h-8 w-8 text-blue-500" />;
      case 'xlsx':
      case 'xls':
        return <FileSpreadsheet className="h-8 w-8 text-green-500" />;
      case 'json':
        return <FileJson className="h-8 w-8 text-yellow-500" />;
      default:
        return <File className="h-8 w-8 text-gray-500" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Upload de Dados do Target</DialogTitle>
          <DialogDescription>
            Envie arquivos Word, Excel, JSON ou PDF com dados do público-alvo
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors">
            <input
              type="file"
              id="file-upload"
              multiple
              accept=".docx,.doc,.xlsx,.xls,.json,.pdf"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
            <label
              htmlFor="file-upload"
              className="cursor-pointer flex flex-col items-center gap-4"
            >
              <div className="p-4 bg-primary/10 rounded-full">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <div>
                <p className="text-lg font-medium">
                  {uploading ? 'Enviando...' : 'Clique para enviar arquivos'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Word, Excel, JSON, PDF (máx. 20MB por arquivo)
                </p>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
              {getFileIcon('docx')}
              <div>
                <p className="font-medium text-sm">Word Documents</p>
                <p className="text-xs text-muted-foreground">Briefings, relatórios</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
              {getFileIcon('xlsx')}
              <div>
                <p className="font-medium text-sm">Excel Spreadsheets</p>
                <p className="text-xs text-muted-foreground">Dados estruturados</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
              {getFileIcon('json')}
              <div>
                <p className="font-medium text-sm">JSON Files</p>
                <p className="text-xs text-muted-foreground">Dados de API</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
              {getFileIcon('pdf')}
              <div>
                <p className="font-medium text-sm">PDF Reports</p>
                <p className="text-xs text-muted-foreground">Análises, estudos</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
