import { Layout } from '@/components/Layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Library, Target, Atom, Map, Settings, ClipboardCheck, Activity, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { t } = useLanguage();

  const cards = [
    {
      title: t('dashboard.assetsLibrary'),
      description: t('dashboard.assetsLibraryDesc'),
      icon: Library,
      path: '/library',
      color: 'from-primary/20 to-primary/5',
    },
    {
      title: t('dashboard.targetsPersonas'),
      description: t('dashboard.targetsPersonasDesc'),
      icon: Target,
      path: '/targets',
      color: 'from-accent/20 to-accent/5',
    },
    {
      title: t('dashboard.creativeAtoms'),
      description: t('dashboard.creativeAtomsDesc'),
      icon: Atom,
      path: '/atoms',
      color: 'from-secondary/40 to-secondary/5',
    },
    {
      title: t('dashboard.connectionMap'),
      description: t('dashboard.connectionMapDesc'),
      icon: Map,
      path: '/mapping',
      color: 'from-muted/40 to-muted/5',
    },
    {
      title: t('dashboard.scoringPresets'),
      description: t('dashboard.scoringPresetsDesc'),
      icon: Settings,
      path: '/scoring-control-panel',
      color: 'from-primary/30 to-primary/10',
    },
    {
      title: t('dashboard.checklistPlatform'),
      description: t('dashboard.checklistPlatformDesc'),
      icon: ClipboardCheck,
      path: '/checklist-presets',
      color: 'from-accent/30 to-accent/10',
    },
    {
      title: t('dashboard.activityLogs'),
      description: t('dashboard.activityLogsDesc'),
      icon: Activity,
      path: '/activity-logs',
      color: 'from-muted/30 to-muted/10',
    },
    {
      title: t('dashboard.userManagement'),
      description: t('dashboard.userManagementDesc'),
      icon: UserPlus,
      path: '/user-management',
      color: 'from-destructive/20 to-destructive/5',
    },
  ];

  return (
    <Layout>
      <div className="space-y-8 animate-fade-in">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">{t('dashboard.title')}</h1>
          <p className="text-muted-foreground mt-2">{t('dashboard.subtitle')}</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
          {cards.map((card) => (
            <Link key={card.path} to={card.path}>
              <Card className="hover:shadow-glow transition-all duration-300 cursor-pointer h-full border-border bg-gradient-to-br hover:scale-105">
                <CardHeader>
                  <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center mb-2`}>
                    <card.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle>{card.title}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
