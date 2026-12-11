import type { Lean } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { pickTopReasons } from '../src/features/debates/top-reasons.ts';

const reason = (lean: Lean, text: string) => ({ lean, text });

describe('pickTopReasons', () => {
  it("picks each side's newest, newest first, so both arguments show", () => {
    const newestFirst = [
      reason('mostly_a', 'newest cake'),
      reason('definitely_a', 'older cake'),
      reason('undecided', 'unsure'),
      reason('definitely_b', 'pie'),
    ];
    expect(pickTopReasons(newestFirst)).toEqual([newestFirst[0], newestFirst[3]]);
  });

  it('tops up with the newest others when a side has none', () => {
    const newestFirst = [
      reason('undecided', 'unsure'),
      reason('mostly_b', 'pie'),
      reason('definitely_b', 'older pie'),
    ];
    expect(pickTopReasons(newestFirst)).toEqual([newestFirst[0], newestFirst[1]]);
    expect(pickTopReasons(newestFirst.slice(1))).toEqual(newestFirst.slice(1));
  });

  it('is empty without reasons', () => {
    expect(pickTopReasons([])).toEqual([]);
  });
});
