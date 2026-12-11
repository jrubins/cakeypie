import { leanLabel, leanSide, type Lean, type Thing } from '@app/shared';
import { cn } from 'cn';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { hostname } from './hostname';
import { LeanSlider } from './lean-slider';
import { SplitBar } from './split-bar';
import { VoteReason } from './vote-reason';
import { VoteSummary } from './vote-summary';

interface VoteCardProps {
  thing: Thing;
  sideA: string;
  sideB: string;
  onVote: (lean: Lean) => void;
  /** Saves the reason for the user's vote (empty removes it). */
  onSaveReason: (reason: string) => Promise<unknown>;
  /** The voters' reasons, rendered only once someone opens them. */
  renderReasons: () => ReactNode;
}

/** How long a first pick waits before it's locked in as a vote. */
const LOCK_IN_MS = 2000;

const NO_VOTES: Record<Lean, number> = {
  definitely_a: 0,
  mostly_a: 0,
  undecided: 0,
  mostly_b: 0,
  definitely_b: 0,
};

/**
 * One thing to vote on, on its own, on the slider. Everyone's votes stay hidden until the
 * user votes, so they say what they think rather than follow the crowd. A first pick locks in
 * as a vote after a moment, while a ring fills round the handle; touching the slider again
 * holds it, so a stray drag doesn't give the results away. Then a "+1" floats
 * up, the picture shrinks out of the way, the bars above the slider grow in with the split,
 * and the card asks why.
 */
export function VoteCard({
  thing,
  sideA,
  sideB,
  onVote,
  onSaveReason,
  renderReasons,
}: VoteCardProps) {
  const [showReasons, setShowReasons] = useState(false);
  // Where the user put the slider before locking in their first vote.
  const [choice, setChoice] = useState<Lean | null>(null);
  // Whether the user has hold of the slider, which pauses the lock-in.
  const [holding, setHolding] = useState(false);
  const voted = thing.myLean !== null;
  const counting = !voted && choice !== null && !holding;
  const lockIn = useEffectEvent(() => {
    if (choice) onVote(choice);
  });
  useEffect(() => {
    if (!counting) return;
    const timer = setTimeout(lockIn, LOCK_IN_MS);
    return () => clearTimeout(timer);
  }, [counting, choice]);
  const side = thing.myLean ? leanSide(thing.myLean) : null;
  const reasonsId = `vote-${thing.id}-reasons`;

  return (
    <article
      aria-labelledby={`vote-${thing.id}`}
      className="bg-card relative overflow-hidden rounded-2xl border shadow-sm"
    >
      {thing.imageUrl ? (
        <div
          className={cn(
            'bg-muted overflow-hidden transition-[height] duration-500 ease-out',
            voted ? 'h-24' : 'h-56 sm:h-72',
          )}
        >
          <img
            src={thing.imageUrl}
            alt={thing.name}
            decoding="async"
            className="size-full object-contain"
          />
        </div>
      ) : null}
      {thing.imageUrl && thing.sourceUrl ? (
        <p className="text-muted-foreground px-4 pt-1 text-right text-xs">
          Image:{' '}
          <a
            href={thing.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="hover:text-foreground underline underline-offset-2"
          >
            {hostname(thing.sourceUrl)}
          </a>
        </p>
      ) : null}
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="space-y-0.5">
          <h2 id={`vote-${thing.id}`} className="text-2xl font-semibold tracking-tight break-words">
            {thing.name}
          </h2>
          {voted ? null : (
            <p className="text-muted-foreground text-sm">
              Is it {sideA} or {sideB}?
            </p>
          )}
        </div>
        {side ? (
          <span
            key={thing.myLean}
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-4 right-4 rounded-full px-3 py-1 text-sm font-bold opacity-0 motion-safe:animate-float-up',
              side === 'a'
                ? 'bg-side-a text-side-a-foreground'
                : 'bg-side-b text-side-b-foreground',
            )}
          >
            +1 {side === 'a' ? sideA : sideB}
          </span>
        ) : null}
        <LeanSlider
          thingName={thing.name}
          sideA={sideA}
          sideB={sideB}
          lean={thing.myLean ?? choice}
          // Until the user votes, the bars above the slider stay flat; then they grow in.
          leanVotes={voted ? thing.leanVotes : NO_VOTES}
          // Once they've voted, moving the slider changes their vote straight away.
          onChange={voted ? onVote : setChoice}
          onHold={setHolding}
          countdownMs={counting ? LOCK_IN_MS : null}
        />
        {voted ? (
          <>
            <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
              <SplitBar
                aVotes={thing.aVotes}
                bVotes={thing.bVotes}
                sideA={sideA}
                sideB={sideB}
                labelled
              />
            </div>
            <p className="text-muted-foreground text-sm" aria-live="polite">
              <VoteSummary thing={thing} sideA={sideA} sideB={sideB} />
            </p>
            <VoteReason
              key={thing.myLean}
              reason={thing.myReason}
              side={side}
              ask
              onSave={onSaveReason}
            />
            {thing.reasonCount > 0 ? (
              <div className="space-y-2.5">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={showReasons}
                  aria-controls={reasonsId}
                  onClick={() => setShowReasons((open) => !open)}
                  className="-ml-2 h-8 px-2"
                >
                  <span aria-hidden>{showReasons ? '▾' : '▸'}</span>
                  What others said ({thing.reasonCount})
                </Button>
                {showReasons ? (
                  <div id={reasonsId} className="border-t pt-2.5">
                    {renderReasons()}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : choice ? (
          <p className="text-muted-foreground text-center text-xs" aria-live="polite">
            {holding ? (
              'Let go to pick.'
            ) : (
              <>
                Locking in{' '}
                <strong className={cn('font-semibold', leanTone(choice))}>
                  {leanLabel(choice, sideA, sideB)}
                </strong>
                &hellip; slide to change
              </>
            )}
          </p>
        ) : (
          <p className="text-muted-foreground text-center text-xs">
            Slide or tap to vote. Everyone&rsquo;s votes show once you do.
          </p>
        )}
      </div>
    </article>
  );
}

/** The text colour of a step's side. */
function leanTone(lean: Lean): string {
  const side = leanSide(lean);
  if (side === 'a') return 'text-side-a-text';
  if (side === 'b') return 'text-side-b-text';
  return 'text-foreground';
}
