import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import authStore from '../store/authStore';
import { useAiSettingsStore } from '@/stores/ai-settings.store';

interface AuthContextValue {
  user: any | null;
  profile: any | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ data: any; error: null } | { data: null; error: Error }>;
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<{ data: any; error: null } | { data: null; error: Error }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<any>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<any>;
  updateProfile: (email: string, firstName: string, lastName: string) => Promise<any>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const token = authStore.getAuthToken();
        if (!token) {
          if (mounted) setLoading(false);
          return;
        }
        const res = await authStore.me();
        if (mounted && res) {
          setProfile(res);
          setUser({ id: res.id, email: res.email });
        }
      } catch (err) {
        console.error('AuthProvider init error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const onLogin = async () => {
      try {
        const meRes = await authStore.me();
        if (mounted && meRes) {
          setProfile(meRes);
          setUser({ id: meRes.id, email: meRes.email });
        }
      } catch (e) {
        console.error('auth:login handler error', e);
      }
    };

    const onLogout = () => {
      if (mounted) {
        setProfile(null);
        setUser(null);
        navigate({ to: '/login' });
      }
    };

    window.addEventListener('auth:login', onLogin as EventListener);
    window.addEventListener('auth:logout', onLogout as EventListener);

    return () => {
      mounted = false;
      window.removeEventListener('auth:login', onLogin as EventListener);
      window.removeEventListener('auth:logout', onLogout as EventListener);
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const res = await authStore.login(email, password);
    if (res && res.success && res.data?.user) {
      return { data: res.data, error: null };
    }
    return { data: null, error: new Error(res?.error || 'Sign in failed') };
  };

  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    const res = await authStore.register({ email, password, first_name: firstName, last_name: lastName });
    if (res && res.success && res.data?.user) {
      return { data: res.data, error: null };
    }
    return { data: null, error: new Error(res?.error || 'Sign up failed') };
  };

  const signOut = async () => {
    await authStore.logout();
    setProfile(null);
    setUser(null);
    useAiSettingsStore.getState().clear();
  };

  const resetPassword = async (email: string) => {
    return await authStore.forgotPassword(email);
  };

  const changePassword = async (oldPassword: string, newPassword: string) => {
    return await authStore.changePassword(oldPassword, newPassword);
  };

  const updateProfile = async (email: string, firstName: string, lastName: string) => {
    const res = await authStore.updateProfile(email, firstName, lastName);
    if (res && res.success && res.data) {
      setProfile(res.data);
      setUser({ id: res.data.id, email: res.data.email });
    }
    return res;
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signUp, signOut, resetPassword, changePassword, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider');
  return ctx;
}
