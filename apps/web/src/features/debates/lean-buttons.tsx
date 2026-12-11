import { leanLabel, leanSide, type Lean } from '@app/shared';
import { cn } from 'cn';

interface LeanButtonsProps {
  /** What the buttons vote on, for the group's accessible name. */
  thingName: string;
  sideA: string;
  sideB: string;
  /** The user's vote (or the one they just pressed), if any. */
  lean: Lean | null;
  onVote: (lean: Lean) => void;
}

/** The buttons in the order they're laid out: the sure votes, the "mostly"s, then undecided. */
const ORDER: Lean[] = ['definitely_a', 'definitely_b', 'mostly_a', 'mostly_b', 'undecided'];

/**
 * Five big buttons to vote with, from definitely one side to definitely the other: easier to
 * hit on a phone than the slider. The pressed one pops and the rest step back to outlines,
 * still pressable to change the vote.
 */
export function LeanButtons({ thingName, sideA, sideB, lean, onVote }: LeanButtonsProps) {
  return (
    <div
      role="group"
      aria-label={`${thingName}: ${sideA} or ${sideB}?`}
      className="grid grid-cols-2 gap-2"
    >
      {ORDER.map((step) => {
        const side = leanSide(step);
        const pressed = lean === step;
        // Before voting the sure votes are filled in; after, only the vote is.
        const filled = pressed || (lean === null && step.startsWith('definitely'));
        return (
          <button
            key={step}
            type="button"
            aria-pressed={pressed}
            onClick={() => onVote(step)}
            className={cn(
              'min-h-12 rounded-lg border-2 px-3 text-sm font-semibold break-words transition-[background-color,border-color,color,transform] duration-300 outline-none focus-visible:ring-[3px] active:scale-[0.97]',
              side === null && 'col-span-2',
              side === 'a' &&
                (filled
                  ? 'bg-side-a text-side-a-foreground border-transparent'
                  : 'border-side-a/50 text-side-a-text bg-background hover:bg-side-a/10'),
              side === 'b' &&
                (filled
                  ? 'bg-side-b text-side-b-foreground border-transparent'
                  : 'border-side-b/60 text-side-b-text bg-background hover:bg-side-b/15'),
              side === null &&
                (pressed
                  ? 'bg-foreground text-background border-transparent'
                  : 'bg-muted text-foreground hover:bg-muted/70 border-transparent'),
              pressed &&
                'ring-foreground ring-offset-background ring-2 ring-offset-2 motion-safe:animate-pop',
            )}
          >
            {leanLabel(step, sideA, sideB)}
          </button>
        );
      })}
    </div>
  );
}
