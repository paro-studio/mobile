/**
 * What to tell someone when a sign in fails. A code that no longer matches
 * the phone's verifier means the sign in was started again or interrupted,
 * for instance by Google's "verify it's you" step; trying again works, so
 * that is what it says instead of the technical message.
 */
export function signInErrorMessage(message: string): string {
  if (/code (challenge|verifier)|flow state|auth code and code verifier/i.test(message)) {
    return "Sign in was interrupted. Please try again.";
  }
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  return message;
}
