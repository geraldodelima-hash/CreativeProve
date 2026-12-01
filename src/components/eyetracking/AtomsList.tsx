import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EyeTrackingAtom } from '@/hooks/useEyeTrackingCache';
import { Package, Type, User, Award, MousePointerClick, Tag, DollarSign, Lightbulb, Shapes, Smartphone, FileText } from 'lucide-react';

interface AtomsListProps {
  atoms: EyeTrackingAtom[];
  onAtomHover?: (atomId: string | null) => void;
  onAtomClick?: (atomId: string | null) => void;
}

const getCategoryIcon = (category: string) => {
  switch (category.toLowerCase()) {
    case 'produto': return Package;
    case 'headline': return Type;
    case 'pessoa': return User;
    case 'logo': return Award;
    case 'cta': return MousePointerClick;
    case 'oferta': return Tag;
    case 'preco': return DollarSign;
    case 'beneficio': return Lightbulb;
    case 'icone': return Shapes;
    case 'dispositivo': return Smartphone;
    case 'texto': return FileText;
    default: return Shapes;
  }
};

const getCategoryColor = (category: string) => {
  const colors: Record<string, string> = {
    'produto': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    'headline': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    'pessoa': 'bg-pink-500/20 text-pink-300 border-pink-500/30',
    'logo': 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    'cta': 'bg-green-500/20 text-green-300 border-green-500/30',
    'oferta': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
    'preco': 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
    'beneficio': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  };
  return colors[category.toLowerCase()] || 'bg-gray-500/20 text-gray-300 border-gray-500/30';
};

export const AtomsList = ({ atoms, onAtomHover, onAtomClick }: AtomsListProps) => {
  return (
    <div className="space-y-2">
      {atoms.map((atom, index) => {
        const Icon = getCategoryIcon(atom.category);
        const colorClass = getCategoryColor(atom.category);
        
        return (
          <motion.div
            key={atom.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            onMouseEnter={() => onAtomHover?.(atom.id)}
            onMouseLeave={() => onAtomHover?.(null)}
            onClick={() => onAtomClick?.(atom.id)}
          >
            <Card className="glass-card border-border/50 hover:border-primary/50 hover:scale-[1.02] transition-all cursor-pointer">
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  {/* Index Number */}
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center border border-purple-500/30">
                    <span className="text-sm font-bold text-purple-300">{index + 1}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Header */}
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className={`${colorClass} text-xs px-2 py-0.5`}>
                        <Icon className="h-3 w-3 mr-1" />
                        {atom.category}
                      </Badge>
                      {atom.text && (
                        <Badge variant="outline" className="text-xs px-2 py-0.5">
                          "{atom.text}"
                        </Badge>
                      )}
                    </div>

                    {/* Name */}
                    <h4 className="text-sm font-semibold text-foreground mb-1 truncate">
                      {atom.specificName}
                    </h4>

                    {/* Description */}
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                      {atom.description}
                    </p>

                    {/* Metrics */}
                    <div className="space-y-2">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground">Intensidade</span>
                          <span className="font-medium text-pink-400">{atom.intensity}%</span>
                        </div>
                        <Progress value={atom.intensity} className="h-1.5" />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground">Confiança</span>
                          <span className="font-medium text-blue-400">{atom.confidence}%</span>
                        </div>
                        <Progress value={atom.confidence} className="h-1.5" />
                      </div>
                    </div>

                    {/* Tags */}
                    {atom.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {atom.tags.map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs px-1.5 py-0">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Position */}
                    <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                      <span>x: {atom.x}%</span>
                      <span>y: {atom.y}%</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};