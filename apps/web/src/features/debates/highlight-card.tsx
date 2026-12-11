import type { Tally } from '@app/shared';
import { cn } from 'cn';
import { useId } from 'react';
import { votes } from './split';
import { VoteSplit } from './vote-split';

interface HighlightCardProps {
  /** What the card picks out, e.g. "Most Cake". */
  title: string;
  /** Which side's colour the title takes; none for a neutral highlight. */
  tone?: 'a' | 'b';
  tally: Tally | null;
  sideA: string;
  sideB: string;
  /** How long its entrance waits, so a row of cards arrives one after another. */
  delayMs?: number;
}

/** One stats highlight: a named thing with its split, or a note that nothing qualifies yet. */
export function HighlightCard({
  title,
  tone,
  tally,
  sideA,
  sideB,
  delayMs = 0,
}: HighlightCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="bg-card fill-mode-both flex flex-col gap-2 rounded-xl border p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <h3
        id={titleId}
        className={cn(
          'text-xs font-semibold tracking-wider uppercase',
          tone === 'a' && 'text-side-a-text',
          tone === 'b' && 'text-side-b-text',
          !tone && 'text-muted-foreground',
        )}
      >
        {title}
      </h3>
      {tally ? (
        <>
          <p className="text-lg leading-tight font-semibold break-words">{tally.name}</p>
          <VoteSplit
            sideA={sideA}
            sideB={sideB}
            aVotes={tally.aVotes}
            bVotes={tally.bVotes}
            labelled
          />
          <p className="text-muted-foreground text-sm">
            {votes(tally.aVotes + tally.bVotes)}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">Needs a few more votes.</p>
      )}
    </section>
  );
}
