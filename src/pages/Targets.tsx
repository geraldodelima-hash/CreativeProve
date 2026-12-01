import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Plus, 
  Search, 
  Upload, 
  MessageSquare, 
  MoreVertical,
  FileText,
  Sparkles,
  Trash2,
  Copy,
  ExternalLink,
  Edit,
  Users,
  TrendingUp
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { TargetUploadDialog } from '@/components/targets/TargetUploadDialog';
import { TargetAnalysisPanel } from '@/components/targets/TargetAnalysisPanel';
import { TargetChatDialog } from '@/components/targets/TargetChatDialog';
import { CreateTargetDialog } from '@/components/targets/CreateTargetDialog';
import { EditTargetDialog } from '@/components/targets/EditTargetDialog';
import { assignPersonalityProfile, assignPersonalityProfileWithAI } from '@/lib/personalityProfiles';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function Targets() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [targets, setTargets] = useState<any[]>([]);

  // Debug: log admin status
  useEffect(() => {
    console.log('🔐 User admin status:', { userId: user?.id, isAdmin });
  }, [user, isAdmin]);
  const [selectedTarget, setSelectedTarget] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [chatDialogOpen, setChatDialogOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [targetToEdit, setTargetToEdit] = useState<any | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [targetToDelete, setTargetToDelete] = useState<string | null>(null);
  const [uploads, setUploads] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [batchAnalyzing, setBatchAnalyzing] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<Set<string>>(new Set());
  const [assigningProfiles, setAssigningProfiles] = useState(false);

  // Assign personality profiles to targets (using local algorithm for display)
  const targetsWithProfiles = useMemo(() => {
    const usedProfiles: string[] = [];
    return targets.map(target => {
      const profile = assignPersonalityProfile(target, usedProfiles);
      usedProfiles.push(profile.id);
      return { ...target, personalityProfile: profile };
    });
  }, [targets]);

  // AI-powered personality assignment
  const assignProfilesWithAI = async () => {
    if (!isAdmin) return;
    
    setAssigningProfiles(true);
    try {
      const usedProfiles: string[] = [];
      
      for (const target of targets) {
        const result = await assignPersonalityProfileWithAI(target, usedProfiles);
        usedProfiles.push(result.profile.id);
        
        console.log(`Target ${target.name}:`, {
          profile: result.profile.name,
          reasoning: result.reasoning,
          confidence: result.confidence
        });
      }
      
      toast.success('Perfis de personalidade atribuídos com IA!');
      loadTargets();
    } catch (error) {
      console.error('Error assigning profiles:', error);
      toast.error('Erro ao atribuir perfis com IA');
    } finally {
      setAssigningProfiles(false);
    }
  };

  // Get selected target with profile
  const selectedTargetWithProfile = useMemo(() => {
    if (!selectedTarget) return null;
    return targetsWithProfiles.find(t => t.id === selectedTarget.id) || null;
  }, [selectedTarget, targetsWithProfiles]);

  useEffect(() => {
    loadTargets();
  }, []);

  useEffect(() => {
    if (selectedTarget) {
      loadTargetDetails(selectedTarget.id);
    }
  }, [selectedTarget]);

  const loadTargets = async () => {
    const { data, error } = await supabase
      .from('targets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading targets:', error);
      toast.error('Erro ao carregar targets');
      return;
    }

    setTargets(data || []);
    if (data && data.length > 0 && !selectedTarget) {
      setSelectedTarget(data[0]);
    }
  };

  const loadTargetDetails = async (targetId: string) => {
    // Load uploads
    const { data: uploadsData } = await supabase
      .from('target_uploads')
      .select('*')
      .eq('target_id', targetId)
      .order('created_at', { ascending: false });

    setUploads(uploadsData || []);

    // Load creative matches
    const { data: matchesData } = await supabase
      .from('target_creative_matches')
      .select(`
        *,
        creatives (
          id,
          title,
          file_url,
          tags
        )
      `)
      .eq('target_id', targetId)
      .order('emotional_match', { ascending: false });

    setMatches(matchesData || []);
  };

  const handleCreateTarget = async (data: { name: string; description: string; campaign: string; product: string; files: File[] }) => {
    if (!isAdmin || !user) {
      toast.error('Apenas admins podem criar targets');
      return;
    }

    const { data: newTarget, error } = await supabase
      .from('targets')
      .insert({
        name: data.name,
        description: data.description,
        campaign: data.campaign || null,
        product: data.product || null,
        status: 'active'
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating target:', error);
      toast.error('Erro ao criar target');
      return;
    }

    // Upload files if any
    if (data.files.length > 0) {
      const uploadPromises = data.files.map(async (file) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${newTarget.id}/${Date.now()}-${file.name}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('assets')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Error uploading file:', uploadError);
          return null;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('assets')
          .getPublicUrl(fileName);

        // Create target_uploads entry
        const { error: insertError } = await supabase
          .from('target_uploads')
          .insert({
            target_id: newTarget.id,
            file_name: file.name,
            file_type: file.type || `application/${fileExt}`,
            file_url: publicUrl,
            uploaded_by: user.id
          });

        if (insertError) {
          console.error('Error creating upload entry:', insertError);
        }

        return uploadData;
      });

      await Promise.all(uploadPromises);
    }

    toast.success(
      data.files.length > 0 
        ? `Target criado com ${data.files.length} arquivo(s)` 
        : 'Target criado com sucesso'
    );
    loadTargets();
    setSelectedTarget(newTarget);
  };

  const handleAnalyzeTarget = async () => {
    if (!selectedTarget || !isAdmin) return;

    setAnalyzing(true);
    try {
      // Collect all uploaded file data
      const fileContents = uploads.map(u => `File: ${u.file_name}\nType: ${u.file_type}`).join('\n\n');
      
      const { data, error } = await supabase.functions.invoke('analyze-target', {
        body: { 
          targetId: selectedTarget.id,
          fileData: fileContents || selectedTarget.description || 'Dados limitados'
        }
      });

      if (error) throw error;

      toast.success('Análise concluída com sucesso');
      loadTargets();
      loadTargetDetails(selectedTarget.id);
    } catch (error) {
      console.error('Error analyzing target:', error);
      toast.error('Erro ao analisar target');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBatchAnalyzeTargets = async () => {
    if (!isAdmin) return;

    setBatchAnalyzing(true);
    try {
      toast.info('Iniciando análise em lote de todos os targets...');
      
      const { data, error } = await supabase.functions.invoke('batch-analyze-targets', {
        body: {}
      });

      if (error) throw error;

      if (data?.successCount > 0) {
        toast.success(`${data.successCount} target(s) analisado(s) com sucesso`);
      }
      if (data?.failCount > 0) {
        toast.warning(`${data.failCount} target(s) falharam na análise`);
      }

      loadTargets();
    } catch (error) {
      console.error('Error batch analyzing targets:', error);
      toast.error('Erro ao analisar targets em lote');
    } finally {
      setBatchAnalyzing(false);
    }
  };

  const handleDeleteTarget = async () => {
    if (!targetToDelete || !isAdmin) return;

    const { error } = await supabase
      .from('targets')
      .delete()
      .eq('id', targetToDelete);

    if (error) {
      console.error('Error deleting target:', error);
      toast.error('Erro ao excluir target');
      return;
    }

    toast.success('Target excluído');
    setDeleteDialogOpen(false);
    setTargetToDelete(null);
    
    if (selectedTarget?.id === targetToDelete) {
      setSelectedTarget(null);
    }
    
    loadTargets();
  };

  const handleBatchDelete = async () => {
    if (selectedTargets.size === 0 || !isAdmin) return;

    const { error } = await supabase
      .from('targets')
      .delete()
      .in('id', Array.from(selectedTargets));

    if (error) {
      console.error('Error deleting targets:', error);
      toast.error('Erro ao excluir targets');
      return;
    }

    toast.success(`${selectedTargets.size} target(s) excluído(s)`);
    
    if (selectedTarget && selectedTargets.has(selectedTarget.id)) {
      setSelectedTarget(null);
    }
    
    setSelectedTargets(new Set());
    loadTargets();
  };

  const handleBatchDuplicate = async () => {
    if (selectedTargets.size === 0 || !isAdmin) return;

    const targetsToDuplicate = targets.filter(t => selectedTargets.has(t.id));

    for (const target of targetsToDuplicate) {
      await supabase
        .from('targets')
        .insert({
          ...target,
          id: undefined,
          name: `${target.name} (Cópia)`,
          created_at: undefined,
          updated_at: undefined
        });
    }

    toast.success(`${selectedTargets.size} target(s) duplicado(s)`);
    setSelectedTargets(new Set());
    loadTargets();
  };

  const toggleTargetSelection = (targetId: string) => {
    const newSelection = new Set(selectedTargets);
    if (newSelection.has(targetId)) {
      newSelection.delete(targetId);
    } else {
      newSelection.add(targetId);
    }
    setSelectedTargets(newSelection);
  };

  const toggleSelectAll = () => {
    if (selectedTargets.size === filteredTargets.length) {
      setSelectedTargets(new Set());
    } else {
      setSelectedTargets(new Set(filteredTargets.map(t => t.id)));
    }
  };

  const handleDuplicateTarget = async (target: any) => {
    if (!isAdmin) return;

    const { data, error } = await supabase
      .from('targets')
      .insert({
        ...target,
        id: undefined,
        name: `${target.name} (Cópia)`,
        created_at: undefined,
        updated_at: undefined
      })
      .select()
      .single();

    if (error) {
      toast.error('Erro ao duplicar target');
      return;
    }

    toast.success('Target duplicado');
    loadTargets();
    setSelectedTarget(data);
  };

  const handleEditTarget = async (data: { name: string; description: string; campaign: string; product: string }) => {
    if (!targetToEdit || !isAdmin) return;

    const { error } = await supabase
      .from('targets')
      .update({
        name: data.name,
        description: data.description || null,
        campaign: data.campaign || null,
        product: data.product || null,
      })
      .eq('id', targetToEdit.id);

    if (error) {
      toast.error('Erro ao atualizar target');
      console.error(error);
      return;
    }

    toast.success('Target atualizado com sucesso');
    loadTargets();
    if (selectedTarget?.id === targetToEdit.id) {
      setSelectedTarget({ ...selectedTarget, ...data });
    }
  };

  const filteredTargets = targetsWithProfiles.filter(t =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500 border-green-500/50';
      case 'analyzing': return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50';
      case 'archived': return 'bg-gray-500/20 text-gray-500 border-gray-500/50';
      default: return 'bg-gray-500/20 text-gray-500 border-gray-500/50';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Ativo';
      case 'analyzing': return 'Em análise';
      case 'archived': return 'Arquivado';
      default: return status;
    }
  };

  return (
    <Layout>
      <div className="flex h-[calc(100vh-4rem)] gap-6">
        {/* Sidebar */}
        <div className="w-96 flex flex-col gap-4">
          <Card className="p-5 bg-gradient-to-br from-primary/5 to-background border-primary/20">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Targets</h2>
                <Badge variant="secondary" className="ml-2">{targets.length}</Badge>
              </div>
              {/* Always show button but show warning if not admin */}
              <Button 
                size="sm" 
                onClick={() => {
                  if (!isAdmin) {
                    toast.error('Você precisa ter permissões de admin para criar targets');
                    return;
                  }
                  setCreateDialogOpen(true);
                }} 
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Novo
              </Button>
            </div>

            {selectedTargets.size > 0 && isAdmin && (
              <div className="flex items-center gap-2 mb-4 p-3 bg-primary/10 rounded-lg">
                <span className="text-sm font-medium">
                  {selectedTargets.size} selecionado(s)
                </span>
                <div className="flex-1" />
                <Button size="sm" variant="outline" onClick={handleBatchDuplicate} className="gap-2">
                  <Copy className="h-4 w-4" />
                  Duplicar
                </Button>
                <Button size="sm" variant="destructive" onClick={handleBatchDelete} className="gap-2">
                  <Trash2 className="h-4 w-4" />
                  Excluir
                </Button>
              </div>
            )}

            {/* Admin batch analyze button */}
            {isAdmin && targets.length > 0 && (
              <Button 
                size="sm" 
                variant="outline"
                onClick={handleBatchAnalyzeTargets}
                disabled={batchAnalyzing}
                className="w-full mb-4 gap-2"
              >
                <Sparkles className={`h-4 w-4 ${batchAnalyzing ? 'animate-spin' : ''}`} />
                {batchAnalyzing ? 'Analisando...' : 'Analisar Todos os Targets'}
              </Button>
            )}

            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar targets..."
                className="pl-10"
              />
            </div>

            {isAdmin && filteredTargets.length > 0 && (
              <div className="flex items-center gap-2 mb-2 px-2">
                <Checkbox
                  checked={selectedTargets.size === filteredTargets.length}
                  onCheckedChange={toggleSelectAll}
                />
                <span className="text-xs text-muted-foreground">
                  Selecionar todos
                </span>
              </div>
            )}
          </Card>

          <Card className="flex-1 p-0 overflow-hidden border-primary/10">
            <ScrollArea className="h-full">
              <div className="p-3 space-y-3">
                {filteredTargets.map((target) => (
                  <div
                    key={target.id}
                    className={`group relative p-4 rounded-xl border cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] ${
                      selectedTarget?.id === target.id
                        ? 'border-primary bg-gradient-to-br from-primary/10 to-primary/5 shadow-md'
                        : 'border-border bg-card hover:border-primary/30'
                    }`}
                    onClick={() => setSelectedTarget(target)}
                  >
                    <div className="flex items-start gap-3">
                      {isAdmin && (
                        <Checkbox
                          checked={selectedTargets.has(target.id)}
                          onCheckedChange={() => toggleTargetSelection(target.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1.5"
                        />
                      )}
                      
                      {/* Personality Profile Emoji */}
                      <div className="flex-shrink-0">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${target.personalityProfile.color} flex items-center justify-center text-2xl shadow-sm`}>
                          {target.personalityProfile.emoji}
                        </div>
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex-1">
                            <h3 className="font-semibold text-base truncate">{target.name}</h3>
                            <p className="text-xs font-medium text-primary/80 mt-0.5">
                              {target.personalityProfile.name}
                            </p>
                          </div>
                          {isAdmin && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => {
                                  setTargetToEdit(target);
                                  setEditDialogOpen(true);
                                }}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicateTarget(target)}>
                                  <Copy className="h-4 w-4 mr-2" />
                                  Duplicar
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => {
                                  setTargetToDelete(target.id);
                                  setDeleteDialogOpen(true);
                                }}>
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Excluir
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <p className="text-xs text-muted-foreground">
                            {new Date(target.created_at).toLocaleDateString('pt-BR')}
                          </p>
                          {target.campaign && (
                            <Badge variant="outline" className="text-xs">
                              📋 {target.campaign}
                            </Badge>
                          )}
                          {target.product && (
                            <Badge variant="outline" className="text-xs">
                              📦 {target.product}
                            </Badge>
                          )}
                          <Badge variant="outline" className={getStatusColor(target.status)}>
                            {getStatusLabel(target.status)}
                          </Badge>
                        </div>
                        
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                          {target.personalityProfile.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col gap-4">
          {selectedTargetWithProfile ? (
            <>
              <Card className="p-6 bg-gradient-to-br from-primary/5 via-background to-background border-primary/20">
                <div className="flex items-start justify-between gap-6">
                  <div className="flex-1 flex items-start gap-6">
                    {/* Personality Profile Card */}
                    {selectedTargetWithProfile.personalityProfile && (
                      <div className={`relative w-32 h-32 rounded-2xl bg-gradient-to-br ${selectedTargetWithProfile.personalityProfile.color} border-2 border-primary/20 shadow-lg flex flex-col items-center justify-center p-4 group hover:scale-105 transition-transform`}>
                        <div className="text-5xl mb-2">
                          {selectedTargetWithProfile.personalityProfile.emoji}
                        </div>
                        <div className="text-xs font-semibold text-center text-foreground">
                          {selectedTargetWithProfile.personalityProfile.name.replace('O ', '')}
                        </div>
                      </div>
                    )}
                    
                    <div className="flex-1">
                      <h1 className="text-3xl font-bold mb-2">{selectedTargetWithProfile.name}</h1>
                      {selectedTargetWithProfile.personalityProfile && (
                        <p className="text-sm text-muted-foreground mb-3 max-w-2xl">
                          {selectedTargetWithProfile.personalityProfile.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 flex-wrap">
                        {selectedTargetWithProfile.campaign && (
                          <Badge variant="outline" className="gap-1">
                            📋 {selectedTargetWithProfile.campaign}
                          </Badge>
                        )}
                        {selectedTargetWithProfile.product && (
                          <Badge variant="outline" className="gap-1">
                            📦 {selectedTargetWithProfile.product}
                          </Badge>
                        )}
                        <Badge variant="outline" className="gap-1">
                          <FileText className="h-3 w-3" />
                          {uploads.length} arquivos
                        </Badge>
                        {matches.length > 0 && (
                          <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-600 border-green-500/30">
                            <TrendingUp className="h-3 w-3" />
                            {matches.length} matches
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    {isAdmin && (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => setUploadDialogOpen(true)}
                          size="sm"
                          className="gap-2"
                        >
                          <Upload className="h-4 w-4" />
                          Upload
                        </Button>
                        <Button
                          onClick={handleAnalyzeTarget}
                          disabled={analyzing}
                          size="sm"
                          className="gap-2"
                        >
                          <Sparkles className="h-4 w-4" />
                          {analyzing ? 'Analisando...' : 'Analisar IA'}
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => setChatDialogOpen(true)}
                      size="sm"
                      className="gap-2"
                    >
                      <MessageSquare className="h-4 w-4" />
                      Chat
                    </Button>
                  </div>
                </div>
              </Card>

              <ScrollArea className="flex-1">
                <div className="pr-4">
                  <TargetAnalysisPanel target={selectedTargetWithProfile} matches={matches} />

                  {matches.length > 0 && (
                    <Card className="p-6 mt-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold">
                          Criações Compatíveis ({matches.length})
                        </h3>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/creative-library?target=${selectedTargetWithProfile.id}`)}
                            className="gap-2"
                          >
                            Ver todas
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {matches.slice(0, 8).map((match: any) => {
                          const isVideo = match.creatives?.file_type?.includes('video') || 
                                         match.creatives?.file_url?.match(/\.(mp4|webm|mov)$/i);
                          
                          return (
                            <div
                              key={match.id}
                              onClick={() => navigate(`/creative-library?target=${selectedTargetWithProfile.id}`)}
                              className="relative group rounded-lg overflow-hidden border border-border hover:border-primary transition-colors cursor-pointer"
                            >
                              {match.creatives?.file_url && (
                                <>
                                  {isVideo ? (
                                    <video
                                      src={match.creatives.file_url}
                                      className="w-full aspect-square object-cover"
                                      muted
                                      loop
                                      playsInline
                                      onMouseEnter={(e) => e.currentTarget.play()}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.pause();
                                        e.currentTarget.currentTime = 0;
                                      }}
                                    />
                                  ) : (
                                    <img
                                      src={match.creatives.file_url}
                                      alt={match.creatives.title}
                                      className="w-full aspect-square object-cover"
                                    />
                                  )}
                                </>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                                <div className="absolute bottom-0 left-0 right-0 p-3">
                                  <div className="text-xs font-medium text-white mb-1">
                                    {match.creatives?.title}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="secondary" className="text-xs">
                                      {match.emotional_match}% match
                                    </Badge>
                                    {isVideo && (
                                      <Badge variant="secondary" className="text-xs gap-1">
                                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                                          <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                                        </svg>
                                        Vídeo
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  )}
                </div>
              </ScrollArea>
            </>
          ) : (
            <Card className="flex-1 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <p>Selecione ou crie um target para começar</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <CreateTargetDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSubmit={handleCreateTarget}
      />

      <EditTargetDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSubmit={handleEditTarget}
        target={targetToEdit}
      />

      {selectedTargetWithProfile && (
        <>
          <TargetUploadDialog
            open={uploadDialogOpen}
            onOpenChange={setUploadDialogOpen}
            targetId={selectedTargetWithProfile.id}
            onUploadComplete={() => loadTargetDetails(selectedTargetWithProfile.id)}
          />
          <TargetChatDialog
            open={chatDialogOpen}
            onOpenChange={setChatDialogOpen}
            target={selectedTargetWithProfile}
          />
        </>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este target? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteTarget}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
