import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EnhancedInsightsPanel } from './scoring/EnhancedInsightsPanel';
import { PlatformChecklist } from './PlatformChecklist';
import { Lightbulb, ClipboardCheck } from 'lucide-react';
import { useState } from 'react';

interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  ai_analysis?: any;
}

interface InsightsModalProps {
  creative: Creative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsightsGenerated?: () => void;
}

export function InsightsModal({ creative, open, onOpenChange, onInsightsGenerated }: InsightsModalProps) {
  const [activeTab, setActiveTab] = useState('insights');

  if (!creative) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] p-0 gap-0 bg-zinc-950 border-zinc-800 overflow-hidden flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-zinc-800 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <Lightbulb className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-white">
                Insights & Recomendações
              </DialogTitle>
              <DialogDescription className="text-sm text-zinc-500">
                Análise estratégica e sugestões de melhoria
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <div className="px-6 border-b border-zinc-800">
            <TabsList className="bg-transparent h-12 p-0 gap-4">
              <TabsTrigger 
                value="insights" 
                className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3"
              >
                <Lightbulb className="h-4 w-4 mr-2" />
                Insights
              </TabsTrigger>
              <TabsTrigger 
                value="checklist" 
                className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-3"
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Checklist
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto">
            <TabsContent value="insights" className="p-6 m-0">
              <EnhancedInsightsPanel 
                creative={creative}
                onInsightsGenerated={onInsightsGenerated}
              />
            </TabsContent>

            <TabsContent value="checklist" className="p-6 m-0">
              <PlatformChecklist 
                creative={creative}
                bestPracticesScore={creative.ai_analysis?.best_practices_score}
              />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
