import type { Debate } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  debatesQueryOptions,
  originalDebateQueryOptions,
  useStartDebate,
} from '@/features/debates/queries';
import { votes } from '@/features/debates/split';
import { StartDebateForm } from '@/features/debates/start-debate-form';
import { useSignInFromHere } from '@/lib/return-to';
import { useSession } from '@/lib/session';

export function HomePage() {
  const { data: debates } = useSuspenseQuery(debatesQueryOptions);
  const startDebate = useStartDebate();
  const navigate = useNavigate();
  const { user } = useSession();
  const signIn = useSignInFromHere();
  const { data: original } = useSuspenseQuery(originalDebateQueryOptions);
  const others = debates.filter((d) => d.id !== original.id);

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">Settle it.</h1>
        <p className="text-muted-foreground max-w-prose text-pretty">
          Is a Jaffa Cake a cake or a biscuit? Is a hot dog a sandwich? Vote on what things really
          are, and see how everyone else voted.
        </p>
      </section>

      <Link
        to="/d/$slug"
        params={{ slug: original.slug }}
        className="bg-card hover:border-foreground/30 focus-visible:ring-ring/50 group block space-y-4 rounded-2xl border p-6 transition-colors outline-none focus-visible:ring-[3px]"
      >
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          The original
        </p>
        <h2 className="text-3xl font-bold tracking-tight">
          <span className="text-side-a-text">{original.sideA}</span> or{' '}
          <span className="text-side-b-text">{original.sideB}</span>?
        </h2>
        <p className="text-muted-foreground text-sm">
          {counts(original)} <span className="text-foreground group-hover:underline">Vote now</span>
        </p>
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Start your own debate</h2>
          </CardTitle>
          <CardDescription>Any two sides. Then add things for people to vote on.</CardDescription>
        </CardHeader>
        <CardContent>
          {user ? (
            <>
              <StartDebateForm
                onSubmit={async (values) => {
                  const debate = await startDebate.mutateAsync(values);
                  await navigate({ to: '/d/$slug', params: { slug: debate.slug } });
                }}
              />
              {startDebate.isError ? (
                <p role="alert" className="text-destructive mt-3 text-sm">
                  Couldn&rsquo;t start that debate: {startDebate.error.message}
                </p>
              ) : null}
            </>
          ) : (
            <SignInPrompt message="Sign in to start a debate." onSignIn={signIn} />
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Newest debates</h2>
        {others.length === 0 ? (
          <p className="text-muted-foreground text-sm">None yet. Start the first one above.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {others.map((debate) => (
              <li key={debate.id}>
                <Link
                  to="/d/$slug"
                  params={{ slug: debate.slug }}
                  className="bg-card hover:border-foreground/30 focus-visible:ring-ring/50 block h-full space-y-1 rounded-xl border p-4 transition-colors outline-none focus-visible:ring-[3px]"
                >
                  <span className="block font-semibold break-words">
                    {debate.sideA} <span className="text-muted-foreground font-normal">vs</span>{' '}
                    {debate.sideB}
                  </span>
                  <span className="text-muted-foreground block text-sm">{counts(debate)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function counts(debate: Debate): string {
  const things = `${debate.thingCount} ${debate.thingCount === 1 ? 'thing' : 'things'}`;
  return `${things} · ${votes(debate.voteCount)}`;
}
