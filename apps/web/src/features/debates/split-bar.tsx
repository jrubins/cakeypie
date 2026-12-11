import { split } from './split';

interface SplitBarProps {
  aVotes: number;
  bVotes: number;
  sideA: string;
  sideB: string;
  /** Show each side's share above the bar ("58% Cake"), not just beside it. */
  labelled?: boolean;
}

/**
 * How a thing's votes split between the two sides, as a bar that grows in from the middle
 * and glides to the new split as votes come in. Things nobody has picked a side on get an
 * empty track.
 */
export function SplitBar({ aVotes, bVotes, sideA, sideB, labelled = false }: SplitBarProps) {
  const share = split(aVotes, bVotes);
  const empty = aVotes + bVotes === 0;
  const description = empty ? 'No sides picked yet' : `${share.a}% ${sideA}, ${share.b}% ${sideB}`;

  return (
    <div className="space-y-1">
      {labelled && !empty ? (
        <div aria-hidden className="flex justify-between gap-3 text-sm font-semibold tabular-nums">
          <span className="text-side-a-text break-words">
            {share.a}% {sideA}
          </span>
          <span className="text-side-b-text text-right break-words">
            {share.b}% {sideB}
          </span>
        </div>
      ) : null}
      <div
        role="img"
        aria-label={description}
        className="bg-muted flex h-2.5 overflow-hidden rounded-full"
      >
        {empty ? null : (
          <>
            <div
              className="bg-side-a origin-right transition-[width] duration-700 ease-out motion-safe:animate-grow-x"
              style={{ width: `${share.a}%` }}
            />
            <div
              className="bg-side-b origin-left transition-[width] duration-700 ease-out motion-safe:animate-grow-x"
              style={{ width: `${share.b}%` }}
            />
          </>
        )}
      </div>
    </div>
  );
}
