import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { EyeTrackingModern } from './eyetracking/EyeTrackingModern';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  tags?: string[];
}

interface EyeTrackingModalProps {
  creative: Creative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EyeTrackingModal({ creative, open, onOpenChange }: EyeTrackingModalProps) {
  if (!creative) return null;

  // Prevent eye-tracking modal for videos - they should use VideoAnalysisModal instead
  const isVideo = creative.file_type?.includes('video') || 
                   creative.file_url.includes('.mp4') || 
                   creative.file_url.includes('.mov') ||
                   creative.file_url.includes('youtube.com') ||
                   creative.file_url.includes('youtu.be');

  if (isVideo) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl w-[95vw] h-[90vh] p-0 gap-0 bg-background overflow-hidden flex flex-col">
        <VisuallyHidden>
          <DialogTitle>Análise Eye Tracking</DialogTitle>
          <DialogDescription>
            Análise visual da hierarquia de atenção e elementos da criação
          </DialogDescription>
        </VisuallyHidden>
        <div className="flex-1 overflow-y-auto">
          <EyeTrackingModern 
            imageUrl={creative.file_url}
            creativeId={creative.id}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}