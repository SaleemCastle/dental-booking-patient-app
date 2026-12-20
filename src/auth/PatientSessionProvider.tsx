import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { claimInvitation, revokeCurrentSession, rotateSession, signIn } from '@/src/api/client';
import { tokenStorage } from './tokenStorage';

type Status = 'loading' | 'anonymous' | 'authenticated';
type SessionContextValue = { status: Status; token: string | null; error: string | null; login: (email: string, password: string) => Promise<void>; enroll: (invite: string, password: string, confirmation: string) => Promise<void>; logout: () => Promise<void>; clearError: () => void };
const SessionContext = createContext<SessionContextValue | null>(null);

export function PatientSessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<Status>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { let active = true; void tokenStorage.read().then(async saved => {
    if (!saved) { if (active) setStatus('anonymous'); return; }
    try {
      const rotated = await rotateSession(saved);
      await tokenStorage.write(rotated.token);
      if (active) { setToken(rotated.token); setStatus('authenticated'); }
    } catch { await tokenStorage.clear(); if (active) { setToken(null); setStatus('anonymous'); } }
  }).catch(() => { if (active) setStatus('anonymous'); }); return () => { active = false; }; }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const session = await signIn(email.trim(), password, 'Patient app');
      await tokenStorage.write(session.token);
      setToken(session.token); setStatus('authenticated');
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); throw e; }
  }, []);

  const enroll = useCallback(async (invite: string, password: string, confirmation: string) => {
    setError(null);
    try {
      const session = await claimInvitation(invite.trim(), password, confirmation);
      await tokenStorage.write(session.token);
      setToken(session.token); setStatus('authenticated');
    } catch (e) { setError(e instanceof Error ? e.message : 'Enrollment could not be completed.'); throw e; }
  }, []);

  const logout = useCallback(async () => {
    const current = token;
    setToken(null); setStatus('anonymous'); setError(null);
    await tokenStorage.clear();
    if (current) { try { await revokeCurrentSession(current); } catch { /* Local logout must succeed when offline. */ } }
  }, [token]);

  const value = useMemo(() => ({ status, token, error, login, enroll, logout, clearError: () => setError(null) }), [status, token, error, login, enroll, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function usePatientSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('usePatientSession must be used within PatientSessionProvider');
  return context;
}
