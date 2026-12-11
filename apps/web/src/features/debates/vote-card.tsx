import { leanSide, type Lean, type Thing } from '@app/shared';
import { cn } from 'cn';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { hostname } from './hostname';
import { LeanButtons } from './lean-buttons';
import { VoteReason } from './vote-reason';
import { VoteReveal } from './vote-reveal';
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

/**
 * One thing to vote on, on its own. Everyone's votes stay hidden until the user votes, so
 * they say what they think rather than follow the crowd; then a "+1" floats up, the picture
 * shrinks out of the way, the results grow in and the card asks why.
 */
export function VoteCard({
  thing,
  sideA,
  sideB,
  onVote,
  onSaveReason,
  renderReasons,
}: VoteCardProps) {
  // The button pressed, shown straight away while the vote is saved.
  const [pressed, setPressed] = useState<Lean | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const lean = pressed ?? thing.myLean;
  const voted = thing.myLean !== null;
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
        <LeanButtons
          thingName={thing.name}
          sideA={sideA}
          sideB={sideB}
          lean={lean}
          onVote={(step) => {
            setPressed(step);
            onVote(step);
          }}
        />
        {voted ? (
          <>
            <VoteReveal thing={thing} sideA={sideA} sideB={sideB} />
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
        ) : (
          <p className="text-muted-foreground text-center text-xs">
            Everyone&rsquo;s votes show once you pick.
          </p>
        )}
      </div>
    </article>
  );
}
