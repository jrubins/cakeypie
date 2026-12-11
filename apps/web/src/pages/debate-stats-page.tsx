import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, getRouteApi } from '@tanstack/react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { HighlightCard } from '@/features/debates/highlight-card';
import { MostVotedChart } from '@/features/debates/most-voted-chart';
import {
  LIVE_REFRESH_MS,
  debateQueryOptions,
  statsQueryOptions,
  thingsQueryOptions,
} from '@/features/debates/queries';
import { split } from '@/features/debates/split';
import { yourTake } from '@/features/debates/your-take';
import { YourTakeCard } from '@/features/debates/your-take-card';
import { useSession } from '@/lib/session';
import { DebateHeader } from './debate-header';

const route = getRouteApi('/d/$slug/stats');

export function DebateStatsPage() {
  const { slug } = route.useParams();
  const live = { refetchInterval: LIVE_REFRESH_MS };
  const { data: debate } = useSuspenseQuery({ ...debateQueryOptions(slug), ...live });
  const { data: stats } = useSuspenseQuery({ ...statsQueryOptions(slug), ...live });
  const { data: things } = useSuspenseQuery({ ...thingsQueryOptions(slug), ...live });
  const { user } = useSession();
  const unvoted = things.filter((thing) => thing.myLean === null).length;
  const { sideA, sideB } = debate;
  const share = split(stats.totals.aVotes, stats.totals.bVotes);
  const tiles = [
    { label: 'votes', value: String(stats.totals.votes), tone: 'text-foreground' },
    { label: `say ${sideA}`, value: `${share.a}%`, tone: 'text-side-a-text' },
    { label: `say ${sideB}`, value: `${share.b}%`, tone: 'text-side-b-text' },
  ];

  return (
    <div className="space-y-6">
      <DebateHeader debate={debate} />
      <dl className="grid grid-cols-3 gap-3">
        {tiles.map(({ label, value, tone }) => (
          <div key={label} className="bg-card flex flex-col-reverse rounded-xl border p-4">
            <dt className="text-muted-foreground text-sm break-words">{label}</dt>
            <dd className={`text-3xl font-bold tabular-nums ${tone}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-label="Highlights" className="grid gap-3 sm:grid-cols-3">
        <HighlightCard title={`Most ${sideA}`} tone="a" tally={stats.mostA} {...debate} />
        <HighlightCard title={`Most ${sideB}`} tone="b" tally={stats.mostB} {...debate} />
        <HighlightCard title="Most divisive" tally={stats.mostDivisive} {...debate} />
      </section>
      {user ? (
        <YourTakeCard
          take={yourTake(things)}
          sideA={sideA}
          sideB={sideB}
          voteLink={
            unvoted > 0 ? (
              <Link
                to="/d/$slug"
                params={{ slug }}
                className="font-medium underline underline-offset-4"
              >
                {unvoted} {unvoted === 1 ? 'thing' : 'things'} left to vote on
              </Link>
            ) : undefined
          }
        />
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Most voted</h2>
          </CardTitle>
          <CardDescription>
            How the votes split for the {stats.mostVoted.length || ''} things with the most votes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MostVotedChart sideA={sideA} sideB={sideB} tallies={stats.mostVoted} />
        </CardContent>
      </Card>
    </div>
  );
}
