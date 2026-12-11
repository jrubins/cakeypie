import { leanLabel, type Lean } from '@app/shared';
import { cn } from 'cn';

const COLOURS: Record<Lean, string> = {
  definitely_a: 'bg-side-a text-side-a-foreground',
  mostly_a: 'bg-side-a/15 text-side-a-text',
  undecided: 'bg-muted text-foreground',
  mostly_b: 'bg-side-b/25 text-side-b-text',
  definitely_b: 'bg-side-b text-side-b-foreground',
};

/** A small pill naming a step on the slider ("Mostly Cake"), in its side's colour. */
export function LeanChip({ lean, sideA, sideB }: { lean: Lean; sideA: string; sideB: string }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        COLOURS[lean],
      )}
    >
      {leanLabel(lean, sideA, sideB)}
    </span>
  );
}
