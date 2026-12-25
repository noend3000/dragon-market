import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../integrations/supabase/client';
import { rpc } from '../../services/api';
import type { Account } from '../../types';

interface Auth {
  ready: boolean; userId: string | null; account: Account | null; accountError: unknown;
  signIn: (next?: string) => Promise<void>; signOut: () => Promise<void>;
}
const Context = createContext<Auth>(null!);
export const useAuth = () => useContext(Context);
const NEXT = 'dragon-market:next';

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Fires once on load with the saved session, then on every sign-in, refresh and sign-out.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user.id ?? null);
      setReady(true);
      if (event === 'SIGNED_OUT') client.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const account = useQuery({ queryKey: ['account', userId], queryFn: () => rpc<Account | null>('my_account'), enabled: !!userId });

  const signIn = async (next = '/') => {
    try { sessionStorage.setItem(NEXT, next); } catch { /* private browsing: go to the homepage afterwards */ }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
  };
  const signOut = async () => { const { error } = await supabase.auth.signOut({ scope: 'local' }); if (error) throw error; };

  return (
    <Context.Provider value={{ ready, userId, account: account.data ?? null, accountError: account.error, signIn, signOut }}>{children}</Context.Provider>
  );
}

export function takeNextPath() {
  try {
    const next = sessionStorage.getItem(NEXT);
    sessionStorage.removeItem(NEXT);
    if (next && /^\/(?![/\\])/.test(next)) return next; // only paths on this site
  } catch { /* fall through */ }
  return '/';
}
