import { getRouteApi, useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { LoadingScreen } from '@/components/loading-screen';
import { SignInScreen } from '@/components/sign-in-screen';
import { rememberReturnTo } from '@/lib/return-to';
import { useSession } from '@/lib/session';

const route = getRouteApi('/login');

/**
 * Signs in, then goes back to `redirect` (or home). With WorkOS this redirects straight to
 * AuthKit, which is also where WorkOS's "Initiate login URI" points.
 */
export function LoginPage() {
  const { redirect = '/' } = route.useSearch();
  const { status, signInMode, signIn } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'signed-out' && signInMode === 'workos') {
      rememberReturnTo(redirect);
      void signIn();
    }
    if (status === 'signed-in') router.history.replace(redirect);
  }, [status, signInMode, signIn, redirect, router]);

  if (status === 'signed-in' || signInMode === 'workos') return <LoadingScreen inline />;
  if (signInMode === 'none') {
    return <p className="text-muted-foreground text-sm">Sign-in is not configured.</p>;
  }
  return <SignInScreen provider="dev" onSignIn={signIn} />;
}
