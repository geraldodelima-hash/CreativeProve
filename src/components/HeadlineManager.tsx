import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Upload, FileSpreadsheet, Type, Trash2, Plus, Sparkles, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';

interface Font {
  id: string;
  name: string;
  file_url: string;
  font_family: string;
}

interface Headline {
  id: string;
  text: string;
  font_id: string | null;
  font_size: number;
  font_weight: string;
  color: string;
}

interface HeadlineManagerProps {
  onSelectHeadline?: (headline: Headline) => void;
  targets?: Array<{ id: string; name: string }>;
}

export const HeadlineManager = ({ onSelectHeadline, targets = [] }: HeadlineManagerProps) => {
  const [headlines, setHeadlines] = useState<Headline[]>([]);
  const [fonts, setFonts] = useState<Font[]>([]);
  const [manualText, setManualText] = useState('');
  const [selectedFont, setSelectedFont] = useState<string>('');
  const [fontSize, setFontSize] = useState('24');
  const [fontWeight, setFontWeight] = useState('normal');
  const [color, setColor] = useState('#000000');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fontFileInputRef = useRef<HTMLInputElement>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [selectedTargetForAI, setSelectedTargetForAI] = useState<string>('');

  const fetchHeadlines = async () => {
    const { data, error } = await supabase
      .from('headlines')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Erreur lors du chargement des headlines');
      console.error(error);
    } else {
      setHeadlines(data || []);
    }
  };

  const fetchFonts = async () => {
    const { data, error } = await supabase
      .from('fonts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Erreur lors du chargement des typographies');
      console.error(error);
    } else {
      setFonts(data || []);
    }
  };

  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as string[][];

      const headlinesToInsert = jsonData
        .flat()
        .filter(text => text && typeof text === 'string' && text.trim())
        .map(text => ({
          text: text.trim(),
          font_id: selectedFont || null,
          font_size: parseInt(fontSize),
          font_weight: fontWeight,
          color: color,
        }));

      if (headlinesToInsert.length === 0) {
        toast.error('Aucune headline trouvée dans le fichier');
        return;
      }

      const { error } = await supabase.from('headlines').insert(headlinesToInsert);

      if (error) throw error;

      toast.success(`${headlinesToInsert.length} headlines importées`);
      fetchHeadlines();
    } catch (error) {
      console.error('Error importing Excel:', error);
      toast.error('Erreur lors de l\'import du fichier Excel');
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleManualAdd = async () => {
    if (!manualText.trim()) {
      toast.error('Veuillez entrer du texte');
      return;
    }

    const headlinesToInsert = manualText
      .split('\n')
      .filter(line => line.trim())
      .map(text => ({
        text: text.trim(),
        font_id: selectedFont || null,
        font_size: parseInt(fontSize),
        font_weight: fontWeight,
        color: color,
      }));

    const { error } = await supabase.from('headlines').insert(headlinesToInsert);

    if (error) {
      toast.error('Erreur lors de l\'ajout');
      console.error(error);
    } else {
      toast.success(`${headlinesToInsert.length} headline(s) ajoutée(s)`);
      setManualText('');
      fetchHeadlines();
    }
  };

  const handleFontUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.match(/\.(ttf|otf|woff|woff2)$/i)) {
      toast.error('Format de fichier non supporté. Utilisez TTF, OTF, WOFF ou WOFF2');
      return;
    }

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `fonts/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('assets')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('assets')
        .getPublicUrl(filePath);

      const fontFamily = file.name.replace(/\.(ttf|otf|woff|woff2)$/i, '');

      const { error: insertError } = await supabase.from('fonts').insert({
        name: file.name,
        file_url: publicUrl,
        font_family: fontFamily,
      });

      if (insertError) throw insertError;

      toast.success('Typographie uploadée avec succès');
      fetchFonts();
    } catch (error) {
      console.error('Error uploading font:', error);
      toast.error('Erreur lors de l\'upload de la typographie');
    }

    if (fontFileInputRef.current) {
      fontFileInputRef.current.value = '';
    }
  };

  const handleDeleteHeadline = async (id: string) => {
    const { error } = await supabase.from('headlines').delete().eq('id', id);

    if (error) {
      toast.error('Erreur lors de la suppression');
      console.error(error);
    } else {
      toast.success('Headline supprimée');
      fetchHeadlines();
    }
  };

  const handleGenerateWithAI = async () => {
    if (!selectedTargetForAI) {
      toast.error('Sélectionnez une target');
      return;
    }

    setAiGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke('generate-headline', {
        body: {
          target_id: selectedTargetForAI,
          count: 5,
        },
      });

      if (error) throw error;

      const headlinesToInsert = data.headlines.map((text: string) => ({
        text: text,
        font_id: selectedFont || null,
        font_size: parseInt(fontSize),
        font_weight: fontWeight,
        color: color,
      }));

      const { error: insertError } = await supabase.from('headlines').insert(headlinesToInsert);

      if (insertError) throw insertError;

      toast.success(`${data.headlines.length} headlines générées avec IA !`);
      fetchHeadlines();
    } catch (error: any) {
      console.error('Error generating headlines:', error);
      if (error.message?.includes('429') || error.message?.includes('rate limit')) {
        toast.error('Limite de taux dépassée. Réessayez plus tard.');
      } else if (error.message?.includes('402') || error.message?.includes('payment')) {
        toast.error('Crédit insuffisant. Ajoutez des fonds à votre workspace.');
      } else {
        toast.error('Erreur lors de la génération des headlines');
      }
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Gestion des Headlines</CardTitle>
          <CardDescription>Importez ou créez vos headlines avec des typographies personnalisées</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Font Upload Section */}
          <div className="space-y-2">
            <Label>Uploader une Typographie</Label>
            <div className="flex gap-2">
              <Input
                ref={fontFileInputRef}
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                onChange={handleFontUpload}
                className="hidden"
                id="font-upload"
              />
              <Button
                variant="outline"
                onClick={() => fontFileInputRef.current?.click()}
                className="w-full"
              >
                <Type className="h-4 w-4 mr-2" />
                Choisir un fichier de typographie
              </Button>
            </div>
          </div>

          {/* Typography Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Typographie</Label>
              <Select value={selectedFont || "default"} onValueChange={(value) => setSelectedFont(value === "default" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une typographie" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Défaut (système)</SelectItem>
                  {fonts.map((font) => (
                    <SelectItem key={font.id} value={font.id}>
                      {font.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Taille</Label>
              <Input
                type="number"
                value={fontSize}
                onChange={(e) => setFontSize(e.target.value)}
                min="8"
                max="200"
              />
            </div>

            <div className="space-y-2">
              <Label>Poids</Label>
              <Select value={fontWeight} onValueChange={setFontWeight}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="bold">Gras</SelectItem>
                  <SelectItem value="lighter">Léger</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Couleur</Label>
              <Input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>

          {/* Excel Import */}
          <div className="space-y-2">
            <Label>Importer depuis Excel</Label>
            <Input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelUpload}
              className="hidden"
              id="excel-upload"
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="w-full"
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Choisir un fichier Excel
            </Button>
          </div>

          {/* Manual Input */}
          <div className="space-y-2">
            <Label>Ajouter manuellement (une par ligne)</Label>
            <Textarea
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Entrez vos headlines, une par ligne..."
              className="min-h-[100px]"
            />
            <Button onClick={handleManualAdd} className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter les headlines
            </Button>
          </div>

          {/* AI Generation */}
          {targets.length > 0 && (
            <div className="space-y-2 pt-4 border-t">
              <Label>Générer avec IA (basé sur une target)</Label>
              <Select value={selectedTargetForAI} onValueChange={setSelectedTargetForAI}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une target..." />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((target) => (
                    <SelectItem key={target.id} value={target.id}>
                      {target.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                onClick={handleGenerateWithAI} 
                disabled={aiGenerating || !selectedTargetForAI}
                className="w-full"
                variant="secondary"
              >
                {aiGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Génération IA...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Générer 5 Headlines avec IA
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Headlines List */}
      <Card>
        <CardHeader>
          <CardTitle>Headlines ({headlines.length})</CardTitle>
          <CardDescription>Cliquez sur une headline pour l'utiliser</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px]">
            <div className="space-y-2">
              {headlines.map((headline) => (
                <div
                  key={headline.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent cursor-pointer transition-colors"
                  onClick={() => onSelectHeadline?.(headline)}
                >
                  <div className="flex-1">
                    <p
                      className="font-medium"
                      style={{
                        fontSize: `${Math.min(headline.font_size, 16)}px`,
                        fontWeight: headline.font_weight,
                        color: headline.color,
                      }}
                    >
                      {headline.text}
                    </p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        {headline.font_size}px
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {headline.font_weight}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteHeadline(headline.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
