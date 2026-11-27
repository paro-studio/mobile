import type { Session, User } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { clearDraft } from '@/lib/drafts';
import { forgetPhone, registerPhone } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import * as auth from '@/services/auth';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  /** Undefined while loading, or if loading it failed. */
  profile: auth.Profile | undefined;
  profileError: Error | null;
  refetchProfile: () => void;
  /** True until the stored session has been read. Public data need not wait. */
  sessionLoading: boolean;
  /** Signed in, profile loaded, and no username picked yet. */
  needsUsername: boolean;
  signInWithGoogle: typeof auth.signInWithGoogle;
  /** For Google Play's review account only. */
  signInWithPassword: typeof auth.signInWithPassword;
  /**
   * Signs out on this phone. Resolves to false when the phone could not be
   * taken off this account's notifications, so the screen can say so.
   */
  signOut: () => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const profileQueryKey = (userId: string | undefined) => ['profile', 'me', userId] as const;

/**
 * Who is signed in, following three rules web learned the hard way:
 *
 * 1. The onAuthStateChange callback never awaits. supabase-js holds a lock
 *    while it runs, and another auth call inside it deadlocks the app on its
 *    loading screen. The profile loads in a query instead, outside the lock.
 * 2. INITIAL_SESSION is ignored. It can arrive empty while a stored but expired
 *    token is still refreshing, and acting on it signs people out on every
 *    open. getSession() is the real starting state.
 * 3. The query cache is cleared on sign out, or the next person on the phone
 *    sees the last person's saves and likes.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  /** Who was signed in, for the sign out event, which arrives with no session. */
  const signedInId = useRef<string | undefined>(undefined);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'INITIAL_SESSION') return;
      // Also fires when the session expires, not only on the Sign out button,
      // so the cache and the half written prompt go here too. Not awaited:
      // nothing may wait inside this callback.
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        if (signedInId.current) void clearDraft(signedInId.current);
      }
      signedInId.current = nextSession?.user.id;
      setSession(nextSession);
      setSessionLoading(false);
    });

    // Subscribe first, then read, so nothing that happens mid-read is missed.
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        signedInId.current = data.session?.user.id;
        setSession(data.session);
      })
      .catch((error) => console.error('Could not restore the session', error))
      // Always clears, even on failure, or the app waits forever.
      .finally(() => {
        if (!cancelled) setSessionLoading(false);
      });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const user = session?.user ?? null;

  // Lists loaded signed out have no heart state, and their keys do not change
  // on sign in, so reload them once the account is known.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    for (const queryKey of [['creator-prompts'], ['library'], ['search'], ['related']]) {
      queryClient.invalidateQueries({ queryKey });
    }
  }, [queryClient, userId]);

  // Keyed on the id, so a token refresh, which hands over a new session object
  // for the same user, does not reload the profile.
  const profileQuery = useQuery({
    queryKey: profileQueryKey(user?.id),
    queryFn: () => auth.ensureProfile(user!),
    enabled: !!user,
    staleTime: Infinity,
  });

  // This phone gets the signed in account's notifications. Waits for the
  // profile: a brand new account has no profile row for the first moment,
  // and the server ties a phone to one. Does nothing unless notifications
  // have been turned on.
  const profileId = user ? profileQuery.data?.id : undefined;
  useEffect(() => {
    if (profileId) void registerPhone();
  }, [profileId]);

  const signOut = async () => {
    const signedOutId = session?.user.id;
    // First, while there is still a session to prove whose phone this is.
    const phoneForgotten = await forgetPhone();
    await auth.signOut();
    // A half written prompt is private to this account, like its saves.
    if (signedOutId) await clearDraft(signedOutId);
    // Here as well as on SIGNED_OUT: a failed server sign out may never emit it.
    queryClient.clear();
    setSession(null);
    return phoneForgotten;
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile: user ? profileQuery.data : undefined,
        profileError: user ? profileQuery.error : null,
        refetchProfile: () => void profileQuery.refetch(),
        sessionLoading,
        needsUsername: !!user && !!profileQuery.data && !profileQuery.data.username,
        signInWithGoogle: auth.signInWithGoogle,
        signInWithPassword: auth.signInWithPassword,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
