import { useState, useCallback } from 'react';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, UserPlus, Users, Shield, ShieldCheck, Dices, Copy, Check, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';

export default function UserManagement() {
  const { isAdmin, session } = useAuth();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    username: '',
    role: 'user',
  });

  const generatePassword = useCallback(() => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*';
    // Passwords must come from a cryptographic source, not Math.random().
    const random = crypto.getRandomValues(new Uint32Array(14));
    let pwd = '';
    for (const value of random) {
      pwd += chars.charAt(value % chars.length);
    }
    setFormData((prev) => ({ ...prev, password: pwd }));
  }, []);

  const copyPassword = useCallback(() => {
    if (!formData.password) return;
    navigator.clipboard.writeText(formData.password);
    setCopied(true);
    toast.success(t('userMgmt.passwordCopied') || 'Copied!');
    setTimeout(() => setCopied(false), 2000);
  }, [formData.password, t]);

  const { data: profiles, refetch: refetchProfiles } = useQuery({
    queryKey: ['admin-profiles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: roles, refetch: refetchRoles } = useQuery({
    queryKey: ['admin-user-roles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('user_roles').select('*');
      if (error) throw error;
      return data;
    },
  });

  if (!isAdmin) {
    return <Navigate to="/creative-library" replace />;
  }

  const getRoleForUser = (userId: string) => {
    const userRole = roles?.find((r) => r.user_id === userId);
    return userRole?.role || 'user';
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error(t('userMgmt.email') + ' & ' + t('userMgmt.password') + ' required');
      return;
    }
    if (formData.password.length < 6) {
      toast.error('Min. 6 characters');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
          username: formData.username || undefined,
          role: formData.role,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(`${t('userMgmt.createAccount')} ✓ — ${formData.email}`);
      setFormData({ email: '', password: '', fullName: '', username: '', role: 'user' });
      refetchProfiles();
      refetchRoles();
    } catch (err: any) {
      toast.error(err.message || 'Error');
    } finally {
      setLoading(false);
    }
  };
  const handleDeleteUser = async (userId: string, userEmail: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(`${userEmail} ${t('userMgmt.deleted')}`);
      refetchProfiles();
      refetchRoles();
    } catch (err: any) {
      toast.error(err.message || 'Error');
    }
  };

  return (
    <Layout>
      <div className="space-y-8 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('userMgmt.title')}</h1>
          <p className="text-muted-foreground mt-1">{t('userMgmt.subtitle')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              {t('userMgmt.createAccount')}
            </CardTitle>
            <CardDescription>{t('userMgmt.createAccountDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateUser} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">{t('userMgmt.fullName')}</Label>
                <Input
                  id="fullName"
                  placeholder="Jean Dupont"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">{t('userMgmt.username')}</Label>
                <Input
                  id="username"
                  placeholder="johndoe"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('userMgmt.email')} *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('userMgmt.password')} *</Label>
                <div className="flex gap-1.5">
                  <Input
                    id="password"
                    type="text"
                    placeholder="Min. 6 characters"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    minLength={6}
                    className="font-mono text-xs"
                  />
                  <Button type="button" variant="outline" size="icon" onClick={generatePassword} title={t('userMgmt.generatePassword')}>
                    <Dices className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" onClick={copyPassword} disabled={!formData.password} title={t('userMgmt.copyPassword')}>
                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">{t('userMgmt.role')}</Label>
                <Select value={formData.role} onValueChange={(v) => setFormData({ ...formData, role: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">{t('userMgmt.user')}</SelectItem>
                    <SelectItem value="admin">{t('userMgmt.admin')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UserPlus className="h-4 w-4 mr-2" />}
                  {t('userMgmt.createBtn')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {t('userMgmt.existingUsers')}
            </CardTitle>
            <CardDescription>{profiles?.length || 0} {t('userMgmt.registeredAccounts')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {profiles?.map((profile) => {
                const role = getRoleForUser(profile.id);
                return (
                  <div
                    key={profile.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                        {role === 'admin' ? (
                          <ShieldCheck className="h-4 w-4 text-primary" />
                        ) : (
                          <Shield className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{profile.full_name || t('userMgmt.noName')}</p>
                        <p className="text-xs text-muted-foreground">
                          {(profile as any).username && <span className="font-medium text-foreground">@{(profile as any).username} · </span>}
                          {profile.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={role === 'admin' ? 'default' : 'secondary'}>
                        {role === 'admin' ? t('userMgmt.admin') : t('userMgmt.user')}
                      </Badge>
                      {profile.id !== session?.user?.id && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>{t('userMgmt.confirmDelete')}</AlertDialogTitle>
                              <AlertDialogDescription>
                                {t('userMgmt.confirmDeleteDesc')} ({profile.email})
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteUser(profile.id, profile.email || '')}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                {t('common.delete')}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>
                );
              })}
              {!profiles?.length && (
                <p className="text-sm text-muted-foreground text-center py-4">{t('userMgmt.noUsers')}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
