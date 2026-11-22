import { describe, expect, it } from '@jest/globals';

import { canPost, CREATOR_FORM_URL } from '@/lib/creators';

describe('canPost', () => {
  it('lets creators and verified accounts post, and nobody else', () => {
    expect(canPost({ verified: false, isCreator: true })).toBe(true);
    expect(canPost({ verified: true, isCreator: false })).toBe(true);
    expect(canPost({ verified: true, isCreator: true })).toBe(true);
    expect(canPost({ verified: false, isCreator: false })).toBe(false);
  });

  it('says no while signed out or still loading', () => {
    expect(canPost(null)).toBe(false);
    expect(canPost(undefined)).toBe(false);
  });
});

describe('the creator form link', () => {
  it('is a Google Form over https', () => {
    expect(CREATOR_FORM_URL).toMatch(/^https:\/\/docs\.google\.com\/forms\//);
  });
});
