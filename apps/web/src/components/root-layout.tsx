import {
  Link,
  Outlet,
  useLocation,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { lazy, Suspense, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { takeReturnTo, useSignInFromHere } from '@/lib/return-to';
import { useSession } from '@/lib/session';
import { UserMenu } from './user-menu';

// Devtools are loaded only in development and never shipped in production bundles.
const Devtools = import.meta.env.DEV ? lazy(() => import('@/components/devtools')) : () => null;

export function RootLayout() {
  const { user, signInMode, signOut } = useSession();
  const signInFromHere = useSignInFromHere();
  const router = useRouter();
  const onLoginPage = useLocation({ select: (location) => location.pathname === '/login' });

  // Back from WorkOS (which always returns home): go to the page sign-in started from.
  useEffect(() => {
    if (!user) return;
    const returnTo = takeReturnTo();
    if (returnTo) router.history.replace(returnTo);
  }, [user, router]);
  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <header className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link to="/" className="text-lg font-bold tracking-tight">
          Cakey<span className="text-side-a-text">Pie</span>
        </Link>
        <nav aria-label="Main" className="flex gap-4 text-sm">
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className="text-muted-foreground hover:text-foreground [&.active]:text-foreground"
          >
            Debates
          </Link>
        </nav>
        {user ? (
          <UserMenu user={user} onSignOut={() => void signOut()} />
        ) : signInMode === 'none' || onLoginPage ? null : (
          <Button variant="outline" size="sm" className="ml-auto" onClick={signInFromHere}>
            Sign in
          </Button>
        )}
      </header>
      <main>
        <Outlet />
      </main>
      <Suspense>
        <Devtools />
      </Suspense>
    </div>
  );
}

export function RootError({ error, reset }: ErrorComponentProps) {
  return (
    <div className="space-y-3">
      <p className="font-medium">Something went wrong.</p>
      <p className="text-muted-foreground text-sm">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="space-y-3">
      <p className="font-medium">Nothing here.</p>
      <p className="text-muted-foreground text-sm">
        That page or debate doesn&rsquo;t exist.{' '}
        <Link to="/" className="text-foreground underline underline-offset-4">
          See all debates
        </Link>
      </p>
    </div>
  );
}
