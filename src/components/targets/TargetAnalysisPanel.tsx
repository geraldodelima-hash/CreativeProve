import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  User, 
  MapPin, 
  Heart, 
  TrendingUp, 
  Target as TargetIcon,
  Sparkles,
  Brain
} from 'lucide-react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';

interface TargetAnalysisPanelProps {
  target: any;
  matches?: any[];
}

export function TargetAnalysisPanel({ target, matches = [] }: TargetAnalysisPanelProps) {
  const emotionalData = target.emotional_profile?.emotions ? [
    { emotion: 'Alegria', value: target.emotional_profile.emotions.joy || 0 },
    { emotion: 'Confiança', value: target.emotional_profile.emotions.trust || 0 },
    { emotion: 'Desejo', value: target.emotional_profile.emotions.desire || 0 },
    { emotion: 'Pertencimento', value: target.emotional_profile.emotions.belonging || 0 },
    { emotion: 'Curiosidade', value: target.emotional_profile.emotions.curiosity || 0 },
  ] : [];

  const mediaChannels = target.media_consumption?.channels || [];
  
  const averageMatch = matches.length > 0
    ? Math.round(matches.reduce((sum, m) => sum + (m.emotional_match || 0), 0) / matches.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Personality Profile Feature Card */}
      {target.personalityProfile && (
        <Card className={`p-6 bg-gradient-to-br ${target.personalityProfile.color} border-2 border-primary/20`}>
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-20 h-20 rounded-2xl bg-background/80 backdrop-blur-sm flex items-center justify-center text-4xl shadow-lg">
              {target.personalityProfile.emoji}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="h-5 w-5 text-primary" />
                <h3 className="text-xl font-bold">{target.personalityProfile.name}</h3>
              </div>
              <p className="text-base text-foreground/80 font-medium mb-3">
                {target.personalityProfile.description}
              </p>
              <Badge variant="secondary" className="text-sm">
                <Sparkles className="h-3 w-3 mr-1" />
                Perfil de Personalidade
              </Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Identity Section */}
      <Card className="p-6 bg-gradient-to-br from-primary/5 to-background">
        <div className="flex items-start gap-4 mb-4">
          <div className="p-3 bg-primary/10 rounded-lg">
            <User className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold mb-2">Identidade da Persona</h3>
            {target.ai_summary && (
              <p className="text-muted-foreground leading-relaxed mb-4">
                {target.ai_summary}
              </p>
            )}
          </div>
        </div>

        {target.demographics && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {target.demographics.age_range && (
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{target.demographics.age_range}</span>
              </div>
            )}
            {target.demographics.location && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{target.demographics.location}</span>
              </div>
            )}
            {target.demographics.lifestyle && (
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{target.demographics.lifestyle}</span>
              </div>
            )}
          </div>
        )}

        {target.archetypes && target.archetypes.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {target.archetypes.map((archetype: string, i: number) => (
              <Badge key={i} variant="secondary" className="gap-1">
                <Sparkles className="h-3 w-3" />
                {archetype}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Media Consumption */}
      {mediaChannels.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Consumo de Mídia
          </h3>
          
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={mediaChannels} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis type="number" domain={[0, 100]} />
              <YAxis dataKey="name" type="category" width={80} />
              <Tooltip />
              <Bar dataKey="score" radius={[0, 8, 8, 0]}>
                {mediaChannels.map((entry: any, index: number) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      entry.score >= 70 ? '#22c55e' :
                      entry.score >= 40 ? '#eab308' :
                      '#ef4444'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {target.media_consumption?.opportunities && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Oportunidades:</p>
              {target.media_consumption.opportunities.map((opp: string, i: number) => (
                <p key={i} className="text-sm pl-4 border-l-2 border-primary/50">
                  {opp}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Emotional Profile */}
      {emotionalData.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Heart className="h-5 w-5 text-primary" />
            Perfil Emocional
          </h3>
          
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={emotionalData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="emotion" />
              <Radar
                name="Intensidade"
                dataKey="value"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0.5}
              />
            </RadarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Creative Matching */}
      <Card className="p-6 bg-gradient-to-br from-green-500/5 to-background">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <TargetIcon className="h-5 w-5 text-green-500" />
            Matching Criativo
          </h3>
          <div className="text-right">
            <div className="text-3xl font-bold text-green-500">{averageMatch}%</div>
            <p className="text-xs text-muted-foreground">Alinhamento médio</p>
          </div>
        </div>
        
        <Progress value={averageMatch} className="h-3 mb-4" />
        
        <p className="text-sm text-muted-foreground leading-relaxed">
          {averageMatch >= 80 && 'Excelente alinhamento emocional com suas criações atuais. Continue com abordagem similar.'}
          {averageMatch >= 60 && averageMatch < 80 && 'Bom alinhamento com potencial de melhoria. Considere ajustes emocionais pontuais.'}
          {averageMatch < 60 && 'Oportunidade de otimização significativa. Revise o tom e arquétipos das criações.'}
        </p>
      </Card>
    </div>
  );
}
