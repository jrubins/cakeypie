import { describe, expect, it } from 'vitest';
import { apiTraceTarget } from './sentry';

describe('apiTraceTarget', () => {
  it('matches a relative API path and nothing that merely contains it', () => {
    const target = apiTraceTarget('/api');
    expect(target.test('/api')).toBe(true);
    expect(target.test('/api/items')).toBe(true);
    expect(target.test('/apis')).toBe(false);
    expect(target.test('/maps/api/geocode/json')).toBe(false);
    expect(target.test('https://third-party.example.com/v1/api/data')).toBe(false);
  });

  it('matches an absolute API URL', () => {
    const target = apiTraceTarget('http://localhost:3000');
    expect(target.test('http://localhost:3000/items')).toBe(true);
    expect(target.test('http://localhost:30000/items')).toBe(false);
    expect(target.test('http://localhostX3000/items')).toBe(false);
  });
});
