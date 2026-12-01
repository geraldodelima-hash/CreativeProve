import { ScanpathPoint } from '@/hooks/useEyeTrackingCache';
import { ImageWithOverlay } from './ImageWithOverlay';

interface ScanpathVisualizationProps {
  scanpath: ScanpathPoint[];
  imageUrl: string;
  selectedPointId?: number | null;
  onPointClick?: (id: number) => void;
}

const typeColors: Record<string, string> = {
  human_face: '#ef4444',
  typography_h1: '#3b82f6',
  product_shot: '#22c55e',
  branding: '#f59e0b',
  cta_button: '#ec4899',
  background: '#6b7280',
  icon: '#8b5cf6',
  price: '#14b8a6',
  offer: '#f97316',
  other: '#64748b'
};

const typeLabels: Record<string, string> = {
  human_face: 'Rosto',
  typography_h1: 'Título',
  product_shot: 'Produto',
  branding: 'Marca',
  cta_button: 'CTA',
  background: 'Fundo',
  icon: 'Ícone',
  price: 'Preço',
  offer: 'Oferta',
  other: 'Outro'
};

export const ScanpathVisualization = ({ 
  scanpath, 
  imageUrl, 
  selectedPointId,
  onPointClick 
}: ScanpathVisualizationProps) => {
  console.log('🔍 ScanpathVisualization render:', { 
    scanpathLength: scanpath?.length, 
    imageUrl: imageUrl?.substring(0, 50),
    selectedPointId 
  });

  if (!scanpath || scanpath.length === 0) {
    return (
      <div className="text-center text-muted-foreground p-8">
        Aucun scanpath disponible
      </div>
    );
  }

  return (
    <ImageWithOverlay imageUrl={imageUrl}>
      {({ width, height }) => {
        // Detect coordinate scale: 0-100 (percentage) or 0-1000 (pixels on 1000x1000)
        const maxX = Math.max(...scanpath.map(p => p.x));
        const maxY = Math.max(...scanpath.map(p => p.y));
        const scale = (maxX > 100 || maxY > 100) ? 1000 : 100;
        
        console.log('📐 ScanpathVisualization dimensions:', { width, height, maxX, maxY, scale });
        return (
          <>
            {/* Scanpath Overlay */}
            <svg 
              style={{ width, height }}
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
            >
              <defs>
                <marker
                  id="arrowhead-scanpath"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="rgba(255,255,255,0.8)" />
                </marker>
              </defs>
              
              {/* Connection lines with arrows */}
              {scanpath.map((point, index) => {
                if (index === 0) return null;
                const prevPoint = scanpath[index - 1];
                
                return (
                  <line
                    key={`line-${point.id}`}
                    x1={(prevPoint.x / scale) * width}
                    y1={(prevPoint.y / scale) * height}
                    x2={(point.x / scale) * width}
                    y2={(point.y / scale) * height}
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="2"
                    strokeDasharray="5,5"
                    markerEnd="url(#arrowhead-scanpath)"
                  />
                );
              })}
              
              {/* Fixation points */}
              {scanpath.map((point) => {
                const color = typeColors[point.type] || typeColors.other;
                const isSelected = selectedPointId === point.id;
                const cx = (point.x / scale) * width;
                const cy = (point.y / scale) * height;
                
                return (
                  <g
                    key={`point-${point.id}`}
                    style={{ cursor: onPointClick ? 'pointer' : 'default' }}
                    onClick={() => onPointClick?.(point.id)}
                    className="pointer-events-auto"
                  >
                    {/* Outer glow */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 35 : 25}
                      fill={color}
                      opacity={0.2}
                    />
                    
                    {/* Main circle */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 18 : 14}
                      fill={color}
                      stroke="white"
                      strokeWidth={isSelected ? 3 : 2}
                      opacity={0.9}
                    />
                    
                    {/* Sequence number */}
                    <text
                      x={cx}
                      y={cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="font-bold fill-white"
                      style={{ fontSize: isSelected ? '14px' : '12px' }}
                    >
                      {point.id}
                    </text>
                  </g>
                );
              })}
            </svg>
            
            {/* Legend */}
            <div className="absolute bottom-2 left-2 glass-card p-2 flex flex-wrap gap-2 max-w-[300px] pointer-events-auto">
              {Array.from(new Set(scanpath.map(p => p.type))).map(type => (
                <div key={type} className="flex items-center gap-1">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: typeColors[type] || typeColors.other }}
                  />
                  <span className="text-[10px] text-foreground/80">
                    {typeLabels[type] || type}
                  </span>
                </div>
              ))}
            </div>
            
            {/* Selected point info */}
            {selectedPointId && scanpath.find(p => p.id === selectedPointId) && (
              <div className="absolute top-2 right-2 glass-card p-3 max-w-[200px] pointer-events-auto">
                {(() => {
                  const point = scanpath.find(p => p.id === selectedPointId)!;
                  return (
                    <>
                      <div className="flex items-center gap-2 mb-1">
                        <div 
                          className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                          style={{ backgroundColor: typeColors[point.type] || typeColors.other }}
                        >
                          {point.id}
                        </div>
                        <span className="text-sm font-medium">{typeLabels[point.type]}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{point.label}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Posição: ({point.x}%, {point.y}%)
                      </p>
                    </>
                  );
                })()}
              </div>
            )}
          </>
        );
      }}
    </ImageWithOverlay>
  );
};
