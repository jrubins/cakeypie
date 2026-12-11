import type { Stats, Tally } from '@app/shared';

/** How many things the "most voted" list shows. */
export const MOST_VOTED_LIMIT = 10;

/**
 * A thing needs this many votes before it can lean furthest to a side or be the most
 * divisive, so a single vote can't crown a winner.
 */
export const MIN_VOTES_TO_RANK = 3;

const total = (t: Tally) => t.aVotes + t.bVotes;
const shareA = (t: Tally) => t.aVotes / total(t);

/**
 * Picks the stats highlights from tallies. Ties go to the thing with more votes, then the
 * lower id (older), so the result is deterministic.
 */
export function rankings(
  tallies: readonly Tally[],
): Pick<Stats, 'mostVoted' | 'mostA' | 'mostB' | 'mostDivisive'> {
  const voted = tallies.filter((t) => total(t) > 0);
  const byVotes = (a: Tally, b: Tally) => total(b) - total(a) || a.id - b.id;
  const ranked = voted.filter((t) => total(t) >= MIN_VOTES_TO_RANK);

  const best = (score: (t: Tally) => number): Tally | null =>
    ranked.reduce<Tally | null>((winner, t) => {
      if (!winner) return t;
      const diff = score(t) - score(winner);
      return diff > 0 || (diff === 0 && byVotes(t, winner) < 0) ? t : winner;
    }, null);

  return {
    mostVoted: [...voted].sort(byVotes).slice(0, MOST_VOTED_LIMIT),
    mostA: best(shareA),
    mostB: best((t) => 1 - shareA(t)),
    mostDivisive: best((t) => -Math.abs(shareA(t) - 0.5)),
  };
}
