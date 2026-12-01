import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Upload, Play, Loader2, Image as ImageIcon, CheckCircle, XCircle, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PresetTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presetType: 'eye_tracking' | 'resonance';
  systemPrompt: string;
  geminiModel: string;
  presetName: string;
}

const GOOGLE_AI_MODELS = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview' },
];

export function PresetTestDialog({
  open,
  onOpenChange,
  presetType,
  systemPrompt,
  geminiModel,
  presetName,
}: PresetTestDialogProps) {
  const [testImageUrl, setTestImageUrl] = useState<string | null>(null);
  const [testImageFile, setTestImageFile] = useState<File | null>(null);
  const [selectedModel, setSelectedModel] = useState(geminiModel);
  const [isRunning, setIsRunning] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setTestImageFile(file);
      setTestImageUrl(URL.createObjectURL(file));
      setTestResult(null);
      setError(null);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const runTest = async () => {
    if (!testImageFile) {
      toast.error("Selecione uma imagem para testar");
      return;
    }

    setIsRunning(true);
    setError(null);
    setTestResult(null);

    try {
      // Convert image to base64
      const base64Image = await fileToBase64(testImageFile);
      const mimeType = testImageFile.type || 'image/jpeg';

      // Call the appropriate test endpoint
      const functionName = presetType === 'eye_tracking' 
        ? 'analyze-eye-tracking' 
        : 'dynamic-resonance';

      const { data, error: fnError } = await supabase.functions.invoke(functionName, {
        body: {
          testMode: true,
          imageBase64: base64Image,
          imageMimeType: mimeType,
          systemPrompt,
          geminiModel: selectedModel,
        }
      });

      if (fnError) throw fnError;

      setTestResult(data);
      toast.success("Teste concluído com sucesso!");

    } catch (err: any) {
      console.error('Test error:', err);
      setError(err.message || "Erro ao executar o teste");
      toast.error("Erro ao executar o teste");
    } finally {
      setIsRunning(false);
    }
  };

  const resetTest = () => {
    setTestImageUrl(null);
    setTestImageFile(null);
    setTestResult(null);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] bg-zinc-900 border-zinc-800">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-white">
            <Zap className="h-5 w-5 text-primary" />
            Modo Teste - {presetName}
            <Badge variant="outline" className="ml-2">
              {presetType === 'eye_tracking' ? 'Eye Tracking' : 'Resonance'}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-6 mt-4">
          {/* Left: Image Upload */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Imagem de Teste</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              {testImageUrl ? (
                <div className="relative group">
                  <img
                    src={testImageUrl}
                    alt="Test image"
                    className="w-full h-64 object-contain bg-zinc-800 rounded-lg border border-zinc-700"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={resetTest}
                  >
                    Trocar
                  </Button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-64 border-2 border-dashed border-zinc-700 rounded-lg flex flex-col items-center justify-center gap-3 hover:border-zinc-600 hover:bg-zinc-800/50 transition-colors"
                >
                  <Upload className="h-10 w-10 text-zinc-500" />
                  <span className="text-sm text-zinc-400">
                    Clique para selecionar uma imagem
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              <Label>Modelo para Teste</Label>
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GOOGLE_AI_MODELS.map((model) => (
                    <SelectItem key={model.value} value={model.value}>
                      {model.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={runTest}
              disabled={!testImageFile || isRunning}
              className="w-full gap-2"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Executando teste...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Executar Teste
                </>
              )}
            </Button>
          </div>

          {/* Right: Results */}
          <div className="space-y-4">
            <Label>Resultado do Teste</Label>
            <ScrollArea className="h-[400px] rounded-lg border border-zinc-700 bg-zinc-800/50">
              {!testResult && !error && !isRunning && (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-6">
                  <ImageIcon className="h-12 w-12 mb-3 opacity-50" />
                  <p className="text-sm text-center">
                    Selecione uma imagem e execute o teste para ver os resultados
                  </p>
                </div>
              )}

              {isRunning && (
                <div className="h-full flex flex-col items-center justify-center p-6">
                  <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
                  <p className="text-sm text-zinc-400">Analisando imagem...</p>
                </div>
              )}

              {error && (
                <div className="p-4">
                  <div className="flex items-center gap-2 text-red-400 mb-2">
                    <XCircle className="h-5 w-5" />
                    <span className="font-medium">Erro no Teste</span>
                  </div>
                  <p className="text-sm text-zinc-400 bg-red-500/10 p-3 rounded border border-red-500/20">
                    {error}
                  </p>
                </div>
              )}

              {testResult && (
                <div className="p-4 space-y-4">
                  <div className="flex items-center gap-2 text-green-400 mb-2">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium">Teste Concluído</span>
                  </div>
                  
                  {/* Eye Tracking Results */}
                  {presetType === 'eye_tracking' && testResult.eye_tracking && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-4">
                        <div className="text-center p-3 bg-zinc-900 rounded-lg">
                          <div className="text-2xl font-bold text-primary">
                            {testResult.eye_tracking.grade || 'N/A'}
                          </div>
                          <div className="text-xs text-zinc-500">Grade</div>
                        </div>
                        <div className="text-center p-3 bg-zinc-900 rounded-lg">
                          <div className="text-2xl font-bold text-white">
                            {testResult.eye_tracking.global_score?.toFixed(0) || 'N/A'}
                          </div>
                          <div className="text-xs text-zinc-500">Score Global</div>
                        </div>
                      </div>
                      
                      {testResult.eye_tracking.atoms && (
                        <div>
                          <Label className="text-xs text-zinc-500">Átomos detectados</Label>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {testResult.eye_tracking.atoms.slice(0, 10).map((atom: any, i: number) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {atom.label || atom.type}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Resonance Results */}
                  {presetType === 'resonance' && testResult.resonance && (
                    <div className="space-y-3">
                      <div className="text-center p-3 bg-zinc-900 rounded-lg">
                        <div className="text-2xl font-bold text-primary">
                          {testResult.resonance.average_score?.toFixed(0) || 'N/A'}
                        </div>
                        <div className="text-xs text-zinc-500">Score Médio</div>
                      </div>
                      
                      {testResult.resonance.insights && (
                        <div>
                          <Label className="text-xs text-zinc-500">Insights</Label>
                          <p className="text-sm text-zinc-300 mt-1">
                            {testResult.resonance.insights.substring(0, 300)}...
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Raw JSON Preview */}
                  <div className="mt-4">
                    <Label className="text-xs text-zinc-500">Resposta Completa (JSON)</Label>
                    <pre className="text-xs text-zinc-400 bg-zinc-900 p-3 rounded mt-1 overflow-auto max-h-[200px]">
                      {JSON.stringify(testResult, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
