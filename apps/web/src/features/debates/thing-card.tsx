import { leanSide, type Lean, type Thing } from '@app/shared';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { hostname } from './hostname';
import { LeanSlider } from './lean-slider';
import { VoteReason } from './vote-reason';
import { VoteSummary } from './vote-summary';

interface ThingCardProps {
  thing: Thing;
  sideA: string;
  sideB: string;
  /** Vote at a step of the slider, or `null` to take the vote back. */
  onVote: (lean: Lean | null) => void;
  /** Saves the reason for the user's vote (empty removes it). */
  onSaveReason: (reason: string) => Promise<unknown>;
  /** The voters' reasons, rendered only once someone opens them. */
  renderReasons: () => ReactNode;
  /** Start with the reasons open (when the user asked to see them all). */
  reasonsOpen?: boolean;
}

/**
 * One thing in a debate: its picture (if it has one, credited to the page it came from), a
 * slider to vote from definitely one side to definitely the other, with how everyone voted,
 * and the reasons voters gave. Once the user has voted, it asks them why.
 */
export function ThingCard({
  thing,
  sideA,
  sideB,
  onVote,
  onSaveReason,
  renderReasons,
  reasonsOpen = false,
}: ThingCardProps) {
  const [showReasons, setShowReasons] = useState(reasonsOpen);
  // Set once the user votes here, so the card asks why right after (not on every visit).
  const [justVoted, setJustVoted] = useState(false);
  const reasonsId = `thing-${thing.id}-reasons`;

  return (
    <article
      aria-labelledby={`thing-${thing.id}`}
      className="bg-card flex flex-col gap-3 overflow-hidden rounded-xl border px-4 py-3"
    >
      {thing.imageUrl ? (
        <div className="-mx-4 -mt-3">
          <img
            src={thing.imageUrl}
            alt={thing.name}
            loading="lazy"
            decoding="async"
            className="bg-muted aspect-[16/10] max-h-72 w-full object-contain"
          />
          {thing.sourceUrl ? (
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
        </div>
      ) : null}
      <h3 id={`thing-${thing.id}`} className="font-medium break-words">
        {thing.name}
      </h3>
      <LeanSlider
        thingName={thing.name}
        sideA={sideA}
        sideB={sideB}
        lean={thing.myLean}
        leanVotes={thing.leanVotes}
        onChange={(lean) => {
          setJustVoted(true);
          onVote(lean);
        }}
      />
      <p className="text-muted-foreground text-sm" aria-live="polite">
        <VoteSummary thing={thing} sideA={sideA} sideB={sideB} />
      </p>
      {thing.myLean ? (
        <>
          <VoteReason
            key={thing.myLean}
            reason={thing.myReason}
            side={leanSide(thing.myLean)}
            ask={justVoted}
            onSave={onSaveReason}
          />
          <Button
            variant="link"
            className="text-muted-foreground h-auto self-start p-0 text-[13px]"
            onClick={() => onVote(null)}
          >
            Take back my vote
          </Button>
        </>
      ) : null}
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
            {thing.reasonCount} {thing.reasonCount === 1 ? 'reason' : 'reasons'}
          </Button>
          {showReasons ? (
            <div id={reasonsId} className="border-t pt-2.5">
              {renderReasons()}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
