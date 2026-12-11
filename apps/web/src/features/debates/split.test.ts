import { describe, expect, it } from 'vitest';
import { split, votes } from './split';

describe('split', () => {
  it('gives whole percentages that add up to 100', () => {
    expect(split(26, 15)).toEqual({ a: 63, b: 37 });
    expect(split(1, 2)).toEqual({ a: 33, b: 67 });
    expect(split(3, 0)).toEqual({ a: 100, b: 0 });
  });

  it('is zero for both sides with no votes', () => {
    expect(split(0, 0)).toEqual({ a: 0, b: 0 });
  });
});

describe('votes', () => {
  it('counts votes in words', () => {
    expect(votes(1)).toBe('1 vote');
    expect(votes(0)).toBe('0 votes');
    expect(votes(12)).toBe('12 votes');
  });
});
