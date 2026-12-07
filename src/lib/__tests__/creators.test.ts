import { describe, expect, it } from '@jest/globals';

import { canPost, CREATOR_FORM_URL, isCreatorRefusal } from '@/lib/creators';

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

describe('isCreatorRefusal', () => {
  it("knows the database's and storage's refusals", () => {
    expect(isCreatorRefusal({ code: '42501', message: 'Posting is for Paro creators. Apply to become one from the Create tab.' })).toBe(true);
    expect(isCreatorRefusal({ message: "Only Paro creators can change a prompt's picture." })).toBe(true);
    expect(isCreatorRefusal({ statusCode: '403', message: 'new row violates row-level security policy' })).toBe(true);
  });

  it('leaves network and other errors alone', () => {
    expect(isCreatorRefusal(new TypeError('Network request failed'))).toBe(false);
    expect(isCreatorRefusal({ code: 'P0001', message: 'Daily prompt upload limit reached' })).toBe(false);
    expect(isCreatorRefusal(null)).toBe(false);
  });
});
