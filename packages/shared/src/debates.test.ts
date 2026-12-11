import { describe, expect, it } from 'vitest';
import {
  CreateDebateSchema,
  DebateSlugParamsSchema,
  debateSlug,
  normalizeName,
} from './debates.ts';

describe('debateSlug', () => {
  it('joins the sides into a URL name', () => {
    expect(debateSlug('Cake', 'Pie')).toBe('cake-vs-pie');
    expect(debateSlug('  Hot dog ', 'Sandwich!')).toBe('hot-dog-vs-sandwich');
    expect(debateSlug('Crème brûlée', 'Custard')).toBe('creme-brulee-vs-custard');
  });

  it('keeps letters in any script, and makes slugs the params accept', () => {
    const slug = debateSlug('寿司', 'Сэндвич');
    expect(slug).toBe('寿司-vs-сэндвич');
    expect(DebateSlugParamsSchema.parse({ slug })).toEqual({ slug });
  });

  it('still names sides with no letters or digits', () => {
    expect(debateSlug('???', '!!!')).toBe('x-vs-x');
  });
});

describe('CreateDebateSchema', () => {
  it('trims the sides', () => {
    expect(CreateDebateSchema.parse({ sideA: ' Soup ', sideB: 'Stew ' })).toEqual({
      sideA: 'Soup',
      sideB: 'Stew',
    });
  });

  it('refuses the same side twice', () => {
    const result = CreateDebateSchema.safeParse({ sideA: 'Pie', sideB: ' pie' });
    expect(result.error?.issues[0]?.message).toBe('Pick two different sides');
  });
});

describe('normalizeName', () => {
  it('ignores case and spacing', () => {
    expect(normalizeName('  Boston   Cream PIE ')).toBe('boston cream pie');
  });
});
