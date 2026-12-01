import { motion } from 'framer-motion';

interface ScoreCircularProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function ScoreCircular({ score, size = 'md', showLabel = true, className = '' }: ScoreCircularProps) {
  const sizeClasses = {
    sm: { container: 'w-12 h-12', text: 'text-xs', stroke: 3 },
    md: { container: 'w-16 h-16', text: 'text-sm', stroke: 4 },
    lg: { container: 'w-24 h-24', text: 'text-lg', stroke: 5 }
  };

  const config = sizeClasses[size];
  const radius = size === 'sm' ? 18 : size === 'md' ? 24 : 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const getColor = (score: number) => {
    if (score >= 80) return 'hsl(142 76% 36%)'; // green
    if (score >= 60) return 'hsl(47 96% 53%)'; // yellow
    return 'hsl(0 84% 60%)'; // red
  };

  const getGlowColor = (score: number) => {
    if (score >= 80) return 'hsl(142 76% 36% / 0.3)';
    if (score >= 60) return 'hsl(47 96% 53% / 0.3)';
    return 'hsl(0 84% 60% / 0.3)';
  };

  return (
    <div className={`relative inline-flex items-center justify-center ${config.container} ${className}`}>
      <svg className="w-full h-full -rotate-90">
        {/* Background circle */}
        <circle
          cx="50%"
          cy="50%"
          r={radius}
          fill="none"
          stroke="hsl(0 0% 20%)"
          strokeWidth={config.stroke}
        />
        {/* Animated progress circle */}
        <motion.circle
          cx="50%"
          cy="50%"
          r={radius}
          fill="none"
          stroke={getColor(score)}
          strokeWidth={config.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1, ease: 'easeOut' }}
          style={{
            filter: `drop-shadow(0 0 8px ${getGlowColor(score)})`
          }}
        />
      </svg>
      <motion.div
        className={`absolute inset-0 flex flex-col items-center justify-center ${config.text} font-bold`}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5, duration: 0.3 }}
      >
        <span className="font-mono" style={{ color: getColor(score) }}>
          {Math.round(score)}
        </span>
        {/* Label removed per user request */}
      </motion.div>
    </div>
  );
}
