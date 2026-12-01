import { useState } from 'react';
import { motion } from 'framer-motion';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Heatmap } from './Heatmap';
import { EyeTrackingAtom } from '@/hooks/useEyeTrackingCache';

interface ZoomableHeatmapProps {
  atoms: EyeTrackingAtom[];
  imageUrl: string;
}

export const ZoomableHeatmap = ({ atoms, imageUrl }: ZoomableHeatmapProps) => {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showLabels, setShowLabels] = useState(atoms.length <= 10);

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.25, 3));
    // Auto-show labels when zooming in beyond 150%
    if (scale + 0.25 >= 1.5) {
      setShowLabels(true);
    }
  };

  const handleZoomOut = () => {
    const newScale = Math.max(scale - 0.25, 1);
    setScale(newScale);
    // Hide labels when zooming out below 150% if many atoms
    if (newScale < 1.5 && atoms.length > 10) {
      setShowLabels(false);
    }
  };

  const handleReset = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setShowLabels(atoms.length <= 10);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && scale > 1) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const newScale = Math.max(1, Math.min(3, scale + delta));
    setScale(newScale);
    
    // Auto-show labels when zooming in beyond 150%
    if (newScale >= 1.5) {
      setShowLabels(true);
    } else if (newScale < 1.5 && atoms.length > 10) {
      setShowLabels(false);
    }
  };

  const handleDoubleClick = () => {
    if (scale === 1) {
      setScale(2);
      setShowLabels(true);
    } else {
      handleReset();
    }
  };

  return (
    <div className="relative w-full h-full">
      {/* Zoom Controls */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
        <div className="glass-card p-2 space-y-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={handleZoomIn}
            disabled={scale >= 3}
            className="w-full"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleZoomOut}
            disabled={scale <= 1}
            className="w-full"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleReset}
            disabled={scale === 1 && position.x === 0 && position.y === 0}
            className="w-full"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
        
        {/* Zoom Level Indicator */}
        <div className="glass-card px-3 py-1.5 text-xs font-medium text-foreground text-center">
          {Math.round(scale * 100)}%
        </div>
      </div>

      {/* Labels Toggle (only show when there are many atoms) */}
      {atoms.length > 10 && (
        <div className="absolute top-4 right-4 z-10">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowLabels(!showLabels)}
            className="glass-card"
          >
            {showLabels ? 'Masquer' : 'Afficher'} labels
          </Button>
        </div>
      )}

      {/* Zoomable Container */}
      <div 
        className="w-full h-full overflow-hidden relative"
        style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      >
        <motion.div
          animate={{
            scale,
            x: position.x,
            y: position.y
          }}
          transition={{
            type: "tween",
            duration: 0.2,
            ease: "easeOut"
          }}
          className="origin-center w-full h-full flex items-center justify-center"
        >
          <Heatmap 
            atoms={atoms} 
            imageUrl={imageUrl} 
            showLabels={showLabels}
            hideBadge={true}
          />
        </motion.div>
      </div>

      {/* Instructions */}
      {scale === 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
          <div className="glass-card px-4 py-2 text-xs text-muted-foreground">
            Double-clic pour zoomer • Molette pour zoom • Glisser pour déplacer
          </div>
        </div>
      )}
    </div>
  );
};
