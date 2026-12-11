import type { Side, Thing } from '@app/shared';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { split, votes } from './split';
import { VoteSplit } from './vote-split';

interface ThingCardProps {
  thing: Thing;
  sideA: string;
  sideB: string;
  /** Vote for a side, or `null` to take the vote back. */
  onVote: (side: Side | null) => void;
  disabled?: boolean;
}

/**
 * One thing in a debate: its picture (if it has one, credited to the page it came from), a
 * button per side (pressed for the user's vote; pressing it again takes the vote back), the
 * split so far and, once the user has voted, how many agree.
 */
export function ThingCard({ thing, sideA, sideB, onVote, disabled }: ThingCardProps) {
  const total = thing.aVotes + thing.bVotes;
  const share = split(thing.aVotes, thing.bVotes);
  const sides = [
    {
      side: 'a',
      name: sideA,
      count: thing.aVotes,
      pressed: 'bg-side-a text-side-a-foreground hover:bg-side-a/90 hover:text-side-a-foreground',
    },
    {
      side: 'b',
      name: sideB,
      count: thing.bVotes,
      pressed: 'bg-side-b text-side-b-foreground hover:bg-side-b/90 hover:text-side-b-foreground',
    },
  ] as const;

  return (
    <article
      aria-labelledby={`thing-${thing.id}`}
      className="bg-card space-y-3 overflow-hidden rounded-xl border px-4 py-3"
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
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`thing-${thing.id}`} className="mr-auto font-medium break-words">
          {thing.name}
        </h3>
        <div className="flex gap-2">
          {sides.map(({ side, name, count, pressed }) => {
            const mine = thing.myVote === side;
            return (
              <Button
                key={side}
                variant="outline"
                aria-pressed={mine}
                disabled={disabled}
                onClick={() => onVote(mine ? null : side)}
                className={cn(
                  'h-11 min-w-20 rounded-full',
                  mine && `border-transparent ${pressed}`,
                )}
              >
                {name}
                <span className={cn('tabular-nums', !mine && 'text-muted-foreground')}>
                  {count}
                  <span className="sr-only"> {count === 1 ? 'vote' : 'votes'}</span>
                </span>
              </Button>
            );
          })}
        </div>
      </div>
      <VoteSplit sideA={sideA} sideB={sideB} aVotes={thing.aVotes} bVotes={thing.bVotes} />
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {thing.myVote ? (
          <>
            You said{' '}
            <strong className={thing.myVote === 'a' ? 'text-side-a-text' : 'text-side-b-text'}>
              {thing.myVote === 'a' ? sideA : sideB}
            </strong>
            . {agreement(thing.myVote === 'a' ? share.a : share.b, total)}
          </>
        ) : total === 0 ? (
          'No votes yet. Be the first.'
        ) : (
          `${votes(total)} so far. Which is it?`
        )}
      </p>
    </article>
  );
}

/** The site an image came from, for its credit: "en.wikipedia.org", without "www.". */
function hostname(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}

function agreement(percent: number, total: number): string {
  if (total === 1) return 'You’re the first to vote.';
  if (percent === 100) return 'Everyone agrees.';
  if (percent > 50) return `So do ${percent}% of people.`;
  if (percent === 50) return "It's a dead heat.";
  return `Only ${percent}% agree.`;
}
