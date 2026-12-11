/** Each side's share of the votes, in whole percent that add up to 100 (0 and 0 with no votes). */
export function split(aVotes: number, bVotes: number): { a: number; b: number } {
  const total = aVotes + bVotes;
  if (total === 0) return { a: 0, b: 0 };
  const a = Math.round((100 * aVotes) / total);
  return { a, b: 100 - a };
}

/** "1 vote", "12 votes". */
export function votes(count: number): string {
  return `${count} ${count === 1 ? 'vote' : 'votes'}`;
}
