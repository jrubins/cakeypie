import { describe, expect, it } from 'vitest';
import { makeThing } from './thing-fixtures';
import { keptReason, nextToVote, votedCount } from './vote-queue';

const voted = makeThing(1, 'Cheesecake', [1, 0, 0, 0, 0], { lean: 'definitely_a' });
const first = makeThing(2, 'Jaffa Cake');
const second = makeThing(3, 'Quiche');

describe('nextToVote', () => {
  it('is the first thing the user has not voted on or skipped', () => {
    expect(nextToVote([voted, first, second], new Set())).toBe(first);
    expect(nextToVote([voted, first, second], new Set([first.id]))).toBe(second);
  });

  it('is nothing once every thing is voted on or skipped', () => {
    expect(nextToVote([voted, first], new Set([first.id]))).toBeUndefined();
    expect(nextToVote([], new Set())).toBeUndefined();
  });
});

describe('votedCount', () => {
  it('counts the things the user voted on', () => {
    expect(votedCount([voted, first, second])).toBe(1);
  });
});

describe('keptReason', () => {
  const reasoned = makeThing(4, 'Pop-Tart', [0, 0, 0, 1, 0], {
    lean: 'mostly_b',
    reason: 'Pastry.',
  });

  it('keeps the reason while the vote stays on the same side', () => {
    expect(keptReason(reasoned, 'definitely_b')).toBe('Pastry.');
  });

  it('drops it when the vote crosses over, goes undecided or is taken back', () => {
    expect(keptReason(reasoned, 'mostly_a')).toBeUndefined();
    expect(keptReason(reasoned, 'undecided')).toBeUndefined();
    expect(keptReason(reasoned, null)).toBeUndefined();
  });
});
