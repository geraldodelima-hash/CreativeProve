import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, XCircle, AlertCircle, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';

interface PlatformChecklistProps {
  creative: any;
  bestPracticesScore?: number | null;
}

interface ChecklistItem {
  criterion: string;
  status: 'ok' | 'warning' | 'error';
  description: string;
  impact: string;
  weight?: number;
}

const PLATFORM_FORMATS = {
  'meta-stories': { ratio: '9:16', dimensions: ['1080x1920'], name: 'Meta Stories/Reels' },
  'meta-feed-square': { ratio: '1:1', dimensions: ['1080x1080'], name: 'Meta Feed Quadrado' },
  'meta-feed-portrait': { ratio: '4:5', dimensions: ['1080x1350'], name: 'Meta Feed Retrato' },
  'meta-link': { ratio: '1.91:1', dimensions: ['1200x628'], name: 'Meta Link Ad' },
  'tiktok': { ratio: '9:16', dimensions: ['1080x1920'], name: 'TikTok' },
  'youtube-video': { ratio: '16:9', dimensions: ['1920x1080', '1280x720'], name: 'YouTube Vídeo' },
  'youtube-shorts': { ratio: '9:16', dimensions: ['1080x1920'], name: 'YouTube Shorts' },
  'linkedin-square': { ratio: '1:1', dimensions: ['1200x1200'], name: 'LinkedIn Quadrado' },
  'linkedin-horizontal': { ratio: '1.91:1', dimensions: ['1200x628'], name: 'LinkedIn Horizontal' },
  'pinterest': { ratio: '2:3', dimensions: ['1000x1500'], name: 'Pinterest' },
  'display-rectangle': { ratio: '1.2:1', dimensions: ['300x250'], name: 'Display Retângulo' },
  'display-half-page': { ratio: '1:2', dimensions: ['300x600'], name: 'Display Meia Página' },
  'display-leaderboard': { ratio: '8:1', dimensions: ['728x90'], name: 'Display Leaderboard' },
  'display-skyscraper': { ratio: '1:3.75', dimensions: ['160x600'], name: 'Display Arranha-céu' },
  'display-billboard': { ratio: '3.88:1', dimensions: ['970x250'], name: 'Display Billboard' },
  'snapchat': { ratio: '9:16', dimensions: ['1080x1920'], name: 'Snapchat' },
  'twitter': { ratio: '16:9', dimensions: ['1200x675'], name: 'X/Twitter' },
  'dooh': { ratio: '9:16,16:9', dimensions: ['1080x1920', '1920x1080'], name: 'DOOH' },
};

const getPlatformChecklist = async (platform: string, creative: any): Promise<ChecklistItem[]> => {
  // Load preset from database
  const { data: preset } = await supabase
    .from('platform_checklist_presets')
    .select('criteria')
    .eq('platform', platform)
    .eq('is_default', true)
    .maybeSingle();

  if (!preset || !preset.criteria) {
    return [];
  }

  const criteria = preset.criteria as any[];
  
  // Evaluate each criterion based on creative data
  return criteria.map((criterion) => {
    let status: 'ok' | 'warning' | 'error' = 'ok';
    
    // Basic evaluation logic (can be enhanced)
    if (creative.file_type === 'video') {
      if (criterion.criterion.toLowerCase().includes('legendas')) {
        status = 'warning';
      }
    }
    
    if (creative.visual_style?.includes('corporate') || creative.visual_style?.includes('studio')) {
      if (criterion.criterion.toLowerCase().includes('autêntico') || 
          criterion.criterion.toLowerCase().includes('bruto')) {
        status = 'error';
      }
    }
    
    if (creative.brand_elements?.includes('logo_prominent')) {
      if (criterion.criterion.toLowerCase().includes('logo')) {
        status = 'error';
      }
    }
    
    return {
      criterion: criterion.criterion,
      description: criterion.description,
      impact: criterion.impact,
      status,
      weight: criterion.weight || 1.0
    };
  });
};

