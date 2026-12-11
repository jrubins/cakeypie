import { describe, expect, it } from 'vitest';
import { orderResults } from './results-order';
import { makeThing } from './thing-fixtures';

// Newest first, as the API lists them.
const unvoted = makeThing(4, 'Trifle');
const close = makeThing(3, 'Jaffa Cake', [2, 1, 0, 1, 1]);
const popular = makeThing(2, 'Cheesecake', [8, 1, 0, 0, 1]);
const oneSided = makeThing(1, 'Pork pie', [0, 0, 0, 0, 3]);
const things = [unvoted, close, popular, oneSided];
const talkedAbout = { ...close, reasonCount: 4 };
const quiet = { ...popular, reasonCount: 1 };

describe('orderResults', () => {
  it('keeps the newest first', () => {
    expect(orderResults(things, 'newest')).toEqual(things);
  });

  it('puts the most voted first, newest first among equals', () => {
    expect(orderResults(things, 'votes')).toEqual([popular, close, oneSided, unvoted]);
  });

  it('puts the most reasons first, newest first among equals', () => {
    expect(orderResults([unvoted, talkedAbout, quiet, oneSided], 'reasons')).toEqual([
      talkedAbout,
      quiet,
      unvoted,
      oneSided,
    ]);
  });

  it('puts the closest calls first and things without sides last', () => {
    expect(orderResults(things, 'closest')).toEqual([close, popular, oneSided, unvoted]);
  });

  it('leaves the list it was given alone', () => {
    orderResults(things, 'votes');
    expect(things).toEqual([unvoted, close, popular, oneSided]);
  });
});
