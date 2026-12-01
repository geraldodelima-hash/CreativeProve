import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AttentionFlow, EyeTrackingAtom } from '@/hooks/useEyeTrackingCache';
import { ArrowRight, Circle, CornerDownLeft } from 'lucide-react';

interface AttentionFlowVizProps {
  flow: AttentionFlow;
  atoms: EyeTrackingAtom[];
}

export const AttentionFlowViz = ({ flow, atoms }: AttentionFlowVizProps) => {
  const getAtomName = (atomId: string) => {
    const atom = atoms.find(a => a.id === atomId);
    return atom?.specificName || atomId;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
          <ArrowRight className="h-5 w-5 text-blue-300" />
        </div>
        <div>
          <h3 className="font-semibold">Fluxo de Atenção</h3>
          <p className="text-xs text-muted-foreground">
            Percurso do olhar reconstruído
          </p>
        </div>
      </div>

      {/* Entry & Exit Points */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Circle className="h-4 w-4 text-green-400" />
            <span className="text-xs font-medium text-muted-foreground">Ponto de entrada</span>
          </div>
          <p className="text-sm font-semibold text-green-400">
            {getAtomName(flow.entryPoint)}
          </p>
        </Card>

        <Card className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Circle className="h-4 w-4 text-red-400" />
            <span className="text-xs font-medium text-muted-foreground">Ponto de saída</span>
          </div>
          <p className="text-sm font-semibold text-red-400">
            {getAtomName(flow.exitPoint)}
          </p>
        </Card>
      </div>

      {/* Critical Path */}
      <Card className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <ArrowRight className="h-4 w-4 text-blue-400" />
          <span className="text-sm font-medium">Caminho Crítico</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {flow.criticalPath.map((atomId, index) => (
            <motion.div
              key={atomId}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-center gap-2"
            >
              <Badge variant="outline" className="text-xs">
                {index + 1}. {getAtomName(atomId)}
              </Badge>
              {index < flow.criticalPath.length - 1 && (
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              )}
            </motion.div>
          ))}
        </div>
      </Card>

      {/* Backtrack Points */}
      {flow.backtrackPoints.length > 0 && (
        <Card className="glass-card p-4 border-amber-500/30">
          <div className="flex items-center gap-2 mb-3">
            <CornerDownLeft className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-medium">Pontos de Retorno</span>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Zonas onde o olhar retorna várias vezes (possível confusão)
          </p>
          <div className="flex flex-wrap gap-2">
            {flow.backtrackPoints.map((atomId, index) => (
              <motion.div
                key={atomId}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.1 }}
              >
                <Badge variant="secondary" className="text-xs text-amber-400 border-amber-400/30">
                  {getAtomName(atomId)}
                </Badge>
              </motion.div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
