import { LEANS, leanLabel, type Lean } from '@app/shared';
import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';

interface LeanSliderProps {
  /** What the slider is about, for its accessible name. */
  thingName: string;
  sideA: string;
  sideB: string;
  /** The signed-in user's vote, or null if they haven't voted. */
  lean: Lean | null;
  /** Everyone's votes at each step. */
  leanVotes: Record<Lean, number>;
  /** Called once the user lets go of the slider (or stops pressing keys) on a step. */
  onChange: (lean: Lean) => void;
  /** Told when the user takes hold of the slider (true) and lets go again (false). */
  onHold?: (holding: boolean) => void;
  /** Draws a ring round the handle that fills over this many milliseconds. */
  countdownMs?: number | null;
}

/** The countdown ring's circumference: 2π × its 18px radius. */
const RING = 113.1;

const MIDDLE = 2;
/** How long keyboard changes settle before they're saved, so arrowing across saves once. */
const SETTLE_MS = 400;

const BAR_COLOURS = [
  'bg-side-a',
  'bg-side-a',
  'bg-muted-foreground',
  'bg-side-b',
  'bg-side-b',
] as const;

/**
 * A five-step slider from definitely one side to definitely the other, with how everyone voted
 * at each step above it and an arrow at the average. Before the user votes, its handle waits
 * in the middle, dashed; tapping or dragging anywhere (or the arrow keys) votes.
 */
export function LeanSlider({
  thingName,
  sideA,
  sideB,
  lean,
  leanVotes,
  onChange,
  onHold,
  countdownMs = null,
}: LeanSliderProps) {
  const voted = lean === null ? null : LEANS.indexOf(lean);
  // Where the handle is while the user moves it, until their vote comes back.
  const [draft, setDraft] = useState<number | null>(null);
  const [shownLean, setShownLean] = useState(lean);
  if (shownLean !== lean) {
    setShownLean(lean);
    setDraft(null);
  }
  const position = draft ?? voted ?? MIDDLE;
  const dragging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Votes for a step, unless it's the vote already cast. */
  const commit = (step: number) => {
    clearTimeout(timer.current);
    onHold?.(false);
    if (step !== voted) onChange(LEANS[step] ?? 'undecided');
  };

  const counts = LEANS.map((step) => leanVotes[step]);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const most = Math.max(1, ...counts);
  const average = total === 0 ? null : counts.reduce((sum, n, i) => sum + n * i, 0) / total;
  // Steps sit at the centres of five equal columns: 10%, 30% … 90% across.
  const across = (step: number) => `${10 + step * 20}%`;

  return (
    <div className="space-y-1">
      <div aria-hidden className="grid h-11 grid-cols-5 items-end gap-1.5">
        {counts.map((count, step) => (
          <div
            key={LEANS[step]}
            title={`${leanLabel(LEANS[step] ?? 'undecided', sideA, sideB)}: ${count}`}
            className={cn(
              'rounded-t-sm transition-[height] duration-500',
              BAR_COLOURS[step],
              step === voted ? 'opacity-90' : 'opacity-30',
            )}
            style={{ height: count === 0 ? '2px' : `${Math.max(8, (100 * count) / most)}%` }}
          />
        ))}
      </div>
      <div className="relative pt-4">
        {average === null ? null : (
          <span
            aria-hidden
            className="text-muted-foreground absolute top-0 -translate-x-1/2 text-[11px] leading-none after:mx-auto after:mt-px after:block after:size-0 after:border-x-4 after:border-t-4 after:border-x-transparent after:border-t-current"
            style={{ left: across(average) }}
          >
            average
          </span>
        )}
        {countdownMs === null ? null : (
          <svg
            key={`${position} ${countdownMs}`}
            aria-hidden
            viewBox="0 0 40 40"
            className="pointer-events-none absolute top-[10px] size-10 -translate-x-1/2 -rotate-90"
            style={{ left: across(position) }}
          >
            <circle
              cx="20"
              cy="20"
              r="18"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING}
              className={cn(
                'motion-safe:animate-countdown',
                position < MIDDLE && 'stroke-side-a',
                position === MIDDLE && 'stroke-muted-foreground',
                position > MIDDLE && 'stroke-side-b',
              )}
              style={{ animationDuration: `${countdownMs}ms` }}
            />
          </svg>
        )}
        <input
          type="range"
          min={0}
          max={LEANS.length - 1}
          step={1}
          value={position}
          onPointerDown={() => {
            dragging.current = true;
            onHold?.(true);
          }}
          // Letting go votes, even without moving: tapping the waiting handle is a vote too.
          onPointerUp={(event) => {
            dragging.current = false;
            commit(Number(event.currentTarget.value));
          }}
          onChange={(event) => {
            const step = Number(event.target.value);
            setDraft(step);
            // Keys move one step at a time: vote once they settle.
            if (!dragging.current) {
              onHold?.(true);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => commit(step), SETTLE_MS);
            }
          }}
          aria-label={`${thingName}: ${sideA} or ${sideB}?`}
          aria-valuetext={
            voted === null && draft === null
              ? 'Not voted yet'
              : leanLabel(LEANS[position] ?? 'undecided', sideA, sideB)
          }
          data-voted={voted !== null || draft !== null}
          className="lean-slider mx-[calc(10%-14px)] block w-[calc(80%+28px)]"
        />
      </div>
      <div
        aria-hidden
        className="text-muted-foreground grid grid-cols-5 text-center text-[11px] leading-tight"
      >
        {LEANS.map((step, index) => {
          const [first, ...rest] = leanLabel(step, sideA, sideB).split(' ');
          return (
            <span
              key={step}
              className={cn('break-words', index === voted && 'text-foreground font-semibold')}
            >
              {first}
              <br />
              {rest.join(' ')}
            </span>
          );
        })}
      </div>
    </div>
  );
}
