import * as Sentry from '@sentry/react';
import { useEffect, type ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { LoadingScreen } from './loading-screen';

/**
 * Renders the app once the session is known, signed in or not: anyone can read debates, and
 * pages offer sign-in (the /login page) where it's needed. The router (and so every route
 * loader and query) mounts inside this gate, so queries know who is asking.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { status, user } = useSession();

  // Errors and traces carry the user ID only (no email; see dataCollection in lib/sentry.ts).
  useEffect(() => {
    Sentry.setUser(user ? { id: user.id } : null);
  }, [user]);

  if (status === 'loading') {
    return <LoadingScreen />;
  }
  if (status === 'error') {
    return <p className="p-8 text-sm">Can't reach the server. Check your connection and reload.</p>;
  }
  return children;
}
