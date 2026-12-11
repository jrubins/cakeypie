import { leanSide, type Thing } from '@app/shared';

/** The user's votes next to everyone else's, from the debate's things. */
export interface YourTake {
  /** Things the user picked a side on (not "can't decide"). */
  sided: number;
  /** How many of those lean each way. */
  aCount: number;
  bCount: number;
  /** Things where others lean one way, so the user can agree or not. */
  compared: number;
  /** Of those, where the user is on the same side as most others. */
  agreed: number;
  /** The thing where the fewest others are on the user's side, and their share (0–100). */
  hottest: { thing: Thing; agreePercent: number } | null;
}

/**
 * Compares the user's votes with everyone else's (the user's own vote left out). A thing where
 * the others are evenly split, or nobody else has picked a side, can't be agreed with.
 */
export function yourTake(things: Thing[]): YourTake {
  const take: YourTake = { sided: 0, aCount: 0, bCount: 0, compared: 0, agreed: 0, hottest: null };
  for (const thing of things) {
    const side = thing.myLean ? leanSide(thing.myLean) : null;
    if (!side) continue;
    take.sided++;
    if (side === 'a') take.aCount++;
    else take.bCount++;

    const othersA = thing.aVotes - (side === 'a' ? 1 : 0);
    const othersB = thing.bVotes - (side === 'b' ? 1 : 0);
    if (othersA === othersB) continue;
    take.compared++;
    const withMe = side === 'a' ? othersA : othersB;
    if (withMe > (side === 'a' ? othersB : othersA)) take.agreed++;
    const agreePercent = Math.round((100 * withMe) / (othersA + othersB));
    if (!take.hottest || agreePercent < take.hottest.agreePercent) {
      take.hottest = { thing, agreePercent };
    }
  }
  return take;
}
