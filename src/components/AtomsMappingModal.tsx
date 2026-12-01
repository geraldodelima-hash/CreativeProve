import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Eye, Target, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  ai_analysis: any;
  tags: string[];
}

interface AtomsMappingModalProps {
  creative: Creative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AtomsMappingModal({ creative, open, onOpenChange }: AtomsMappingModalProps) {
  const [hoveredAtom, setHoveredAtom] = useState<string | null>(null);

  if (!creative) return null;

  // Extract atoms from AI analysis or tags
  const detectedAtoms = creative.ai_analysis?.detected_atoms || creative.tags || [];
  
  // Simulate eye tracking data - in a real implementation, this would come from actual eye tracking analysis
  const eyeTrackingZones = [
    { id: 'zone-1', x: 20, y: 15, intensity: 95, label: 'Headline Principal', atom: detectedAtoms[0] },
    { id: 'zone-2', x: 60, y: 45, intensity: 75, label: 'Imagem Central', atom: detectedAtoms[1] },
    { id: 'zone-3', x: 40, y: 70, intensity: 60, label: 'Call-to-Action', atom: detectedAtoms[2] },
    { id: 'zone-4', x: 75, y: 25, intensity: 45, label: 'Logo/Marca', atom: detectedAtoms[3] },
    { id: 'zone-5', x: 15, y: 80, intensity: 30, label: 'Texto Secundário', atom: detectedAtoms[4] },
  ].filter(zone => zone.atom); // Only show zones with corresponding atoms

  const getIntensityColor = (intensity: number) => {
    if (intensity >= 80) return 'rgba(239, 68, 68, 0.6)'; // red-500
    if (intensity >= 60) return 'rgba(249, 115, 22, 0.6)'; // orange-500
    if (intensity >= 40) return 'rgba(234, 179, 8, 0.6)'; // yellow-500
    return 'rgba(34, 197, 94, 0.6)'; // green-500
  };

  const getIntensityLabel = (intensity: number) => {
    if (intensity >= 80) return 'Atenção Muito Alta';
    if (intensity >= 60) return 'Atenção Alta';
    if (intensity >= 40) return 'Atenção Média';
    return 'Atenção Baixa';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Target className="h-6 w-6 text-primary" />
            Mapping de Átomos & Eye Tracking
          </DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Left: Eye Tracking Visual */}
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Eye className="h-4 w-4" />
                Análise de Eye Tracking
              </h3>
              <p className="text-xs text-muted-foreground">
                Zonas de atenção visual - quanto mais vermelho, maior a atenção
              </p>
            </div>

            <div className="relative aspect-square bg-gradient-to-br from-background to-muted rounded-lg overflow-hidden border-2 border-border">
              {/* Background image */}
              {creative.file_type.startsWith('image') && (
                <img
                  src={creative.file_url}
                  alt={creative.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-40"
                />
              )}
              
              {/* Eye tracking heat zones */}
              {eyeTrackingZones.map((zone) => {
                const size = zone.intensity * 0.8; // Size based on intensity
                return (
                  <div
                    key={zone.id}
                    className="absolute transition-all duration-300 cursor-pointer"
                    style={{
                      left: `${zone.x}%`,
                      top: `${zone.y}%`,
                      width: `${size}px`,
                      height: `${size}px`,
                      transform: 'translate(-50%, -50%)',
                      opacity: hoveredAtom === zone.atom ? 1 : 0.7,
                    }}
                    onMouseEnter={() => setHoveredAtom(zone.atom)}
                    onMouseLeave={() => setHoveredAtom(null)}
                  >
                    {/* Pulsing circle */}
                    <div
                      className="absolute inset-0 rounded-full animate-pulse"
                      style={{
                        backgroundColor: getIntensityColor(zone.intensity),
                        filter: 'blur(20px)',
                      }}
                    />
                    {/* Center dot */}
                    <div
                      className="absolute inset-0 rounded-full flex items-center justify-center"
                      style={{
                        backgroundColor: getIntensityColor(zone.intensity),
                      }}
                    >
                      <span className="text-white text-xs font-bold">
                        {zone.intensity}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="space-y-2 bg-muted/50 p-3 rounded-lg">
              <p className="text-xs font-semibold text-foreground">Legenda de Intensidade:</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: 'rgba(239, 68, 68, 0.8)' }} />
                  <span className="text-xs">80%+ (Muito Alta)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: 'rgba(249, 115, 22, 0.8)' }} />
                  <span className="text-xs">60-79% (Alta)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: 'rgba(234, 179, 8, 0.8)' }} />
                  <span className="text-xs">40-59% (Média)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: 'rgba(34, 197, 94, 0.8)' }} />
                  <span className="text-xs">0-39% (Baixa)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Atoms List & Details */}
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Átomos Detectados
              </h3>
              <p className="text-xs text-muted-foreground">
                Elementos criativos identificados na sua criação
              </p>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
              {eyeTrackingZones.length > 0 ? (
                eyeTrackingZones.map((zone, idx) => (
                  <div
                    key={zone.id}
                    className={`p-4 rounded-lg border-2 transition-all duration-300 cursor-pointer ${
                      hoveredAtom === zone.atom
                        ? 'border-primary bg-primary/5 shadow-glow'
                        : 'border-border bg-card hover:border-primary/50'
                    }`}
                    onMouseEnter={() => setHoveredAtom(zone.atom)}
                    onMouseLeave={() => setHoveredAtom(null)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-primary">#{idx + 1}</span>
                        <Badge variant="outline">{zone.label}</Badge>
                      </div>
                      <Badge 
                        variant="default" 
                        className="text-xs"
                        style={{
                          backgroundColor: getIntensityColor(zone.intensity).replace('0.6', '0.9'),
                        }}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        {zone.intensity}%
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">Átomo:</span>
                        <Badge variant="secondary" className="text-xs">
                          {zone.atom}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground">Nível de Atenção:</span>
                        <p className="text-sm font-medium">{getIntensityLabel(zone.intensity)}</p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground">Descrição:</span>
                        <p className="text-sm text-foreground/80 leading-relaxed">
                          {zone.intensity >= 80
                            ? `Este elemento capta a atenção imediatamente. É um dos pontos focais principais da criação e provavelmente será o primeiro elemento visto pelo público.`
                            : zone.intensity >= 60
                            ? `Este elemento tem boa visibilidade e provavelmente será notado rapidamente após os elementos principais.`
                            : zone.intensity >= 40
                            ? `Este elemento tem visibilidade média. Pode ser percebido após uma análise mais atenta da criação.`
                            : `Este elemento tem baixa prioridade visual. Pode passar despercebido em uma primeira análise rápida.`}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">
                    Nenhum átomo detectado para esta criação.
                  </p>
                  <p className="text-xs mt-2">
                    Faça uma análise IA para detectar os átomos automaticamente.
                  </p>
                </div>
              )}
            </div>

            <Separator />

            {/* Summary */}
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <h4 className="font-semibold text-sm flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                Resumo da Análise
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {eyeTrackingZones.length > 0
                  ? `Esta criação possui ${eyeTrackingZones.length} átomos identificados com diferentes níveis de atenção visual. 
                     O elemento "${eyeTrackingZones[0]?.label}" tem a maior prioridade de atenção (${eyeTrackingZones[0]?.intensity}%), 
                     enquanto "${eyeTrackingZones[eyeTrackingZones.length - 1]?.label}" tem a menor (${eyeTrackingZones[eyeTrackingZones.length - 1]?.intensity}%).`
                  : 'Análise de átomos não disponível para esta criação.'}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
