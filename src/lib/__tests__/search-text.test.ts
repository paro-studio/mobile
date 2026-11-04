import { describe, expect, it } from '@jest/globals';

import { cleanSearch } from '@/lib/search-text';

describe('cleanSearch', () => {
  it('removes characters that would break out of a PostgREST filter', () => {
    expect(cleanSearch('saree,(retro)*%"x".y:z')).toBe('saree retro x y z');
  });

  it('collapses spaces and trims', () => {
    expect(cleanSearch('   neon    city  ')).toBe('neon city');
  });

  it('keeps ordinary words untouched', () => {
    expect(cleanSearch('vintage saree portrait')).toBe('vintage saree portrait');
  });
});
