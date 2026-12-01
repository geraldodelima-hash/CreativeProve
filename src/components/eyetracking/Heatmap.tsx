import { EyeTrackingAtom } from '@/hooks/useEyeTrackingCache';
import { ImageWithOverlay } from './ImageWithOverlay';

interface HeatmapProps {
  atoms: EyeTrackingAtom[];
  imageUrl: string;
  showLabels?: boolean;
  hideBadge?: boolean;
  highlightedAtomId?: string | null;
  selectedAtomId?: string | null;
}

export const Heatmap = ({ atoms, imageUrl, showLabels = true, hideBadge = false, highlightedAtomId, selectedAtomId }: HeatmapProps) => {
  const shouldShowLabels = showLabels;

  console.log('🔥 Heatmap render:', { 
    atomsLength: atoms?.length, 
    imageUrl: imageUrl?.substring(0, 50) 
  });

  if (!atoms || atoms.length === 0) {
    return (
      <div className="text-center text-muted-foreground p-8">
        Aucun atome détecté
      </div>
    );
  }
  
  // Detect coordinate scale: 0-100 (percentage) or 0-1000 (pixels on 1000x1000)
  const maxX = Math.max(...atoms.map(a => a.x));
  const maxY = Math.max(...atoms.map(a => a.y));
  const scale = (maxX > 100 || maxY > 100) ? 1000 : 100;
  
  console.log('🔥 Heatmap scale detection:', { maxX, maxY, scale });

  return (
    <ImageWithOverlay imageUrl={imageUrl}>
      {({ width, height }) => (
        <>
          {/* Heatmap Overlay */}
          <svg 
            style={{ width, height }}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id="heatGradient">
                <stop offset="0%" stopColor="rgb(147, 51, 234)" stopOpacity="0.6" />
                <stop offset="30%" stopColor="rgb(59, 130, 246)" stopOpacity="0.4" />
                <stop offset="70%" stopColor="rgb(14, 165, 233)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </radialGradient>
            </defs>
            
            {atoms.map((atom, index) => {
              const baseRadius = atoms.length > 10 ? 40 : 80;
              const radius = (atom.intensity / 100) * baseRadius;
              const isSelected = selectedAtomId === atom.id;
              const isHighlighted = highlightedAtomId === atom.id;
              const cx = (atom.x / scale) * width;
              const cy = (atom.y / scale) * height;
              
              return (
                <g
                  key={atom.id}
                  opacity={isSelected || isHighlighted ? 1 : 0.7}
                  transform={isSelected ? `scale(1.2)` : isHighlighted ? `scale(1.1)` : undefined}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                >
                  {/* Heatmap circle */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="url(#heatGradient)"
                    className="mix-blend-screen"
                    opacity={isSelected ? 1 : isHighlighted ? 0.9 : 0.7}
                  />
                  
                  {/* Focus point */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 12 : atoms.length > 10 ? 5 : 8}
                    fill={isSelected ? "rgb(255, 215, 0)" : "rgb(236, 72, 153)"}
                    stroke="white"
                    strokeWidth={isSelected ? 3 : atoms.length > 10 ? 1.5 : 2}
                  />
                  
                  {/* Reading sequence number */}
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={atoms.length > 10 ? "text-[10px] font-bold fill-white" : "text-xs font-bold fill-white"}
                  >
                    {index + 1}
                  </text>
                </g>
              );
            })}
          </svg>
          
          {/* Labels */}
          {shouldShowLabels && (
            <div className="absolute inset-0">
              {atoms.map((atom) => (
                <div
                  key={`label-${atom.id}`}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${(atom.x / scale) * 100}%`,
                    top: `${(atom.y / scale) * 100}%`,
                    transform: 'translate(-50%, -120%)'
                  }}
                >
                  <div className="glass-card px-2 py-0.5 text-[10px] font-medium text-white whitespace-nowrap max-w-[120px] truncate">
                    {atom.specificName}
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Info badge for high-density heatmaps */}
          {atoms.length > 10 && !hideBadge && !shouldShowLabels && (
            <div className="absolute top-2 right-2 glass-card px-3 py-1.5 text-xs text-foreground pointer-events-auto">
              {atoms.length} atomes détectés
            </div>
          )}
        </>
      )}
    </ImageWithOverlay>
  );
};
