import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';

const KEY = 'returnTo';

/** Only paths on this site: never another origin (`//evil.example`) or a full URL. */
export function safePath(path: unknown): string | undefined {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
    ? path
    : undefined;
}

/**
 * Remembers where to come back to after signing in. WorkOS always returns to the home page,
 * so the page is kept in sessionStorage and the app goes back to it once signed in.
 */
export function rememberReturnTo(path: string) {
  sessionStorage.setItem(KEY, path);
}

/** The page to go back to after signing in, if any; reading it forgets it. */
export function takeReturnTo(): string | undefined {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return safePath(path);
}

/** Starts signing in from the current page, coming back to it afterwards. */
export function useSignInFromHere(): () => void {
  const navigate = useNavigate();
  const { href } = useLocation();
  return useCallback(() => {
    void navigate({ to: '/login', search: { redirect: href } });
  }, [navigate, href]);
}
