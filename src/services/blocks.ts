/**
 * Blocking and reporting people.
 *
 * A block is private and one way: it hides the blocked person's prompts from
 * the person who blocked them, and nobody can find out who has blocked them.
 * The hiding is done here, in the app: every list query leaves out the
 * creators in `hidden`, which is filled from the viewer's blocks when they
 * sign in and emptied when they sign out.
 *
 * Reports about a person are write only, like reports about a prompt.
 */

import { supabase } from '@/lib/supabase';

/**
 * The ids travel in the address of every list request, 37 characters each, so
 * the list is capped well short of where an address gets too long to send.
 * Past that, the oldest blocks still stand but stop being filtered here.
 */
const MAX_HIDDEN = 150;

let hidden: readonly string[] = [];

/** Who the signed in viewer has blocked. Call with [] on sign out. */
export function setHiddenCreators(ids: readonly string[]) {
  hidden = ids.slice(0, MAX_HIDDEN);
}

/**
 * The blocked creators as a PostgREST list, for `.not(column, 'in', ...)`.
 * Null when nobody is blocked, so the query is left alone.
 */
export function hiddenCreators(): string | null {
  return hidden.length > 0 ? `(${hidden.join(',')})` : null;
}

export async function getBlockedIds(userId: string): Promise<string[]> {
  // Newest first, so the cap above drops the oldest.
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked_id')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((row) => row.blocked_id);
}

export type BlockedAccount = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
};

/** The accounts the viewer has blocked, most recent first, for Settings. */
export async function getBlockedAccounts(userId: string): Promise<BlockedAccount[]> {
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked:profiles!blocks_blocked_id_fkey(id, username, full_name, avatar_url)')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data.flatMap(({ blocked }) =>
    blocked
      ? [
          {
            id: blocked.id,
            username: blocked.username,
            displayName: blocked.full_name || blocked.username || 'Unknown',
            avatarUrl: blocked.avatar_url,
          },
        ]
      : []
  );
}

/** Sends the state wanted, never "flip it", like likes and follows. Safe to repeat. */
export async function setBlock(userId: string, blockedId: string, active: boolean) {
  const { error } = active
    ? await supabase
        .from('blocks')
        .upsert(
          { blocker_id: userId, blocked_id: blockedId },
          { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }
        )
    : await supabase.from('blocks').delete().match({ blocker_id: userId, blocked_id: blockedId });
  if (error) throw error;
}

export const USER_REPORT_REASONS = [
  { value: 'spam', label: 'Spam', description: 'Posts repetitive, low-quality or promotional content' },
  { value: 'harassment', label: 'Harassment', description: 'Bullies, threatens or targets other people' },
  { value: 'inappropriate', label: 'Inappropriate', description: 'Posts content that breaks the community guidelines' },
  { value: 'impersonation', label: 'Impersonation', description: 'Pretends to be someone else' },
  { value: 'other', label: 'Other', description: 'Something else not listed above' },
] as const;

export type UserReportReason = (typeof USER_REPORT_REASONS)[number]['value'];

/** 'already' when this user has reported this person before, which is fine. */
export async function reportUser(
  userId: string,
  reportedId: string,
  reason: UserReportReason,
  details: string
): Promise<'reported' | 'already'> {
  const { error } = await supabase.from('user_reports').insert({
    user_id: userId,
    reported_id: reportedId,
    reason,
    details: details.trim() || null,
  });

  if (error?.code === '23505') return 'already';
  if (error) throw error;
  return 'reported';
}
