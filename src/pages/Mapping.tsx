import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Image as ImageIcon, Video, Sparkles, ThumbsUp, ThumbsDown, Search, Plus, Folder, Grid3x3, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
interface Target {
  id: string;
  name: string;
  description: string;
  campaign: string;
  product: string;
  ai_summary: string;
  emotional_profile: any;
  psychographics: any;
  demographics: any;
  archetypes: any;
  media_consumption: any;
}
interface Creative {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  tags: any;
  ai_analysis: any;
  overall_score: number;
  suggested_platforms: any;
  folder_id: string;
}
interface Cluster {
  id: string;
  name: string;
  color: string;
  target_ids: string[];
}
interface SmashOrPassResult {
  verdict: 'SMASH' | 'PASS';
  score: number;
  headline: string;
  behavioral_fit: {
    score: number;
    reasoning: string;
  };
  emotional_resonance: {
    score: number;
    reasoning: string;
  };
  psychographic_alignment: {
    score: number;
    reasoning: string;
  };
  media_context_fit: {
    score: number;
    reasoning: string;
  };
  strengths: string[];
  weaknesses: string[];
  recommendation: string;
}
export default function Mapping() {
  const navigate = useNavigate();
  const [targets, setTargets] = useState<Target[]>([]);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedCreative, setDraggedCreative] = useState<Creative | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<SmashOrPassResult | null>(null);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<Target | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'creatives' | 'folders'>('creatives');

  // Clusters
  const [clusters, setClusters] = useState<Cluster[]>([{
    id: '1',
    name: 'Cluster Principal',
    color: 'from-blue-500/20 to-blue-600/10',
    target_ids: []
  }, {
    id: '2',
    name: 'Cluster Secundário',
    color: 'from-purple-500/20 to-purple-600/10',
    target_ids: []
  }]);
  const [newClusterName, setNewClusterName] = useState('');
  const [clusterDialogOpen, setClusterDialogOpen] = useState(false);
  const [draggedTarget, setDraggedTarget] = useState<Target | null>(null);
  const [dragOverClusterId, setDragOverClusterId] = useState<string | null>(null);
  useEffect(() => {
    fetchData();
  }, []);
  const fetchData = async () => {
    const [targetsRes, creativesRes, foldersRes] = await Promise.all([supabase.from('targets').select('*').order('created_at', {
      ascending: false
    }), supabase.from('creatives').select('*').order('created_at', {
      ascending: false
    }), supabase.from('folders').select('*')]);
    if (targetsRes.error || creativesRes.error || foldersRes.error) {
      toast.error('Erro ao carregar dados');
      console.error(targetsRes.error || creativesRes.error || foldersRes.error);
    } else {
      setTargets(targetsRes.data || []);
      setCreatives(creativesRes.data || []);
      setFolders(foldersRes.data || []);
    }
    setLoading(false);
  };
  const filteredCreatives = creatives.filter(creative => {
    const matchesSearch = creative.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFolder = selectedFolder === 'all' || creative.folder_id === selectedFolder;
    return matchesSearch && matchesFolder;
  });
  const handleDragStart = (creative: Creative, e: React.DragEvent) => {
    setDraggedCreative(creative);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragEnd = () => {
    setDraggedCreative(null);
  };
  const analyzeMatch = async (creative: Creative, target: Target) => {
    setSelectedTarget(target);
    setAnalyzing(true);
    setResultDialogOpen(true);
    setResult(null);
    try {
      // Always perform a new SMASH OR PASS analysis
      // This ensures we get behavioral fit, psychographic alignment, etc.
      const response = await supabase.functions.invoke('smash-or-pass', {
        body: {
          creative: creative,
          target: target
        }
      });
      if (response.error) throw response.error;
      setResult(response.data);
      toast.success(`Análise completa: ${response.data.verdict}!`);
    } catch (error) {
      console.error('Error analyzing match:', error);
      toast.error('Erro ao analisar match');
      setResultDialogOpen(false);
    } finally {
      setAnalyzing(false);
    }
  };
  const handleDropOnTarget = async (target: Target, e: React.DragEvent) => {
    e.preventDefault();
    if (!draggedCreative) return;
    await analyzeMatch(draggedCreative, target);
    setDraggedCreative(null);
  };
  const handleDropOnCreative = async (creative: Creative, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedTarget) return;
    await analyzeMatch(creative, draggedTarget);
    setDraggedTarget(null);
  };
  const handleDropOnFolder = async (folderId: string, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedTarget) return;
    const folderCreatives = creatives.filter(c => c.folder_id === folderId);
    if (folderCreatives.length === 0) {
      toast.error('Pasta sem criativos');
      setDraggedTarget(null);
      return;
    }

    // Analyze with the first creative as representative
    await analyzeMatch(folderCreatives[0], draggedTarget);
    setDraggedTarget(null);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  const addCluster = () => {
    if (!newClusterName.trim()) return;
    const colors = ['from-red-500/20 to-red-600/10', 'from-green-500/20 to-green-600/10', 'from-orange-500/20 to-orange-600/10', 'from-pink-500/20 to-pink-600/10', 'from-cyan-500/20 to-cyan-600/10'];
    const newCluster: Cluster = {
      id: Date.now().toString(),
      name: newClusterName,
      color: colors[clusters.length % colors.length],
      target_ids: []
    };
    setClusters([...clusters, newCluster]);
    setNewClusterName('');
    setClusterDialogOpen(false);
    toast.success('Cluster criado!');
  };
  const toggleTargetInCluster = (clusterId: string, targetId: string) => {
    setClusters(clusters.map(cluster => {
      if (cluster.id === clusterId) {
        const targetIds = cluster.target_ids.includes(targetId) ? cluster.target_ids.filter(id => id !== targetId) : [...cluster.target_ids, targetId];
        return {
          ...cluster,
          target_ids: targetIds
        };
      }
      return cluster;
    }));
  };

  // Target drag & drop handlers
  const handleTargetDragStart = (target: Target, e: React.DragEvent) => {
    setDraggedTarget(target);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleTargetDragEnd = () => {
    setDraggedTarget(null);
    setDragOverClusterId(null);
  };
  const handleClusterDragOver = (clusterId: string, e: React.DragEvent) => {
    if (draggedTarget || draggedCreative) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOverClusterId(clusterId);
    }
  };
  const handleClusterDragLeave = () => {
    setDragOverClusterId(null);
  };
  const handleClusterDrop = async (clusterId: string, e: React.DragEvent) => {
    e.preventDefault();

    // Handle target drop (move to cluster)
    if (draggedTarget) {
      setClusters(clusters.map(cluster => {
        const cleanedTargetIds = cluster.target_ids.filter(id => id !== draggedTarget.id);
        if (cluster.id === clusterId && !cleanedTargetIds.includes(draggedTarget.id)) {
          return {
            ...cluster,
            target_ids: [...cleanedTargetIds, draggedTarget.id]
          };
        }
        return {
          ...cluster,
          target_ids: cleanedTargetIds
        };
      }));
      setDraggedTarget(null);
      setDragOverClusterId(null);
      toast.success(`${draggedTarget.name} movido para ${clusters.find(c => c.id === clusterId)?.name}`);
      return;
    }

    // Handle creative drop (analyze cluster)
    if (draggedCreative) {
      const cluster = clusters.find(c => c.id === clusterId);
      if (!cluster || cluster.target_ids.length === 0) {
        toast.error('Cluster vazio - adicione targets primeiro');
        setDraggedCreative(null);
        setDragOverClusterId(null);
        return;
      }
      const clusterTargets = targets.filter(t => cluster.target_ids.includes(t.id));
      toast.loading(`Analisando ${clusterTargets.length} targets...`, {
        id: 'cluster-analysis'
      });
      try {
        const results = await Promise.all(clusterTargets.map(async target => {
          const response = await supabase.functions.invoke('smash-or-pass', {
            body: {
              creative: draggedCreative,
              target: target
            }
          });
          if (response.error) throw response.error;
          return {
            target,
            analysis: response.data
          };
        }));
        toast.success('Análise completa!', {
          id: 'cluster-analysis'
        });

        // Navigate to results page
        navigate('/cluster-results', {
          state: {
            creative: draggedCreative,
            clusterName: cluster.name,
            results
          }
        });
      } catch (error) {
        console.error('Error analyzing cluster:', error);
        toast.error('Erro ao analisar cluster', {
          id: 'cluster-analysis'
        });
      } finally {
        setDraggedCreative(null);
        setDragOverClusterId(null);
      }
    }
  };
  const isVideo = (fileType: string, fileUrl: string) => {
    return fileType?.includes('video') || fileUrl?.match(/\.(mp4|webm|mov)$/i);
  };
  return <Layout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Click or Skip </h1>
            <p className="text-muted-foreground mt-2">Arraste criativos sobre targets para análise CLICK OR SKIP</p>
          </div>
          <Button onClick={() => setClusterDialogOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Cluster
          </Button>
        </div>

        {loading ? <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div> : <div className="grid grid-cols-12 gap-6">
            {/* Creative Library Sidebar */}
            <div className="col-span-3">
              <Card className="sticky top-4">
                <div className="p-4 border-b space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold">Creative Library</h3>
                  </div>
                  
                  {/* View Mode Toggle */}
                  <div className="flex gap-2 p-1 bg-muted rounded-lg">
                    <Button variant={viewMode === 'creatives' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('creatives')} className="flex-1 gap-2">
                      <Grid3x3 className="h-4 w-4" />
                      Criativos
                    </Button>
                    <Button variant={viewMode === 'folders' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('folders')} className="flex-1 gap-2">
                      <FolderOpen className="h-4 w-4" />
                      Pastas
                    </Button>
                  </div>
                  
                  {/* Search */}
                  {viewMode === 'creatives' && <>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Buscar criativos..." className="pl-9" />
                      </div>
                      
                      {/* Folder Filter */}
                      <Select value={selectedFolder} onValueChange={setSelectedFolder}>
                        <SelectTrigger>
                          <SelectValue placeholder="Todas as pastas" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todas as pastas</SelectItem>
                          {folders.map(folder => <SelectItem key={folder.id} value={folder.id}>
                              {folder.name}
                            </SelectItem>)}
                        </SelectContent>
                      </Select>
                    </>}
                </div>
                
                <div className="p-3 space-y-3 max-h-[calc(100vh-20rem)] overflow-y-auto">
                  {viewMode === 'creatives' ? <>
                      {filteredCreatives.map(creative => <div key={creative.id} draggable={!draggedTarget} onDragStart={e => !draggedTarget && handleDragStart(creative, e)} onDragEnd={handleDragEnd} onDrop={e => draggedTarget && handleDropOnCreative(creative, e)} onDragOver={e => {
                  if (draggedTarget) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }
                }} className={`relative group rounded-lg overflow-hidden border transition-all ${draggedTarget ? 'border-green-500/50 ring-2 ring-green-500/50 ring-offset-2 cursor-pointer hover:ring-green-500' : 'border-border hover:border-primary cursor-move'} hover:shadow-lg`}>
                          {isVideo(creative.file_type, creative.file_url) ? <video src={creative.file_url} className="w-full aspect-video object-cover pointer-events-none" muted /> : <img src={creative.file_url} alt={creative.title} className="w-full aspect-video object-cover pointer-events-none" />}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="absolute bottom-0 left-0 right-0 p-2">
                              <p className="text-xs font-medium text-white truncate">
                                {creative.title}
                              </p>
                            </div>
                          </div>
                          <Badge variant="secondary" className="absolute top-2 right-2 text-xs gap-1">
                            {isVideo(creative.file_type, creative.file_url) ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                          </Badge>
                          {draggedTarget && <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Badge variant="default" className="bg-green-600">Analisar</Badge>
                            </div>}
                        </div>)}
                      
                      {filteredCreatives.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">
                          Nenhum criativo encontrado
                        </p>}
                    </> : <>
                      {folders.map(folder => {
                  const folderCreatives = creatives.filter(c => c.folder_id === folder.id);
                  return <div key={folder.id} onDrop={e => draggedTarget && handleDropOnFolder(folder.id, e)} onDragOver={e => {
                    if (draggedTarget) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }
                  }} className={`p-4 rounded-lg border-2 transition-all ${draggedTarget ? 'border-green-500/50 ring-2 ring-green-500/50 ring-offset-2 cursor-pointer hover:ring-green-500 hover:bg-green-500/10' : 'border-border hover:border-primary'}`}>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                        backgroundColor: folder.color || '#3b82f6'
                      }}>
                                <Folder className="h-5 w-5 text-white" />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-semibold text-sm">{folder.name}</h4>
                                <p className="text-xs text-muted-foreground">
                                  {folderCreatives.length} {folderCreatives.length === 1 ? 'criativo' : 'criativos'}
                                </p>
                              </div>
                            </div>
                            {draggedTarget && <div className="mt-2 text-center">
                                <Badge variant="default" className="bg-green-600">
                                  Solte para analisar
                                </Badge>
                              </div>}
                          </div>;
                })}
                      
                      {folders.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">
                          Nenhuma pasta encontrada
                        </p>}
                    </>}
                </div>
              </Card>
            </div>

            {/* Clusters & Targets */}
            <div className="col-span-9 space-y-6">
              {clusters.map(cluster => {
            const clusterTargets = targets.filter(t => cluster.target_ids.includes(t.id));
            const unassignedTargets = targets.filter(t => !clusters.some(c => c.target_ids.includes(t.id)));
            const targetsToShow = cluster.id === '1' && cluster.target_ids.length === 0 ? unassignedTargets : clusterTargets;
            return <Card key={cluster.id} className={`bg-gradient-to-br ${cluster.color} border-2 transition-all ${dragOverClusterId === cluster.id ? 'ring-4 ring-primary ring-offset-2 scale-[1.02]' : ''}`} onDragOver={e => handleClusterDragOver(cluster.id, e)} onDragLeave={handleClusterDragLeave} onDrop={e => handleClusterDrop(cluster.id, e)}>
                    <div className="p-4 border-b flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Folder className="h-5 w-5 text-primary" />
                        <h3 className="font-semibold text-lg">{cluster.name}</h3>
                        <Badge variant="secondary">{targetsToShow.length}</Badge>
                      </div>
                      {draggedTarget && <Badge variant="outline" className="animate-pulse">
                          Solte aqui para adicionar
                        </Badge>}
                      {draggedCreative && targetsToShow.length > 0 && <Badge variant="default" className="animate-pulse bg-primary">
                          Analisar cluster ({targetsToShow.length} targets)
                        </Badge>}
                    </div>
                    
                    <div className="p-4">
                      <div className="grid grid-cols-4 gap-4">
                        {targetsToShow.map(target => <div key={target.id} draggable onDragStart={e => handleTargetDragStart(target, e)} onDragEnd={handleTargetDragEnd} onDrop={e => {
                    e.stopPropagation();
                    if (draggedCreative) {
                      handleDropOnTarget(target, e);
                    }
                  }} onDragOver={handleDragOver} className={`relative group rounded-xl p-4 cursor-move transition-all ${draggedCreative ? 'ring-2 ring-green-500/50 ring-offset-2 hover:ring-green-500' : ''} ${draggedTarget?.id === target.id ? 'opacity-50 scale-95' : ''} ${cluster.target_ids.includes(target.id) ? 'bg-primary/10 border-2 border-primary/30' : 'bg-background/80 border-2 border-border'} hover:shadow-lg hover:scale-105`}>
                            {/* Logo placeholder */}
                            <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                              <span className="text-2xl font-bold text-primary">
                                {target.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            
                            <h4 className="text-center font-semibold text-sm truncate">
                              {target.name}
                            </h4>
                            
                            {draggedCreative && <div className="absolute inset-0 bg-green-500/20 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Badge variant="default" className="bg-green-600">Analisar</Badge>
                              </div>}
                            
                            {draggedTarget && draggedTarget.id !== target.id && <div className="absolute top-2 right-2">
                                <Badge variant="secondary" className="text-xs">
                                  Arraste
                                </Badge>
                              </div>}
                          </div>)}
                      </div>
                      
                      {targetsToShow.length === 0 && <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                          <Folder className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
                          <p className="text-sm text-muted-foreground">
                            {draggedTarget ? 'Solte uma target aqui para adicioná-la a este cluster' : 'Arraste targets para este cluster'}
                          </p>
                        </div>}
                    </div>
                  </Card>;
          })}
            </div>
          </div>}
      </div>

      {/* Create Cluster Dialog */}
      <Dialog open={clusterDialogOpen} onOpenChange={setClusterDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar Novo Cluster</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input value={newClusterName} onChange={e => setNewClusterName(e.target.value)} placeholder="Nome do cluster" onKeyDown={e => e.key === 'Enter' && addCluster()} />
            <Button onClick={addCluster} className="w-full">
              Criar Cluster
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Dialog */}
      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {analyzing ? <>
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  Analisando match...
                </> : result ? <>
                  {result.verdict === 'SMASH' ? <ThumbsUp className="h-6 w-6 text-green-500" /> : <ThumbsDown className="h-6 w-6 text-red-500" />}
                  {result.verdict}
                </> : null}
            </DialogTitle>
          </DialogHeader>

          {analyzing ? <div className="space-y-4 py-8">
              <div className="flex justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
              </div>
              <p className="text-center text-muted-foreground">
                Analisando comportamento, emoções e psicografia da target...
              </p>
            </div> : result && selectedTarget && <div className="space-y-6">
              {/* Headline */}
              <div className={`p-6 rounded-xl text-center ${result.verdict === 'SMASH' ? 'bg-gradient-to-br from-green-500/20 to-green-600/10 border-2 border-green-500/50' : 'bg-gradient-to-br from-red-500/20 to-red-600/10 border-2 border-red-500/50'}`}>
                <p className="text-xs font-medium text-muted-foreground mb-1">Score de Afinidade</p>
                <div className="text-5xl font-bold mb-2">{result.score}%</div>
                <p className="text-lg font-semibold">{result.headline}</p>
              </div>

              {/* Scoring Breakdown */}
              <div className="space-y-4">
                <h3 className="font-semibold text-lg">Análise Detalhada</h3>
                
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">Fit Comportamental</span>
                      <span className="text-sm font-bold">{result.behavioral_fit.score}%</span>
                    </div>
                    <Progress value={result.behavioral_fit.score} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{result.behavioral_fit.reasoning}</p>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">Ressonância Emocional</span>
                      <span className="text-sm font-bold">{result.emotional_resonance.score}%</span>
                    </div>
                    <Progress value={result.emotional_resonance.score} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{result.emotional_resonance.reasoning}</p>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">Alinhamento Psicográfico</span>
                      <span className="text-sm font-bold">{result.psychographic_alignment.score}%</span>
                    </div>
                    <Progress value={result.psychographic_alignment.score} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{result.psychographic_alignment.reasoning}</p>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">Fit de Contexto de Mídia</span>
                      <span className="text-sm font-bold">{result.media_context_fit.score}%</span>
                    </div>
                    <Progress value={result.media_context_fit.score} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{result.media_context_fit.reasoning}</p>
                  </div>
                </div>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-green-600">Pontos Fortes</h4>
                  <ul className="space-y-1">
                    {result.strengths.map((strength, i) => <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-green-500 mt-0.5">✓</span>
                        <span>{strength}</span>
                      </li>)}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-orange-600">Pontos Fracos</h4>
                  <ul className="space-y-1">
                    {result.weaknesses.map((weakness, i) => <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-orange-500 mt-0.5">⚠</span>
                        <span>{weakness}</span>
                      </li>)}
                  </ul>
                </div>
              </div>

              {/* Recommendation */}
              <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                <h4 className="font-semibold text-sm mb-2">Recomendação</h4>
                <p className="text-sm">{result.recommendation}</p>
              </div>
            </div>}
        </DialogContent>
      </Dialog>
    </Layout>;
}