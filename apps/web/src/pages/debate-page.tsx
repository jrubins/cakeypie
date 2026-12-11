import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, Navigate, getRouteApi } from '@tanstack/react-router';
import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AddThingForm } from '@/features/debates/add-thing-form';
import {
  LIVE_REFRESH_MS,
  debateQueryOptions,
  thingsQueryOptions,
  useAddThing,
  useVote,
} from '@/features/debates/queries';
import { ThingReasons } from '@/features/debates/thing-reasons';
import { VoteCard } from '@/features/debates/vote-card';
import { keptReason, nextToVote, votedCount } from '@/features/debates/vote-queue';
import { useSession } from '@/lib/session';
import { DebateHeader } from './debate-header';

const route = getRouteApi('/d/$slug/');

/** How long a card takes to leave before the next one comes in. */
const LEAVE_MS = 250;

/** The Vote tab. Voting needs an account, so signed out, the debate opens on its results. */
export function DebatePage() {
  const { slug } = route.useParams();
  const { user } = useSession();
  if (!user) return <Navigate to="/d/$slug/results" params={{ slug }} replace />;
  return <VotePage slug={slug} />;
}

/**
 * One thing at a time to vote on, starting with those the user hasn't voted on. After a vote
 * the card shows how everyone voted and asks why; Next (or Skip, before voting) flicks it
 * away and brings in the next.
 */
function VotePage({ slug }: { slug: string }) {
  const { data: debate } = useSuspenseQuery({
    ...debateQueryOptions(slug),
    refetchInterval: LIVE_REFRESH_MS,
  });
  const { data: things } = useSuspenseQuery({
    ...thingsQueryOptions(slug),
    refetchInterval: LIVE_REFRESH_MS,
  });
  const addThing = useAddThing(slug);
  const vote = useVote(slug);
  const failure = addThing.error ?? vote.error;
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The card stays put until the user moves on: voting on it, or new things arriving, don't
  // swap it for another.
  const [shownId, setShownId] = useState<number | null>(null);
  const shown = things.find((thing) => thing.id === shownId) ?? nextToVote(things, skipped);
  if (shown && shown.id !== shownId) setShownId(shown.id);
  const upNext = shown ? nextToVote(things, new Set([...skipped, shown.id])) : undefined;
  const voted = votedCount(things);

  const moveOn = () => {
    if (!shown || leaving) return;
    const { id, myLean } = shown;
    const go = () => {
      if (myLean === null) setSkipped((before) => new Set([...before, id]));
      setShownId(null);
      setLeaving(false);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    setLeaving(true);
    timer.current = setTimeout(go, LEAVE_MS);
  };

  const addForm = (
    <AddThingForm
      sideA={debate.sideA}
      sideB={debate.sideB}
      onSubmit={async ({ name, side }) => {
        await addThing.mutateAsync({ name, lean: side === 'a' ? 'definitely_a' : 'definitely_b' });
        setAdding(false);
      }}
    />
  );

  return (
    <div className="space-y-5">
      <DebateHeader debate={debate} />
      {things.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-muted-foreground flex items-center justify-between gap-3 text-xs">
            <span>
              {voted} of {things.length} voted on
            </span>
            {adding ? null : (
              <Button
                variant="link"
                className="text-foreground h-auto p-0 text-xs"
                onClick={() => setAdding(true)}
              >
                + Add a thing
              </Button>
            )}
          </div>
          <div aria-hidden className="bg-muted h-1 overflow-hidden rounded-full">
            <div
              className="bg-foreground h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${(100 * voted) / things.length}%` }}
            />
          </div>
        </div>
      ) : null}
      {adding ? addForm : null}
      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          That didn&rsquo;t work: {failure.message}
        </p>
      ) : null}

      {shown ? (
        <div className="space-y-3">
          <div
            key={shown.id}
            className={cn(
              leaving
                ? 'fill-mode-forwards motion-safe:animate-out motion-safe:fade-out motion-safe:slide-out-to-left-16 motion-safe:spin-out-3 motion-safe:duration-250'
                : 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-16 motion-safe:duration-300',
            )}
          >
            <VoteCard
              thing={shown}
              sideA={debate.sideA}
              sideB={debate.sideB}
              onVote={(lean) =>
                vote.mutate({ thingId: shown.id, lean, reason: keptReason(shown, lean) })
              }
              onSaveReason={(reason) =>
                vote.mutateAsync({ thingId: shown.id, lean: shown.myLean, reason })
              }
              renderReasons={() => (
                <ThingReasons thingId={shown.id} sideA={debate.sideA} sideB={debate.sideB} />
              )}
            />
          </div>
          {shown.myLean ? (
            <Button size="lg" className="h-12 w-full text-base" onClick={moveOn}>
              {upNext ? `Next: ${upNext.name}` : 'Done'} <span aria-hidden>→</span>
            </Button>
          ) : (
            <Button variant="ghost" className="text-muted-foreground w-full" onClick={moveOn}>
              Skip for now <span aria-hidden>→</span>
            </Button>
          )}
        </div>
      ) : things.length === 0 ? (
        <>
          <p className="text-muted-foreground text-sm">Nothing to vote on yet.</p>
          {adding ? null : addForm}
        </>
      ) : (
        <section
          aria-label="All done"
          className="bg-muted/40 space-y-3 rounded-2xl border p-6 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95"
        >
          {skipped.size > 0 ? (
            <>
              <p className="text-lg font-semibold">
                You skipped {skipped.size} {skipped.size === 1 ? 'thing' : 'things'}.
              </p>
              <Button onClick={() => setSkipped(new Set())}>
                Go back to {skipped.size === 1 ? 'it' : 'them'}
              </Button>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">You&rsquo;ve voted on everything.</p>
              <p className="text-muted-foreground text-sm">
                New things show up here as people add them.
              </p>
            </>
          )}
          <p>
            <Link
              to="/d/$slug/results"
              params={{ slug }}
              className="text-sm font-medium underline underline-offset-4"
            >
              See how everyone voted
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
