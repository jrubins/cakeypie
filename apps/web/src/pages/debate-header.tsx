import type { Debate } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { votes } from '@/features/debates/split';

const tab =
  'text-muted-foreground hover:text-foreground border-b-2 border-transparent px-1 pb-2 text-sm font-medium [&.active]:border-foreground [&.active]:text-foreground';

/** A debate's title and its Vote / Stats tabs, shared by the debate's pages. */
export function DebateHeader({ debate }: { debate: Debate }) {
  return (
    <header className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight break-words sm:text-4xl">
          <span className="text-side-a-text">{debate.sideA}</span> or{' '}
          <span className="text-side-b-text">{debate.sideB}</span>?
        </h1>
        <p className="text-muted-foreground text-sm">
          {debate.thingCount} {debate.thingCount === 1 ? 'thing' : 'things'} ·{' '}
          {votes(debate.voteCount)}
        </p>
      </div>
      <nav aria-label="Debate" className="flex gap-6 border-b">
        <Link
          to="/d/$slug"
          params={{ slug: debate.slug }}
          activeOptions={{ exact: true }}
          className={tab}
        >
          Vote
        </Link>
        <Link to="/d/$slug/stats" params={{ slug: debate.slug }} className={tab}>
          Stats
        </Link>
      </nav>
    </header>
  );
}
