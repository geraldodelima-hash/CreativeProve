import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ViewAnalysisButtonProps {
  onClick: () => void;
  disabled?: boolean;
  isAnalyzing?: boolean;
  hasEyeTracking?: boolean;
  hasCRSPlus?: boolean;
  className?: string;
}

export function ViewAnalysisButton({ 
  onClick, 
  disabled, 
  isAnalyzing, 
  hasEyeTracking,
  hasCRSPlus,
  className 
}: ViewAnalysisButtonProps) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled || isAnalyzing}
      className={cn(
        "relative bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800",
        "text-white font-semibold shadow-lg hover:shadow-xl",
        "transition-all duration-300 group",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
    >
      {isAnalyzing ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Analisando...
        </>
      ) : (
        <>
          <Eye className="h-4 w-4 mr-2 group-hover:scale-110 transition-transform" />
          Ver Análise
          {hasEyeTracking && (
            <Badge variant="secondary" className="ml-2 bg-white/20 text-white text-xs">
              <Sparkles className="h-3 w-3 mr-1" />
              Eye Tracking
            </Badge>
          )}
          {hasCRSPlus && (
            <Badge variant="secondary" className="ml-2 bg-white/20 text-white text-xs">
              CRS+ v13.1
            </Badge>
          )}
        </>
      )}
    </Button>
  );
}
