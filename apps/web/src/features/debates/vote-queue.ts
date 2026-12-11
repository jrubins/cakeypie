import { leanSide, type Lean, type Thing } from '@app/shared';

/**
 * The next thing to vote on: the first in the list the user hasn't voted on or skipped.
 * Things come newest first, so newly added ones are asked about first.
 */
export function nextToVote(things: Thing[], skipped: ReadonlySet<number>): Thing | undefined {
  return things.find((thing) => thing.myLean === null && !skipped.has(thing.id));
}

/** How many things the user has voted on. */
export function votedCount(things: Thing[]): number {
  return things.filter((thing) => thing.myLean !== null).length;
}

/**
 * The reason to keep when the user moves their vote: theirs, while it stays on the same side
 * (it still argues for it), and none once they cross over.
 */
export function keptReason(thing: Thing, lean: Lean | null): string | undefined {
  if (!lean || !thing.myLean || !thing.myReason) return undefined;
  return leanSide(lean) === leanSide(thing.myLean) ? thing.myReason : undefined;
}
