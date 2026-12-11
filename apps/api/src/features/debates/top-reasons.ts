import { leanSide, type Lean } from '@app/shared';

/** How many of a thing's reasons are shown with it in lists. */
export const TOP_REASONS = 2;

/**
 * The reasons to show with a thing in a list, from its reasons newest first: the newest for
 * each side, so both arguments show, topped up with the newest others (undecided, or a
 * second from one side) when a side has none. Newest first.
 */
export function pickTopReasons<R extends { lean: Lean }>(newestFirst: R[]): R[] {
  const picked = new Set<R>();
  for (const side of ['a', 'b'] as const) {
    const newest = newestFirst.find((reason) => leanSide(reason.lean) === side);
    if (newest) picked.add(newest);
  }
  for (const reason of newestFirst) {
    if (picked.size >= TOP_REASONS) break;
    picked.add(reason);
  }
  return newestFirst.filter((reason) => picked.has(reason));
}
