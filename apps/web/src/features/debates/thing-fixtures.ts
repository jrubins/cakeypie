import { leanSide, type Lean, type Thing } from '@app/shared';

/**
 * A thing for tests and stories, with votes given per step of the slider (Definitely the first
 * side … Definitely the second) and, optionally, the user's own vote (already counted in them).
 */
export function makeThing(
  id: number,
  name: string,
  steps: [number, number, number, number, number] = [0, 0, 0, 0, 0],
  mine: { lean: Lean; reason?: string } | null = null,
): Thing {
  const [definitelyA, mostlyA, undecided, mostlyB, definitelyB] = steps;
  const leanVotes = {
    definitely_a: definitelyA,
    mostly_a: mostlyA,
    undecided,
    mostly_b: mostlyB,
    definitely_b: definitelyB,
  };
  return {
    id,
    debateId: 1,
    name,
    createdAt: '2026-12-11T12:00:00.000Z',
    aVotes: definitelyA + mostlyA,
    bVotes: mostlyB + definitelyB,
    leanVotes,
    myVote: mine ? leanSide(mine.lean) : null,
    myLean: mine?.lean ?? null,
    myReason: mine?.reason ?? null,
    reasonCount: mine?.reason ? 1 : 0,
    topReasons: [],
    imageUrl: null,
    sourceUrl: null,
  };
}
