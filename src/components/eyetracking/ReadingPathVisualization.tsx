import { EyeTrackingAtom } from '@/hooks/useEyeTrackingCache';

interface ReadingPathProps {
  atoms: EyeTrackingAtom[];
  readingSequence: string[];
  containerWidth: number;
  containerHeight: number;
}

export const ReadingPathVisualization = ({ atoms, readingSequence, containerWidth, containerHeight }: ReadingPathProps) => {
  const orderedAtoms = readingSequence
    .map(id => atoms.find(atom => atom.id === id))
    .filter(Boolean) as EyeTrackingAtom[];

  if (orderedAtoms.length === 0 || containerWidth === 0) {
    return null;
  }

  // Detect coordinate scale: 0-100 (percentage) or 0-1000 (pixels on 1000x1000)
  const maxX = Math.max(...orderedAtoms.map(a => a.x));
  const maxY = Math.max(...orderedAtoms.map(a => a.y));
  const scale = (maxX > 100 || maxY > 100) ? 1000 : 100;

  return (
    <svg 
      className="pointer-events-none"
      style={{ width: containerWidth, height: containerHeight }}
      viewBox={`0 0 ${containerWidth} ${containerHeight}`}
      preserveAspectRatio="none"
    >
      <defs>
        <marker
          id="arrowhead-path"
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="3"
          orient="auto"
        >
          <polygon
            points="0 0, 10 3, 0 6"
            fill="rgb(236, 72, 153)"
          />
        </marker>
        
        <linearGradient id="pathGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgb(147, 51, 234)" />
          <stop offset="50%" stopColor="rgb(59, 130, 246)" />
          <stop offset="100%" stopColor="rgb(236, 72, 153)" />
        </linearGradient>
      </defs>

      {/* Draw paths between atoms */}
      {orderedAtoms.map((atom, index) => {
        if (index === orderedAtoms.length - 1) return null;
        const nextAtom = orderedAtoms[index + 1];
        
        const x1 = (atom.x / scale) * containerWidth;
        const y1 = (atom.y / scale) * containerHeight;
        const x2 = (nextAtom.x / scale) * containerWidth;
        const y2 = (nextAtom.y / scale) * containerHeight;
        
        const dx = x2 - x1;
        const dy = y2 - y1;
        const pathLength = Math.sqrt(dx * dx + dy * dy);
        
        if (pathLength < 1) return null;

        return (
          <line
            key={`path-${atom.id}-${nextAtom.id}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="url(#pathGradient)"
            strokeWidth="3"
            strokeLinecap="round"
            markerEnd="url(#arrowhead-path)"
          />
        );
      })}

      {/* Draw numbered circles at each point */}
      {orderedAtoms.map((atom, index) => {
        const cx = (atom.x / scale) * containerWidth;
        const cy = (atom.y / scale) * containerHeight;
        
        return (
          <g key={`point-${atom.id}`}>
            <circle
              cx={cx}
              cy={cy}
              r="20"
              fill="rgb(236, 72, 153)"
              stroke="white"
              strokeWidth="3"
            />
            <text
              x={cx}
              y={cy}
              textAnchor="middle"
              dominantBaseline="middle"
              className="text-sm font-bold fill-white"
            >
              {index + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
