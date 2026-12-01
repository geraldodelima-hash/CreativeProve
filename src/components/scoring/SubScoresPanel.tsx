import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { motion } from 'framer-motion';
import { Eye, MessageSquare, Heart, GitMerge, Zap } from 'lucide-react';

interface SubScore {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}

interface SubScoresPanelProps {
  attention: number;
  clarity: number;
  emotion: number;
  coherence: number;
  impact: number;
}

export function SubScoresPanel({ attention, clarity, emotion, coherence, impact }: SubScoresPanelProps) {
  const subScores: SubScore[] = [
    { label: 'Attention', value: attention, icon: <Eye className="h-4 w-4" />, color: 'text-red-400' },
    { label: 'Clarté', value: clarity, icon: <MessageSquare className="h-4 w-4" />, color: 'text-blue-400' },
    { label: 'Émotion', value: emotion, icon: <Heart className="h-4 w-4" />, color: 'text-yellow-400' },
    { label: 'Cohérence', value: coherence, icon: <GitMerge className="h-4 w-4" />, color: 'text-green-400' },
    { label: 'Impact', value: impact, icon: <Zap className="h-4 w-4" />, color: 'text-purple-400' }
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {subScores.map((score, index) => (
        <motion.div
          key={score.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: index * 0.05 }}
          className="text-center space-y-2 min-w-0"
        >
          <div className="text-xs text-muted-foreground truncate">{score.label}</div>
          <div className={`text-2xl sm:text-3xl font-bold ${score.color}`}>{score.value}</div>
          <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
            <motion.div
              className={`h-full ${score.color.replace('text-', 'bg-')}`}
              initial={{ width: 0 }}
              animate={{ width: `${score.value}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: index * 0.05 }}
            />
          </div>
        </motion.div>
      ))}
    </div>
  );
}
