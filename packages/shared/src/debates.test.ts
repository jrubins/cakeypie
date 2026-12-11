import { describe, expect, it } from 'vitest';
import {
  CreateDebateSchema,
  CreateThingSchema,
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

describe('CreateThingSchema', () => {
  it('needs only a name: the side and image are optional', () => {
    expect(CreateThingSchema.parse({ name: ' Trifle ' })).toEqual({ name: 'Trifle' });
  });

  it('takes an https image with an http(s) source page', () => {
    const thing = {
      name: 'Trifle',
      side: 'a',
      imageUrl: 'https://example.com/trifle.jpg',
      sourceUrl: 'http://example.com/recipes/trifle',
    };
    expect(CreateThingSchema.parse(thing)).toEqual(thing);
  });

  it('refuses images that are not https', () => {
    for (const imageUrl of ['http://example.com/a.png', 'ftp://example.com/a.png', 'a.png']) {
      expect(CreateThingSchema.safeParse({ name: 'Trifle', imageUrl }).success).toBe(false);
    }
  });

  it('refuses source links that are not web pages', () => {
    const result = CreateThingSchema.safeParse({
      name: 'Trifle',
      imageUrl: 'https://example.com/a.png',
      sourceUrl: 'javascript:alert(1)',
    });
    expect(result.success).toBe(false);
  });

  it('refuses a source without an image', () => {
    const result = CreateThingSchema.safeParse({
      name: 'Trifle',
      sourceUrl: 'https://example.com/recipes/trifle',
    });
    expect(result.error?.issues[0]?.path).toEqual(['sourceUrl']);
  });
});

describe('normalizeName', () => {
  it('ignores case and spacing', () => {
    expect(normalizeName('  Boston   Cream PIE ')).toBe('boston cream pie');
  });
});
