/**
 * Who follows someone, and who they follow, for the Followers and Following
 * lists on a profile. Follows are public, signed out too, the same as the
 * counts they add up to.
 */

import { supabase } from '@/lib/supabase';
import { hiddenCreators } from '@/services/blocks';

export type FollowList = 'followers' | 'following';

export type FollowPerson = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
  /** Whether the signed in viewer follows this person. False when signed out. */
  followedByViewer: boolean;
};

export const FOLLOWS_PAGE_SIZE = 30;

type PersonRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  verified: boolean;
};

/**
 * One page of a profile's followers or following, most recent follow first.
 * Accounts the viewer blocked are left out, as everywhere else.
 */
export async function getFollowsPage(userId: string, list: FollowList, page: number): Promise<FollowPerson[]> {
  const from = page * FOLLOWS_PAGE_SIZE;
  // A follower is on the follower_id side of the row; someone followed, on the other.
  const [own, other] = list === 'followers' ? ['following_id', 'follower_id'] : ['follower_id', 'following_id'];

  let query = supabase
    .from('follows')
    .select(`person:profiles!follows_${other}_fkey(id, username, full_name, avatar_url, verified)`)
    .eq(own, userId);

  const blocked = hiddenCreators();
  if (blocked) query = query.not(other, 'in', blocked);

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .range(from, from + FOLLOWS_PAGE_SIZE - 1);
  if (error) throw error;

  const people = (data as unknown as { person: PersonRow | null }[]).flatMap((row) =>
    row.person ? [row.person] : []
  );
  const followed = await viewerFollows(people.map((person) => person.id));

  return people.map((person) => ({
    id: person.id,
    username: person.username,
    displayName: person.full_name || person.username || 'Unknown',
    avatarUrl: person.avatar_url,
    verified: person.verified,
    followedByViewer: followed.has(person.id),
  }));
}

/** Which of these people the signed in viewer follows. One request for the page. */
async function viewerFollows(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data: sessionData } = await supabase.auth.getSession();
  const viewerId = sessionData.session?.user.id;
  if (!viewerId) return new Set();

  const { data, error } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', viewerId)
    .in('following_id', ids);
  // The buttons are a nicety: if this fails, the list still shows.
  if (error) return new Set();
  return new Set(data.map((row) => row.following_id));
}
