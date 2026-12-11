import { LEANS, leanLabel, type Thing } from '@app/shared';
import { cn } from 'cn';
import { SplitBar } from './split-bar';

interface VoteRevealProps {
  thing: Thing;
  sideA: string;
  sideB: string;
}

const STEP_COLOURS = [
  'bg-side-a',
  'bg-side-a/60',
  'bg-muted-foreground/40',
  'bg-side-b/60',
  'bg-side-b',
] as const;

/**
 * How everyone voted on a thing, shown once the user has voted: the split between the sides,
 * then the votes at each step with the user's own outlined. The bars grow into place, and
 * glide to new heights as more votes come in.
 */
export function VoteReveal({ thing, sideA, sideB }: VoteRevealProps) {
  const counts = LEANS.map((lean) => thing.leanVotes[lean]);
  const most = Math.max(1, ...counts);

  return (
    <div className="space-y-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
      <SplitBar aVotes={thing.aVotes} bVotes={thing.bVotes} sideA={sideA} sideB={sideB} labelled />
      <div aria-hidden className="space-y-1">
        <div className="grid h-16 grid-cols-5 items-end gap-1.5">
          {LEANS.map((lean, step) => (
            <div
              key={lean}
              style={{
                height: `${Math.max(4, (100 * (counts[step] ?? 0)) / most)}%`,
                animationDelay: `${step * 60}ms`,
              }}
              className={cn(
                'origin-bottom rounded-t-sm transition-[height] duration-700 motion-safe:animate-grow-up',
                STEP_COLOURS[step],
                lean === thing.myLean &&
                  'ring-foreground ring-offset-background ring-2 ring-offset-2',
              )}
            />
          ))}
        </div>
        <div className="text-muted-foreground grid grid-cols-5 gap-1.5 text-center text-[11px] leading-tight">
          {LEANS.map((lean) => (
            <span
              key={lean}
              className={cn(lean === thing.myLean && 'text-foreground font-semibold')}
            >
              {leanLabel(lean, sideA, sideB)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
