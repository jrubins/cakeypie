import type { Tally } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { MOST_VOTED_LIMIT, rankings } from '../src/features/debates/rankings.ts';

let nextId = 1;
const tally = (name: string, aVotes: number, bVotes: number): Tally => ({
  id: nextId++,
  name,
  aVotes,
  bVotes,
});

describe('rankings', () => {
  it('picks the things leaning furthest to each side, and the most divisive', () => {
    const cheesecake = tally('Cheesecake', 9, 1);
    const quiche = tally('Quiche', 1, 7);
    const jaffa = tally('Jaffa Cake', 5, 5);
    const boston = tally('Boston cream pie', 6, 3);

    expect(rankings([cheesecake, quiche, jaffa, boston])).toMatchObject({
      mostA: cheesecake,
      mostB: quiche,
      mostDivisive: jaffa,
    });
  });

  it('lists the most-voted things first, leaving out things nobody voted on', () => {
    const few = tally('Few', 1, 0);
    const many = tally('Many', 3, 4);
    const none = tally('None', 0, 0);

    expect(rankings([few, none, many]).mostVoted).toEqual([many, few]);
  });

  it(`shows at most ${MOST_VOTED_LIMIT} most-voted things`, () => {
    const tallies = Array.from({ length: MOST_VOTED_LIMIT + 5 }, (_, i) =>
      tally(`T${i}`, i + 1, 0),
    );
    expect(rankings(tallies).mostVoted).toHaveLength(MOST_VOTED_LIMIT);
  });

  it("doesn't crown a thing with too few votes", () => {
    const one = tally('One vote', 1, 0);
    const ranked = tally('Ranked', 3, 1);

    expect(rankings([one, ranked]).mostA).toEqual(ranked);
    expect(rankings([one])).toMatchObject({ mostA: null, mostB: null, mostDivisive: null });
  });

  it('breaks ties by the most votes, then the oldest', () => {
    const small = tally('Small', 3, 0);
    const big = tally('Big', 6, 0);
    const bigLater = tally('Big later', 6, 0);

    expect(rankings([small, bigLater, big]).mostA).toEqual(big);
  });

  it('has no highlights without votes', () => {
    expect(rankings([])).toEqual({
      mostVoted: [],
      mostA: null,
      mostB: null,
      mostDivisive: null,
    });
  });
});
