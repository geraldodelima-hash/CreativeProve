import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import mciLogo from '@/assets/mci-logo.png';

export default function Login() {
  const { signIn, resetPassword, user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [loginData, setLoginData] = useState({ identifier: '', password: '' });

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    let email = loginData.identifier;

    // If it doesn't look like an email, resolve username → email via edge function
    if (!email.includes('@')) {
      const { data: resolved, error: resolveError } = await supabase.functions.invoke('resolve-username', {
        body: { username: email },
      });
      if (resolveError || !resolved?.email) {
        toast.error(t('login.usernameNotFound'));
        setLoading(false);
        return;
      }
      email = resolved.email;
    }

    const { error } = await signIn(email, loginData.password);
    if (error) {
      toast.error(error.message || 'Login failed');
    } else {
      toast.success(t('login.welcomeBack'));
    }
    setLoading(false);
  };

  const handlePasswordReset = async () => {
    const email = loginData.identifier;
    if (!email || !email.includes('@')) {
      toast.error(t('login.enterEmailForReset'));
      return;
    }

    setResetLoading(true);
    const { error } = await resetPassword(email);

    if (error) {
      toast.error(t('login.resetError'));
    } else {
      toast.success(t('login.resetSent'));
    }

    setResetLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-hero p-4">
      <Card className="w-full max-w-md shadow-card-custom border-border">
        <CardHeader className="text-center flex flex-col items-center">
          <img src={mciLogo} alt="Creative Index" className="h-16 mb-4" />
          <CardTitle>{t('login.welcome')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-identifier">{t('login.emailOrUsername')}</Label>
              <Input
                id="login-identifier"
                type="text"
                placeholder="user@email.com ou username"
                value={loginData.identifier}
                onChange={(e) => setLoginData({ ...loginData, identifier: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">{t('login.password')}</Label>
              <Input
                id="login-password"
                type="password"
                placeholder="••••••••"
                value={loginData.password}
                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t('login.login')}
            </Button>
            <Button
              type="button"
              variant="link"
              className="h-auto w-full px-0 text-sm"
              onClick={handlePasswordReset}
              disabled={resetLoading}
            >
              {resetLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t('login.forgotPassword')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
