import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, TrendingUp, Zap } from "lucide-react";
import type { CampaignObjective } from "@/lib/adaptiveScoringV9";

interface CampaignObjectiveCardProps {
  objective: CampaignObjective;
  confidence: number;
  scores: {
    attention: number;
    clarity: number;
    emotion: number;
    coherence: number;
    impact: number;
  };
}

const OBJECTIVE_CONFIG: Record<CampaignObjective, {
  label: string;
  icon: typeof Target;
  color: string;
  bgColor: string;
  description: string;
}> = {
  awareness: {
    label: 'Notoriedade',
    icon: Target,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10 border-blue-500/20',
    description: 'Foco em impacto visual e memorização',
  },
  conversion: {
    label: 'Conversão',
    icon: TrendingUp,
    color: 'text-green-500',
    bgColor: 'bg-green-500/10 border-green-500/20',
    description: 'Foco em clareza e ação imediata',
  },
  brandformance: {
    label: 'Brandformance',
    icon: Zap,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10 border-purple-500/20',
    description: 'Equilíbrio entre emoção e eficácia',
  },
};

export function CampaignObjectiveCard({ objective, confidence, scores }: CampaignObjectiveCardProps) {
  const config = OBJECTIVE_CONFIG[objective];
  const Icon = config.icon;

  return (
    <Card className={`${config.bgColor} border-2`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className={`h-5 w-5 ${config.color}`} />
          <span>Tipo de Campanha</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge className={`${config.color} font-semibold`} variant="outline">
              {config.label}
            </Badge>
            <span className="text-sm text-muted-foreground">
              Confiança: {confidence}%
            </span>
          </div>
          <Progress value={confidence} className="h-2" />
          <p className="text-xs text-muted-foreground mt-1">
            {config.description}
          </p>
        </div>

        <div className="space-y-3 pt-4 border-t border-border">
          <h4 className="text-sm font-semibold">Pontuação por Dimensão</h4>
          
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Atenção</span>
              <span className="text-sm font-medium">{scores.attention}/100</span>
            </div>
            <Progress value={scores.attention} className="h-1.5" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Clareza</span>
              <span className="text-sm font-medium">{scores.clarity}/100</span>
            </div>
            <Progress value={scores.clarity} className="h-1.5" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Emoção</span>
              <span className="text-sm font-medium">{scores.emotion}/100</span>
            </div>
            <Progress value={scores.emotion} className="h-1.5" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Coerência</span>
              <span className="text-sm font-medium">{scores.coherence}/100</span>
            </div>
            <Progress value={scores.coherence} className="h-1.5" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Impacto</span>
              <span className="text-sm font-medium">{scores.impact}/100</span>
            </div>
            <Progress value={scores.impact} className="h-1.5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
