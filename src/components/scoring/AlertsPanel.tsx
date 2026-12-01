import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { Alert as AlertType } from '@/lib/crsPlusV13';

interface AlertsPanelProps {
  alerts: AlertType[];
}

const SEVERITY_CONFIG = {
  high: {
    icon: <AlertTriangle className="h-4 w-4" />,
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
    label: 'Critique'
  },
  medium: {
    icon: <AlertCircle className="h-4 w-4" />,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    label: 'Important'
  },
  low: {
    icon: <Info className="h-4 w-4" />,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    label: 'Info'
  }
};

export function AlertsPanel({ alerts }: AlertsPanelProps) {
  const activeAlerts = alerts.filter(a => a.active);

  if (activeAlerts.length === 0) {
    return (
      <Card className="glass-card border-border/50 p-6">
        <div className="flex items-center gap-3 text-green-400">
          <span className="text-2xl">✅</span>
          <div>
            <h3 className="font-semibold text-sm">Aucune alerte</h3>
            <p className="text-xs text-muted-foreground">Tous les critères respectés</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-border/50 p-6">
      <h3 className="font-semibold mb-4 flex items-center gap-2 text-sm">
        <span>⚠️</span>
        Alertes ({activeAlerts.length})
      </h3>
      <div className="space-y-2">
        {activeAlerts.slice(0, 3).map((alert, index) => {
          const severity = alert.severity || 'medium';
          const config = SEVERITY_CONFIG[severity];

          return (
            <div
              key={index}
              className={`flex items-start gap-2 p-3 rounded-lg border ${config.bgColor} ${config.borderColor} transition-all hover:border-primary/50`}
            >
              <span className={config.color}>{config.icon}</span>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className={`${config.bgColor} ${config.color} border-none text-xs`}>
                    {config.label}
                  </Badge>
                </div>
                <p className="text-sm leading-tight line-clamp-2">{alert.message}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
