import { describe, expect, it } from '@jest/globals';

import { signInErrorMessage } from '@/lib/sign-in-errors';

describe('signInErrorMessage', () => {
  it('turns a broken PKCE exchange into a try again', () => {
    for (const message of [
      'code challenge does not match previously saved code verifier',
      'invalid flow state, no valid flow state found',
      'both auth code and code verifier should be non-empty',
    ]) {
      expect(signInErrorMessage(message)).toBe('Sign in was interrupted. Please try again.');
    }
  });

  it('says plainly when the reviewer password is wrong', () => {
    expect(signInErrorMessage('Invalid login credentials')).toBe('Wrong email or password.');
  });

  it('passes anything else through', () => {
    expect(signInErrorMessage('Network request failed')).toBe('Network request failed');
  });
});
