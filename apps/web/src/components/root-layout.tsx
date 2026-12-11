import { Link, Outlet, type ErrorComponentProps } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { useSession } from '@/lib/session';
import { UserMenu } from './user-menu';

// Devtools are loaded only in development and never shipped in production bundles.
const Devtools = import.meta.env.DEV ? lazy(() => import('@/components/devtools')) : () => null;

export function RootLayout() {
  const { user, signOut } = useSession();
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
        {user ? <UserMenu user={user} onSignOut={() => void signOut()} /> : null}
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
