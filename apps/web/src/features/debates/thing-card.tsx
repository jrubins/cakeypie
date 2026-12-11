import { leanLabel, leanSide, type Lean, type Thing } from '@app/shared';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { LeanSlider } from './lean-slider';
import { split, votes } from './split';
import { VoteReason } from './vote-reason';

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
}: ThingCardProps) {
  const [showReasons, setShowReasons] = useState(false);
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
        <Summary thing={thing} sideA={sideA} sideB={sideB} />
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

/** What the votes add up to, from the user's point of view. */
function Summary({ thing, sideA, sideB }: { thing: Thing; sideA: string; sideB: string }) {
  const total = Object.values(thing.leanVotes).reduce((sum, n) => sum + n, 0);
  const share = split(thing.aVotes, thing.bVotes);
  const leaning =
    share.a > share.b ? (
      <>
        {share.a}% lean <strong className="text-side-a-text">{sideA}</strong>
      </>
    ) : share.b > share.a ? (
      <>
        {share.b}% lean <strong className="text-side-b-text">{sideB}</strong>
      </>
    ) : null;

  if (!thing.myLean) {
    if (total === 0) return <>No votes yet. Be the first.</>;
    return (
      <>
        {votes(total)}
        {leaning ? <>: {leaning}</> : '. It’s a dead heat'}. Where do you stand?
      </>
    );
  }
  const side = leanSide(thing.myLean);
  const others = thing.leanVotes[thing.myLean] - 1;
  return (
    <>
      You said{' '}
      <strong
        className={
          side === 'a' ? 'text-side-a-text' : side === 'b' ? 'text-side-b-text' : 'text-foreground'
        }
      >
        {leanLabel(thing.myLean, sideA, sideB)}
      </strong>
      .{' '}
      {others === 0
        ? 'You’re the first to say so.'
        : `So ${others === 1 ? 'does 1 other' : `do ${others} others`}.`}
      {leaning && total > 1 ? <> Overall, {leaning}.</> : null}
    </>
  );
}

/** The site an image came from, for its credit: "en.wikipedia.org", without "www.". */
function hostname(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}
