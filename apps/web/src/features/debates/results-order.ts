import type { Thing } from '@app/shared';

/** The ways the results can be listed. */
export const RESULTS_ORDERS = [
  { key: 'votes', label: 'Most votes' },
  { key: 'reasons', label: 'Most reasons' },
  { key: 'closest', label: 'Closest call' },
  { key: 'newest', label: 'Newest' },
] as const;
export type ResultsOrder = (typeof RESULTS_ORDERS)[number]['key'];

/** All the votes on a thing, "can't decide" included. */
export const totalVotes = (thing: Thing) =>
  Object.values(thing.leanVotes).reduce((sum, n) => sum + n, 0);

/**
 * How far a thing is from an even split: 0 is a dead heat, 1 one-sided, and 2 (after both)
 * nobody has picked a side yet.
 */
const lopsidedness = (thing: Thing) => {
  const sided = thing.aVotes + thing.bVotes;
  return sided === 0 ? 2 : Math.abs(thing.aVotes - thing.bVotes) / sided;
};

/**
 * The things in the chosen order, without changing the list. The list comes newest first,
 * so ties keep that order (sort is stable). "Closest call" puts things nobody has picked a
 * side on last, since they're not close calls yet.
 */
export function orderResults(things: Thing[], order: ResultsOrder): Thing[] {
  if (order === 'newest') return things;
  if (order === 'votes') return things.toSorted((x, y) => totalVotes(y) - totalVotes(x));
  if (order === 'reasons') return things.toSorted((x, y) => y.reasonCount - x.reasonCount);
  return things.toSorted((x, y) => lopsidedness(x) - lopsidedness(y));
}
