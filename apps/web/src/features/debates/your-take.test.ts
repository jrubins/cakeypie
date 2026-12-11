import { describe, expect, it } from 'vitest';
import { makeThing } from './thing-fixtures';
import { yourTake } from './your-take';

describe('yourTake', () => {
  it('compares the user with everyone else, leaving their own vote out', () => {
    // Others: 3 for the first side, 1 for the second. The user agrees.
    const cheesecake = makeThing(1, 'Cheesecake', [3, 1, 0, 0, 1], { lean: 'mostly_a' });
    // Others: 2 for the second side, 1 for the first. The user disagrees.
    const jaffa = makeThing(2, 'Jaffa Cake', [2, 0, 0, 0, 2], { lean: 'definitely_a' });
    // Nobody else voted: nothing to compare with.
    const pork = makeThing(3, 'Pork pie', [0, 0, 0, 0, 1], { lean: 'definitely_b' });

    expect(yourTake([cheesecake, jaffa, pork])).toEqual({
      sided: 3,
      aCount: 2,
      bCount: 1,
      compared: 2,
      agreed: 1,
      hottest: { thing: jaffa, agreePercent: 33 },
    });
  });

  it("skips things the user hasn't picked a side on, and even splits", () => {
    const undecided = makeThing(1, 'Trifle', [2, 0, 1, 0, 0], { lean: 'undecided' });
    const notVoted = makeThing(2, 'Quiche', [0, 0, 0, 3, 0]);
    const even = makeThing(3, 'Banoffee pie', [1, 0, 0, 0, 2], { lean: 'definitely_b' });

    expect(yourTake([undecided, notVoted, even])).toEqual({
      sided: 1,
      aCount: 0,
      bCount: 1,
      compared: 0,
      agreed: 0,
      hottest: null,
    });
  });
});
