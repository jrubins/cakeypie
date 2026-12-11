import { leanLabel, type Lean, type Reason } from '@app/shared';
import { cn } from 'cn';

interface ReasonListProps {
  reasons: Reason[];
  sideA: string;
  sideB: string;
  /** The time to measure ages from (stories fix it). */
  now?: Date;
}

const CHIP: Record<Lean, string> = {
  definitely_a: 'bg-side-a text-side-a-foreground',
  mostly_a: 'bg-side-a/15 text-side-a-text',
  undecided: 'bg-muted text-foreground',
  mostly_b: 'bg-side-b/25 text-side-b-text',
  definitely_b: 'bg-side-b text-side-b-foreground',
};

/** Voters' reasons, newest first: each with who gave it and the step they chose. */
export function ReasonList({ reasons, sideA, sideB, now = new Date() }: ReasonListProps) {
  if (reasons.length === 0) {
    return <p className="text-muted-foreground text-sm">Nobody has said why yet.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {reasons.map((reason) => (
        <li key={`${reason.updatedAt} ${reason.reason}`} className="space-y-1 text-sm">
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 truncate font-semibold">{reason.author ?? 'Someone'}</span>
            <span
              className={cn(
                'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                CHIP[reason.lean],
              )}
            >
              {leanLabel(reason.lean, sideA, sideB)}
            </span>
            <time
              dateTime={reason.updatedAt}
              title={new Date(reason.updatedAt).toLocaleString()}
              className="text-muted-foreground ml-auto shrink-0 text-xs"
            >
              {age(new Date(reason.updatedAt), now)}
            </time>
          </div>
          <p className="break-words">{reason.reason}</p>
        </li>
      ))}
    </ul>
  );
}

/** How long ago, briefly: "now", "5m", "2h", "3d", then the date. */
function age(then: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  return then.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