const detectPlatformFromFormat = (creative: any): string | null => {
  const ratio = creative.ratio;
  const format = creative.format;
  
  if (format) {
    if (format === '300x250') return 'display-rectangle';
    if (format === '300x600') return 'display-half-page';
    if (format === '728x90') return 'display-leaderboard';
    if (format === '160x600') return 'display-skyscraper';
    if (format === '970x250') return 'display-billboard';
  }

  if (ratio === '9:16') {
    if (creative.channel?.toLowerCase().includes('tiktok')) return 'tiktok';
    if (creative.channel?.toLowerCase().includes('snapchat')) return 'snapchat';
    if (creative.channel?.toLowerCase().includes('youtube')) return 'youtube-shorts';
    return 'meta-stories';
  }
  if (ratio === '1:1') {
    if (creative.channel?.toLowerCase().includes('linkedin')) return 'linkedin-square';
    return 'meta-feed-square';
  }
  if (ratio === '4:5') return 'meta-feed-portrait';
  if (ratio === '1.91:1') {
    if (creative.channel?.toLowerCase().includes('linkedin')) return 'linkedin-horizontal';
    return 'meta-link';
  }
  if (ratio === '16:9') {
    if (creative.channel?.toLowerCase().includes('twitter') || creative.channel?.toLowerCase().includes('x')) return 'twitter';
    return 'youtube-video';
  }
  if (ratio === '2:3') return 'pinterest';

  return null;
};

export function PlatformChecklist({ creative, bestPracticesScore }: PlatformChecklistProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (creative) {
      const detected = detectPlatformFromFormat(creative);
      if (detected) {
        setSelectedPlatform(detected);
      }
    }
  }, [creative]);

  useEffect(() => {
    const loadChecklist = async () => {
      if (selectedPlatform) {
        setLoading(true);
        const items = await getPlatformChecklist(selectedPlatform, creative);
        setChecklist(items);
        setLoading(false);
      }
    };
    loadChecklist();
  }, [selectedPlatform, creative]);

  const filteredPlatforms = Object.entries(PLATFORM_FORMATS).filter(([key, value]) =>
    value.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    key.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const okCount = checklist.filter(c => c.status === 'ok').length;
  const warningCount = checklist.filter(c => c.status === 'warning').length;
  const errorCount = checklist.filter(c => c.status === 'error').length;
  
  // Use AI-calculated score if available, otherwise calculate locally
  const totalScore = bestPracticesScore !== undefined && bestPracticesScore !== null 
    ? Math.round(bestPracticesScore)
    : checklist.length > 0 
      ? Math.round((okCount / checklist.length) * 100) 
      : 0;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ok':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ok':
        return 'bg-green-500/10 border-green-500/30';
      case 'warning':
        return 'bg-yellow-500/10 border-yellow-500/30';
      case 'error':
        return 'bg-red-500/10 border-red-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Platform Search */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar plataforma ou formato..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        {searchQuery && (
          <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto">
            {filteredPlatforms.map(([key, value]) => (
              <Badge
                key={key}
                variant={selectedPlatform === key ? "default" : "outline"}
                className="cursor-pointer hover:opacity-80 transition-all text-sm px-3 py-2 justify-start"
                onClick={() => {
                  setSelectedPlatform(key);
                  setSearchQuery('');
                }}
              >
                {value.name}
              </Badge>
            ))}
          </div>
        )}
        
        {selectedPlatform && !searchQuery && (
          <Badge variant="default" className="text-sm px-3 py-2">
            {PLATFORM_FORMATS[selectedPlatform as keyof typeof PLATFORM_FORMATS]?.name}
          </Badge>
        )}
      </div>

      {/* Score Summary */}
      {checklist.length > 0 && (
        <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold mb-2">Score Plataforma</h4>
              <div className="flex gap-2 flex-wrap">
                <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/30 text-xs">
                  {okCount} OK
                </Badge>
                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/30 text-xs">
                  {warningCount} Melhorar
                </Badge>
                <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/30 text-xs">
                  {errorCount} Crítico
                </Badge>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-primary">{totalScore}</div>
              <div className="text-xs text-muted-foreground">/ 100</div>
            </div>
          </div>
        </Card>
      )}

      {/* Checklist Items */}
      <div className="space-y-2">
        {loading ? (
          <div className="text-center py-4 text-muted-foreground text-sm">
            Carregando checklist...
          </div>
        ) : checklist.length > 0 ? (
          checklist.map((item, idx) => (
            <Card key={idx} className={`p-3 border ${getStatusColor(item.status)}`}>
              <div className="flex items-start gap-2">
                {getStatusIcon(item.status)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h5 className="font-semibold text-sm">{item.criterion}</h5>
                    <Badge variant="outline" className="text-xs whitespace-nowrap">
                      {item.impact}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </div>
            </Card>
          ))
        ) : null}
      </div>

      {checklist.length === 0 && selectedPlatform && !loading && (
        <div className="text-center py-8 text-muted-foreground text-sm">
          Nenhum critério disponível para esta plataforma
        </div>
      )}
      
      {!selectedPlatform && (
        <div className="text-center py-8 text-muted-foreground text-sm">
          Busque e selecione uma plataforma para ver a checklist
        </div>
      )}
    </div>
  );
}
