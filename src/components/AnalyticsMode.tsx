import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { TrendingDown, Target, AlertTriangle, Lightbulb, BarChart3, Sparkles, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AnalyticsModeProps {
  selectedFolderIds: Set<string>;
}

interface Creative {
  id: string;
  title: string;
  overall_score: number;
  score_breakdown: any;
  recommendations: string[];
  suggested_targets: Array<{
    target_name: string;
    affinity_score: number;
  }>;
  folder_id: string | null;
  suggested_platforms: string[];
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--accent))', 'hsl(var(--muted))'];

export function AnalyticsMode({ selectedFolderIds }: AnalyticsModeProps) {
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [showAiSummary, setShowAiSummary] = useState(false);

  useEffect(() => {
    loadAnalytics();
  }, [selectedFolderIds]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('creatives')
        .select('*')
        .not('overall_score', 'is', null);

      const { data, error } = await query;

      if (error) throw error;
      
      // Filter by folders if selected
      const filteredData = selectedFolderIds.size > 0
        ? (data || []).filter(c => selectedFolderIds.has(c.folder_id || ''))
        : (data || []);
      
      // Cast suggested_targets to correct type
      const typedCreatives = filteredData.map(c => ({
        ...c,
        suggested_targets: c.suggested_targets as Array<{
          target_name: string;
          affinity_score: number;
        }> | null
      }));
      
      setCreatives(typedCreatives);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateAISummary = async () => {
    if (creatives.length === 0) return;
    
    if (showAiSummary && aiSummary) {
      setShowAiSummary(false);
      return;
    }
    
    if (aiSummary && !showAiSummary) {
      setShowAiSummary(true);
      return;
    }
    
    setGeneratingSummary(true);
    try {
      // Calculate average target matching score
      const creativesWithTargets = creatives.filter(c => c.suggested_targets && c.suggested_targets.length > 0);
      const avgTargetMatch = creativesWithTargets.length > 0
        ? Math.round(
            creativesWithTargets.reduce((sum, c) => {
              const avgAffinity = c.suggested_targets.reduce((s, t) => s + (t.affinity_score || 0), 0) / c.suggested_targets.length;
              return sum + avgAffinity;
            }, 0) / creativesWithTargets.length
          )
        : 0;

      const summaryData = {
        total_creatives: creatives.length,
        avg_score: Math.round(creatives.reduce((sum, c) => sum + c.overall_score, 0) / creatives.length),
        top_recommendations: topRecommendations.map(r => r.category),
        creatives_to_fix: creativesToFix.length,
        top_targets: topTargets.map(t => t.name),
        top_best_practices: topBestPractices.map(bp => bp.category),
        avg_target_match: avgTargetMatch,
      };

      const { data, error } = await supabase.functions.invoke('generate-analytics-summary', {
        body: { analytics: summaryData, creatives: creatives.slice(0, 10) }
      });

      if (error) throw error;
      setAiSummary(data.summary);
      setShowAiSummary(true);
    } catch (error) {
      console.error('Error generating summary:', error);
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Creatives needing attention (score < 60)
  const creativesToFix = creatives
    .filter(c => c.overall_score < 60)
    .sort((a, b) => a.overall_score - b.overall_score)
    .slice(0, 10);

  // Most common recommendation categories
  const recommendationCategories = creatives.reduce((acc, creative) => {
    creative.recommendations?.forEach(rec => {
      // Extract category keywords
      const keywords = ['CTA', 'visual', 'brand', 'message', 'target', 'platform', 'engagement', 'attention'];
      keywords.forEach(keyword => {
        if (rec.toLowerCase().includes(keyword.toLowerCase())) {
          acc[keyword] = (acc[keyword] || 0) + 1;
        }
      });
    });
    return acc;
  }, {} as Record<string, number>);

  const topRecommendations = Object.entries(recommendationCategories)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6)
    .map(([category, count]) => ({ category, count }));

  // Most common best practices
  const bestPracticesCategories = creatives.reduce((acc, creative) => {
    const breakdownKeys = ['attention_retention', 'clear_cta', 'brand_consistency', 'visual_hierarchy', 'mobile_optimization', 'accessibility'];
    if (creative.score_breakdown) {
      breakdownKeys.forEach(key => {
        if (creative.score_breakdown[key]?.score > 70) {
          acc[key] = (acc[key] || 0) + 1;
        }
      });
    }
    return acc;
  }, {} as Record<string, number>);

  const topBestPractices = Object.entries(bestPracticesCategories)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6)
    .map(([category, count]) => ({ 
      category: category.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
      count 
    }));

  // Target distribution
  const targetDistribution = creatives.reduce((acc, creative) => {
    creative.suggested_targets?.forEach(target => {
      acc[target.target_name] = (acc[target.target_name] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const topTargets = Object.entries(targetDistribution)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([name, value]) => ({ name, value }));

  // Platform distribution
  const platformDistribution = creatives.reduce((acc, creative) => {
    creative.suggested_platforms?.forEach(platform => {
      acc[platform] = (acc[platform] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const platformData = Object.entries(platformDistribution)
    .map(([name, value]) => ({ name, value }));
  
  // Average scores by dimension from score_breakdown
  const avgScores = creatives.reduce((acc, creative) => {
    if (creative.score_breakdown) {
      Object.entries(creative.score_breakdown).forEach(([key, value]: [string, any]) => {
        if (value && typeof value === 'object' && 'score' in value) {
          if (!acc[key]) acc[key] = { total: 0, count: 0 };
          acc[key].total += value.score || 0;
          acc[key].count += 1;
        }
      });
    }
    return acc;
  }, {} as Record<string, { total: number; count: number }>);

  const dimensionData = Object.entries(avgScores)
    .map(([key, data]) => ({
      name: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      value: Math.round(data.total / data.count)
    }))
    .slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-primary" />
          <div>
            <h2 className="text-3xl font-bold">Modo Analítico</h2>
            <p className="text-muted-foreground">
              Insights globais sobre {creatives.length} criativos
              {selectedFolderIds.size > 0 && ` em ${selectedFolderIds.size} pasta(s)`}
            </p>
          </div>
        </div>
        <Button onClick={generateAISummary} disabled={generatingSummary || creatives.length === 0}>
          {generatingSummary ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Gerando resumo...
            </>
          ) : showAiSummary ? (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Ocultar Resumo IA
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Resumo IA
            </>
          )}
        </Button>
      </div>

      {/* AI Summary */}
      {showAiSummary && aiSummary && (
        <Card className="p-8 mb-6 bg-gradient-to-br from-primary/10 via-primary/5 to-background border-2 border-primary/30 shadow-lg">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-full bg-primary/20 flex-shrink-0">
              <Sparkles className="w-7 h-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="text-2xl font-bold mb-6 text-primary flex items-center gap-2">
                Resumo Inteligente
                <span className="text-xs font-normal text-muted-foreground bg-primary/10 px-2 py-1 rounded-full">
                  Gerado por IA
                </span>
              </h3>
              <div className="space-y-4">
                <div className="prose prose-lg max-w-none text-foreground whitespace-pre-wrap">
                  {aiSummary}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-gradient-to-br from-red-500/10 to-red-500/5 border-red-500/20">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-8 h-8 text-red-500" />
            <div>
              <p className="text-sm text-muted-foreground">Necessitam Atenção</p>
              <p className="text-2xl font-bold text-red-500">{creativesToFix.length}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <div className="flex items-center gap-3">
            <Target className="w-8 h-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Targets Analisados</p>
              <p className="text-2xl font-bold">{Object.keys(targetDistribution).length}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-green-500/10 to-green-500/5 border-green-500/20">
          <div className="flex items-center gap-3">
            <Lightbulb className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-sm text-muted-foreground">Score Médio</p>
              <p className="text-2xl font-bold text-green-500">
                {Math.round(creatives.reduce((sum, c) => sum + c.overall_score, 0) / creatives.length || 0)}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-blue-500/10 to-blue-500/5 border-blue-500/20">
          <div className="flex items-center gap-3">
            <Lightbulb className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-sm text-muted-foreground">Recomendações</p>
              <p className="text-2xl font-bold text-blue-500">{topRecommendations.length}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Creatives to Fix */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingDown className="w-5 h-5 text-red-500" />
            <h3 className="text-xl font-semibold">Criativos para Corrigir</h3>
          </div>
          <ScrollArea className="h-[400px]">
            <div className="space-y-3">
              {creativesToFix.map((creative) => (
                <div key={creative.id} className="p-4 rounded-lg bg-muted/50 border border-border hover:border-red-500/50 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold text-sm">{creative.title}</p>
                    <span className="text-xl font-bold text-red-500">{Math.round(creative.overall_score)}</span>
                  </div>
                  {creative.suggested_targets && creative.suggested_targets.length > 0 && (
                    <div className="flex gap-2 text-xs text-muted-foreground mb-2">
                      <span>Target: {creative.suggested_targets[0].target_name}</span>
                    </div>
                  )}
                  {creative.recommendations && creative.recommendations.length > 0 && (
                    <div className="mt-2">
                      <span className="text-xs px-2 py-1 rounded bg-red-500/10 text-red-500">
                        {creative.recommendations[0].substring(0, 50)}...
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>

        {/* Recommendation Categories */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-semibold">Categorias de Melhoria Frequentes</h3>
          </div>
          {topRecommendations.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={topRecommendations}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="category" 
                  stroke="hsl(var(--foreground))"
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis 
                  stroke="hsl(var(--foreground))"
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhuma recomendação disponível</p>
          )}
        </Card>

        {/* Best Practices */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-green-500" />
            <h3 className="text-xl font-semibold">Best Practices Mais Comuns</h3>
          </div>
          {topBestPractices.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={topBestPractices}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="category" 
                  stroke="hsl(var(--foreground))"
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis 
                  stroke="hsl(var(--foreground))"
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--chart-2))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhuma best practice identificada</p>
          )}
        </Card>

        {/* Target Distribution */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-semibold">Targets Mais Representados</h3>
          </div>
          {topTargets.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie
                  data={topTargets}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }: any) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {topTargets.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhum target associado</p>
          )}
        </Card>

        {/* Platform Distribution */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-semibold">Distribuição por Plataforma</h3>
          </div>
          {platformData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie
                  data={platformData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }: any) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {platformData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhuma plataforma sugerida</p>
          )}
        </Card>

        {/* Score Dimensions */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-semibold">Performance Média por Dimensão</h3>
          </div>
          {dimensionData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={dimensionData} layout="horizontal">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  type="number" 
                  domain={[0, 100]} 
                  stroke="hsl(var(--foreground))"
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  stroke="hsl(var(--foreground))" 
                  width={180}
                  tick={{ fontSize: 14, fill: 'hsl(var(--foreground))' }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhuma dimensão de score disponível</p>
          )}
        </Card>
      </div>
    </div>
  );
}
