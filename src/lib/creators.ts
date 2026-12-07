/**
 * Posting on Paro is for invited creators. Anyone can apply through the form;
 * approval is by hand, and the database is what finally decides who may post.
 */

/** The creator application, a Google Form, opened in the browser. */
export const CREATOR_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSdH-iTTr5nboRC3izGJOguLagzcLSKtBJHADbicdcWOU7LQqw/viewform';

/**
 * Whether an account may post a new prompt or change a prompt's picture:
 * approved creators, and verified accounts like @parostudio. Everyone else
 * sees the Apply page instead of the form.
 */
export function canPost(account: { verified: boolean; isCreator: boolean } | null | undefined): boolean {
  return !!account && (account.verified || account.isCreator);
}

/**
 * Whether a failed post or picture change was refused because the account
 * can't post, rather than a network or server problem. The database says so
 * in words (web's 20261129000000_creator_only_posting.sql); storage refuses
 * the upload with a row level security error. Either way the screen should
 * say so, not "check your connection", since retrying can't help.
 */
export function isCreatorRefusal(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { message, code } = error as { message?: unknown; code?: unknown };
  const text = typeof message === 'string' ? message : '';
  return (
    text.includes('Posting is for Paro creators') ||
    text.includes('Only Paro creators') ||
    text.includes('row-level security') ||
    code === '42501'
  );
}

export const CREATOR_REFUSAL = {
  title: 'Posting is for Paro creators',
  body: "Your account can't post at the moment. You can apply to become a creator from the Create tab.",
};
