import type { Debate } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { LiveBadge } from '@/features/debates/live-badge';
import { votes } from '@/features/debates/split';
import { useSession } from '@/lib/session';

const tab =
  'text-muted-foreground hover:text-foreground border-b-2 border-transparent px-1 pb-2 text-sm font-medium transition-colors [&.active]:border-foreground [&.active]:text-foreground';

/**
 * A debate's title and its tabs, shared by the debate's pages: Vote (signed in only: signed
 * out, the debate opens on its results), Results and Stats. The pages refresh themselves, so
 * the counts here are live.
 */
export function DebateHeader({ debate }: { debate: Debate }) {
  const { user } = useSession();
  const params = { slug: debate.slug };
  return (
    <header className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight break-words sm:text-4xl">
          <span className="text-side-a-text">{debate.sideA}</span> or{' '}
          <span className="text-side-b-text">{debate.sideB}</span>?
        </h1>
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <p>
            {debate.thingCount} {debate.thingCount === 1 ? 'thing' : 'things'} ·{' '}
            {votes(debate.voteCount)}
          </p>
          <LiveBadge voteCount={debate.voteCount} />
        </div>
      </div>
      <nav aria-label="Debate" className="flex gap-6 border-b">
        {user ? (
          <Link to="/d/$slug" params={params} activeOptions={{ exact: true }} className={tab}>
            Vote
          </Link>
        ) : null}
        <Link to="/d/$slug/results" params={params} className={tab}>
          Results
        </Link>
        <Link to="/d/$slug/stats" params={params} className={tab}>
          Stats
        </Link>
      </nav>
    </header>
  );
}
