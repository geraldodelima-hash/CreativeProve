import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, ThumbsUp, ThumbsDown, MessageSquare, Send, Loader2, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface MatchResult {
  target: {
    id: string;
    name: string;
    description: string;
    demographics?: any;
    psychographics?: any;
  };
  analysis: {
    verdict: 'SMASH' | 'PASS';
    score: number;
    headline: string;
    behavioral_fit: { score: number; reasoning: string };
    emotional_resonance: { score: number; reasoning: string };
    psychographic_alignment: { score: number; reasoning: string };
    media_context_fit: { score: number; reasoning: string };
    strengths: string[];
    weaknesses: string[];
    recommendation: string;
  };
}

interface ClusterResultsState {
  creative: {
    id: string;
    title: string;
    file_url: string;
    file_type: string;
    ai_analysis?: any;
  };
  clusterName: string;
  results: MatchResult[];
}

export default function ClusterResults() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as ClusterResultsState;

  const [selectedTarget, setSelectedTarget] = useState<MatchResult | null>(null);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [userMessage, setUserMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  if (!state?.results) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
          <p className="text-muted-foreground">Nenhum resultado encontrado</p>
          <Button onClick={() => navigate('/mapping')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar para Connection Map
          </Button>
        </div>
      </Layout>
    );
  }

  const { creative, clusterName, results } = state;
  const smashResults = results.filter(r => r.analysis.verdict === 'SMASH');
  const passResults = results.filter(r => r.analysis.verdict === 'PASS');

  const handleTargetClick = (result: MatchResult) => {
    setSelectedTarget(result);
    setChatMessages([
      {
        role: 'assistant',
        content: `Olá! Você selecionou a target "${result.target.name}". Minha análise foi **${result.analysis.verdict}** com score de ${result.analysis.score}%.\n\n**${result.analysis.headline}**\n\nPergunte-me qualquer coisa sobre por que escolhi esse veredito!`
      }
    ]);
  };

  const handleSendMessage = async () => {
    if (!userMessage.trim() || !selectedTarget) return;

    const newUserMessage = { role: 'user' as const, content: userMessage };
    setChatMessages(prev => [...prev, newUserMessage]);
    setUserMessage('');
    setIsTyping(true);

    try {
      // Build context for AI
      const context = `
CRIATIVO:
Título: ${creative.title}
Análise: ${JSON.stringify(creative.ai_analysis)}

TARGET: ${selectedTarget.target.name}
Demografia: ${JSON.stringify(selectedTarget.target.demographics)}
Psicografia: ${JSON.stringify(selectedTarget.target.psychographics)}

ANÁLISE COMPLETA:
${JSON.stringify(selectedTarget.analysis)}
`;

      const response = await supabase.functions.invoke('chat-target', {
        body: {
          messages: [
            { role: 'system', content: 'Você é um especialista em análise de criativos publicitários. Explique de forma clara e direta por que um criativo teve determinado veredito (SMASH ou PASS) para uma target específica, baseando-se nos dados fornecidos.' },
            { role: 'user', content: `${context}\n\nPergunta do usuário: ${newUserMessage.content}` }
          ]
        }
      });

      if (response.error) throw response.error;

      const assistantMessage = {
        role: 'assistant' as const,
        content: response.data.response
      };

      setChatMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error chatting:', error);
      toast.error('Erro ao conversar com IA');
    } finally {
      setIsTyping(false);
    }
  };

  const isVideo = creative.file_type?.includes('video') || creative.file_url?.match(/\.(mp4|webm|mov)$/i);

  return (
    <Layout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/mapping')}
              className="mb-2"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
            <h1 className="text-4xl font-bold tracking-tight">Resultados do Cluster</h1>
            <p className="text-muted-foreground mt-2">
              {clusterName} • {creative.title}
            </p>
          </div>
          <div className="flex gap-4 text-center">
            <div>
              <div className="text-3xl font-bold text-green-500">{smashResults.length}</div>
              <div className="text-sm text-muted-foreground">SMASH</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-red-500">{passResults.length}</div>
              <div className="text-sm text-muted-foreground">PASS</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Creative Preview */}
          <div className="col-span-3">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="text-sm">Criativo</CardTitle>
              </CardHeader>
              <CardContent>
                {isVideo ? (
                  <video
                    src={creative.file_url}
                    className="w-full rounded-lg"
                    controls
                  />
                ) : (
                  <img
                    src={creative.file_url}
                    alt={creative.title}
                    className="w-full rounded-lg"
                  />
                )}
                <p className="text-sm mt-3 font-medium">{creative.title}</p>
              </CardContent>
            </Card>
          </div>

          {/* Results Grid */}
          <div className="col-span-5 space-y-4">
            <div>
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <ThumbsUp className="h-5 w-5 text-green-500" />
                SMASH ({smashResults.length})
              </h2>
              <div className="space-y-3">
                {smashResults.map((result) => (
                  <Card
                    key={result.target.id}
                    className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] ${
                      selectedTarget?.target.id === result.target.id
                        ? 'ring-2 ring-primary'
                        : ''
                    }`}
                    onClick={() => handleTargetClick(result)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold">{result.target.name}</h3>
                          <p className="text-sm text-muted-foreground line-clamp-1">
                            {result.analysis.headline}
                          </p>
                        </div>
                        <Badge variant="default" className="bg-green-500 ml-2">
                          {result.analysis.score}%
                        </Badge>
                      </div>
                      <Progress value={result.analysis.score} className="h-2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <ThumbsDown className="h-5 w-5 text-red-500" />
                PASS ({passResults.length})
              </h2>
              <div className="space-y-3">
                {passResults.map((result) => (
                  <Card
                    key={result.target.id}
                    className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] ${
                      selectedTarget?.target.id === result.target.id
                        ? 'ring-2 ring-primary'
                        : ''
                    }`}
                    onClick={() => handleTargetClick(result)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold">{result.target.name}</h3>
                          <p className="text-sm text-muted-foreground line-clamp-1">
                            {result.analysis.headline}
                          </p>
                        </div>
                        <Badge variant="destructive" className="ml-2">
                          {result.analysis.score}%
                        </Badge>
                      </div>
                      <Progress value={result.analysis.score} className="h-2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>

          {/* Chat Panel */}
          <div className="col-span-4">
            <Card className="h-[calc(100vh-12rem)] flex flex-col">
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  {selectedTarget ? selectedTarget.target.name : 'Selecione uma target'}
                </CardTitle>
              </CardHeader>
              
              {selectedTarget ? (
                <>
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {chatMessages.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-lg p-3 ${
                              msg.role === 'user'
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        </div>
                      ))}
                      {isTyping && (
                        <div className="flex justify-start">
                          <div className="bg-muted rounded-lg p-3 flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span className="text-sm">Pensando...</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>

                  <div className="p-4 border-t">
                    <div className="flex gap-2">
                      <Textarea
                        value={userMessage}
                        onChange={(e) => setUserMessage(e.target.value)}
                        placeholder="Por que SMASH/PASS? O que melhorar?"
                        className="min-h-[60px]"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                      />
                      <Button
                        onClick={handleSendMessage}
                        disabled={!userMessage.trim() || isTyping}
                        size="icon"
                        className="h-[60px] w-[60px]"
                      >
                        <Send className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-center p-8">
                  <div>
                    <Sparkles className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      Clique em uma target para conversar com a IA sobre o veredito
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}