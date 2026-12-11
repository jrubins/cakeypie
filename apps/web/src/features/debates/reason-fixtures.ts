import type { Reason } from '@app/shared';

/** A fixed "now", so the ages read the same on every run. */
export const STORY_NOW = new Date('2026-12-11T12:00:00.000Z');
const ago = (hours: number) => new Date(STORY_NOW.getTime() - hours * 3_600_000).toISOString();

export const REASONS: Reason[] = [
  {
    lean: 'mostly_a',
    author: 'Sam Carter',
    reason: 'The sponge says cake. The custard filling makes me hesitate.',
    updatedAt: ago(0),
  },
  {
    lean: 'definitely_b',
    author: 'jon@example.com',
    reason: "It's literally in the name. Respect the name.",
    updatedAt: ago(2),
  },
  {
    lean: 'definitely_a',
    author: null,
    reason: 'No pastry, no pie. Simple as that.',
    updatedAt: ago(5),
  },
  {
    lean: 'undecided',
    author: 'Priya Shah',
    reason: 'Cake in every way except the one that counts: what we call it.',
    updatedAt: ago(26),
  },
  {
    lean: 'mostly_b',
    author: 'Alex Kim',
    reason: "Baked in a pie tin, so I'll allow it.",
    updatedAt: ago(75),
  },
];
