import { cn } from 'cn';
import { split } from './split';

interface VoteSplitProps {
  sideA: string;
  sideB: string;
  aVotes: number;
  bVotes: number;
  /** Show each side's percentage inside the bar (needs the taller bar). */
  labelled?: boolean;
  className?: string;
}

/**
 * A bar split between the two sides in proportion to their votes. Each side grows out from
 * the split point, then glides as votes come in.
 */
export function VoteSplit({ sideA, sideB, aVotes, bVotes, labelled, className }: VoteSplitProps) {
  const share = split(aVotes, bVotes);
  const empty = aVotes + bVotes === 0;
  const label = empty ? 'No votes yet' : `${sideA} ${share.a}%, ${sideB} ${share.b}%`;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'bg-muted flex overflow-hidden rounded-full',
        labelled ? 'h-7 text-xs font-semibold' : 'h-2',
        className,
      )}
    >
      {empty ? null : (
        <>
          <div
            className={cn(
              'bg-side-a text-side-a-foreground flex origin-right items-center transition-[width] duration-700 ease-out motion-safe:animate-grow-x',
              labelled && share.a > 0 && 'pl-2.5',
            )}
            style={{ width: `${share.a}%` }}
          >
            {labelled && share.a >= 15 ? `${share.a}%` : null}
          </div>
          <div
            className={cn(
              'bg-side-b text-side-b-foreground flex origin-left items-center justify-end transition-[width] duration-700 ease-out motion-safe:animate-grow-x',
              labelled && share.b > 0 && 'pr-2.5',
            )}
            style={{ width: `${share.b}%` }}
          >
            {labelled && share.b >= 15 ? `${share.b}%` : null}
          </div>
        </>
      )}
    </div>
  );
}
