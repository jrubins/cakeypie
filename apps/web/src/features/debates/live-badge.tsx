import { useEffect, useState } from 'react';

/** How long the news of new votes stays up. */
const NEWS_MS = 4000;

interface LiveBadgeProps {
  /** The debate's vote count, which the page keeps refreshing. */
  voteCount: number;
}

/**
 * Says the page is live (it refreshes itself), and when the vote count goes up, how many new
 * votes just came in, for a moment.
 */
export function LiveBadge({ voteCount }: LiveBadgeProps) {
  const [seen, setSeen] = useState(voteCount);
  const [arrived, setArrived] = useState<{ count: number; at: number } | null>(null);
  if (voteCount !== seen) {
    setSeen(voteCount);
    setArrived(voteCount > seen ? { count: voteCount - seen, at: voteCount } : null);
  }
  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setArrived(null), NEWS_MS);
    return () => clearTimeout(timer);
  }, [arrived]);

  return (
    <p className="text-muted-foreground flex items-center gap-2 text-xs">
      <span aria-hidden className="bg-live size-2 rounded-full motion-safe:animate-live" />
      Live
      {arrived ? (
        <span
          key={arrived.at}
          role="status"
          className="text-foreground fill-mode-forwards motion-safe:animate-out motion-safe:fade-out motion-safe:delay-3000 motion-safe:duration-700"
        >
          · {arrived.count} new {arrived.count === 1 ? 'vote' : 'votes'} just now
        </span>
      ) : null}
    </p>
  );
}
