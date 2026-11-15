import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dialog } from '@/components/dialog';
import { Button } from '@/components/button';
import { FloatingBack } from '@/components/floating-back';
import { IconButton } from '@/components/icon-button';
import { PromptCard } from '@/components/prompt-card';
import { ToolBadge } from '@/components/tool-badge';
import { Duration, FontSize, Fonts, Radius, Spacing, TouchTarget, MaxFontScale } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useCopyPrompt } from '@/hooks/use-copy-prompt';
import { useCreator, usePromptSocial } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import { openToolApp, toolApp, type ToolApp } from '@/lib/ai-tool-app';
import { sharePrompt } from '@/lib/share';
import { findCard } from '@/lib/card-cache';
import { DEFAULT_RATIO, knownRatio } from '@/lib/image-ratios';
import { claimRatingInvitation } from '@/lib/rating-invitation';
import { trackView } from '@/lib/view-tracking';
import {
  deletePrompt,
  getPrompt,
  getRelatedPrompts,
  type FeedPrompt,
} from '@/services/prompts';
import { deletePromptImage } from '@/services/storage';
import type { PromptSocial } from '@/services/social';

/** Tall images would push everything else off screen, wide ones look like a strip. */
const MIN_RATIO = 0.66;
const MAX_RATIO = 1.5;

/** The slim bar that replaces the floating buttons once the image is gone: the buttons plus a margin above and below. */
const HEADER_HEIGHT = TouchTarget + 2 * Spacing.sm;

/**
 * The prompt page. Public to
 * everyone, and it never shows the prompt text. The text is fetched only when
 * a signed in user taps Copy, and only reaches the clipboard.
 *
 * Copy, like, save and share are pinned to the bottom so they are always under
 * the thumb, whatever the scroll position. Every action that needs an account
 * opens the sign in sheet when signed out.
 */
export default function PromptScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data, error, refetch } = useQuery({
    queryKey: ['prompt', id],
    queryFn: () => getPrompt(id),
    placeholderData: () => findCard(queryClient, id),
  });
  // Offline the request fails, and React Query drops the placeholder with it.
  // A saved prompt is still in the Library cache, so keep showing that copy.
  // Null is an answer, "deleted", and must stay null: treating it as missing
  // left a deleted prompt on its loading skeleton for good.
  const prompt = data !== undefined ? data : error ? findCard(queryClient, id) : undefined;
  const { social, toggleLike, toggleSave, rate } = usePromptSocial(id);

  useEffect(() => {
    trackView(id);
  }, [id]);

  // The feed already learned this image's shape, so open at the right height.
  const [aspectRatio, setAspectRatio] = useState(() => knownRatio(id) ?? DEFAULT_RATIO);
  const [justCopied, setJustCopied] = useState(false);
  const [inviteToRate, setInviteToRate] = useState(false);
  const reduceMotion = useReducedMotion();
  const scrollRef = useRef<ScrollView>(null);
  // Offsets inside the scroll content, so Rate can scroll to the stars.
  const bodyY = useRef(0);
  const ratingY = useRef(0);
  // The image runs up under the status bar, with round buttons floating on
  // it. Once it has scrolled away, the words would slide under the clock and
  // the buttons, so a solid bar with the title takes over from that point.
  const imageHeight = useRef(0);
  const [pastImage, setPastImage] = useState(false);

  // Once per account and prompt, and only if not rated yet.
  const inviteRating = async () => {
    if (!user || !social || social.myRating !== null || user.id === prompt?.userId) return;
    if (await claimRatingInvitation(user.id, id)) setInviteToRate(true);
  };

  // After a copy, the prompt's own AI app is offered: "Open in Gemini". The
  // rating question then waits until they come back from it, when they know
  // whether it worked. A prompt with no app to open asks straight away.
  const tool = prompt ? toolApp(prompt.aiTool) : null;
  const [offerTool, setOfferTool] = useState(false);
  const wentToTool = useRef(false);

  const afterCopy = () => {
    setJustCopied(true);
    if (tool) setOfferTool(true);
    else void inviteRating();
  };

  const openTool = () => {
    if (!tool) return;
    wentToTool.current = true;
    openToolApp(tool).catch((error) => console.warn('Could not open the AI tool', error));
  };

  // The latest inviteRating, for the listener below, which is set up once.
  const askOnReturn = useRef(inviteRating);
  useEffect(() => {
    askOnReturn.current = inviteRating;
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || !wentToTool.current) return;
      wentToTool.current = false;
      setOfferTool(false);
      void askOnReturn.current();
    });
    return () => subscription.remove();
  }, []);

  if (prompt === null) {
    return (
      <Problem
        title="This prompt is no longer available"
        action={{ label: 'Back to feed', onPress: () => router.navigate('/') }}
      />
    );
  }

  if (!prompt) {
    return error ? (
      <Problem
        title="Could not load this prompt"
        body="Check your connection and try again."
        action={{ label: 'Try again', onPress: () => refetch() }}
      />
    ) : (
      <PromptSkeleton />
    );
  }

  const isOwn = user?.id === prompt.userId;

  const openViewer = () =>
    router.push({ pathname: '/viewer', params: { uri: prompt.imageUrl, title: prompt.title } });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: Spacing.xl }}
        scrollEventThrottle={32}
        onScroll={(event) => {
          const past = event.nativeEvent.contentOffset.y > imageHeight.current - insets.top - HEADER_HEIGHT;
          if (past !== pastImage) setPastImage(past);
        }}>
        <Pressable
          onLayout={(event) => (imageHeight.current = event.nativeEvent.layout.height)}
          onPress={openViewer}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${prompt.title}, open image`}>
          <Image
            source={{ uri: prompt.imageUrl }}
            style={[
              styles.image,
              {
                aspectRatio: Math.min(Math.max(aspectRatio, MIN_RATIO), MAX_RATIO),
                backgroundColor: colors.secondary,
              },
            ]}
            contentFit="cover"
            transition={reduceMotion ? 0 : Duration.fast}
            onLoad={({ source }) => {
              if (source?.width && source?.height) setAspectRatio(source.width / source.height);
            }}
          />
        </Pressable>

        <View style={styles.body} onLayout={(event) => (bodyY.current = event.nativeEvent.layout.y)}>
          <Text style={[styles.title, { color: colors.foreground }]}>{prompt.title}</Text>

          {prompt.creator && <CreatorRow userId={prompt.userId} creator={prompt.creator} />}

          <View style={styles.metaRow}>
            <ToolBadge tool={prompt.aiTool} color={colors.foreground} />
          </View>

          <Stats prompt={prompt} social={social} />

          {prompt.tags.length > 0 && (
            <View style={styles.tags}>
              {prompt.tags.map((tag) => (
                <Pressable
                  key={tag}
                  onPress={() => router.navigate({ pathname: '/', params: { tag } })}
                  hitSlop={{ top: 6, bottom: 6 }}
                  style={[styles.tag, { backgroundColor: colors.secondary }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Show prompts tagged ${tag}`}>
                  <Text style={[styles.tagLabel, { color: colors.secondaryForeground }]}>{tag}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {!isOwn && social && (
            <View onLayout={(event) => (ratingY.current = event.nativeEvent.layout.y)}>
              <Rating
                social={social}
                onRate={(value) => {
                  setInviteToRate(false);
                  rate(value);
                }}
                justCopied={justCopied}
              />
            </View>
          )}
        </View>

        <MoreLikeThis prompt={prompt} />
      </ScrollView>

      {pastImage && <SolidHeader title={prompt.title} />}
      <FloatingBack solid={pastImage} />
      <MoreMenu prompt={prompt} isOwn={isOwn} solid={pastImage} />

      <ActionBar
        prompt={prompt}
        social={social}
        onLike={toggleLike}
        onSave={toggleSave}
        onCopied={afterCopy}
        bottomInset={insets.bottom}
        invitation={
          inviteToRate ? (
            <RatingInvitation
              onRate={() => {
                setInviteToRate(false);
                // The rating row sits inside the body, below the image.
                scrollRef.current?.scrollTo({ y: bodyY.current + ratingY.current, animated: !reduceMotion });
              }}
              onDismiss={() => setInviteToRate(false)}
            />
          ) : offerTool && tool ? (
            <ToolOffer tool={tool} onOpen={openTool} onDismiss={() => setOfferTool(false)} />
          ) : null
        }
      />
    </View>
  );
}

/**
 * The ⋯ menu, top right. Your own prompt: Edit or Delete. Anyone else's:
 * Report, which needs an account like every other action.
 *
 * Delete removes the row first and the image only once that has worked, so a
 * blocked delete never leaves a prompt without its picture.
 */
function MoreMenu({ prompt, isOwn, solid }: { prompt: FeedPrompt; isOwn: boolean; solid: boolean }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const iconColor = solid ? colors.foreground : '#fff';
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    setDeleting(true);
    try {
      await deletePrompt(prompt.id);
    } catch {
      setDeleting(false);
      dialog.alert('Could not delete', 'Something went wrong. Please try again.');
      return;
    }
    await deletePromptImage(prompt.imageUrl);
    for (const queryKey of [
      ['prompts', 'feed'],
      ['creator-prompts'],
      ['creator', prompt.userId],
      ['library'],
      ['search'],
      ['related'],
    ]) {
      queryClient.invalidateQueries({ queryKey });
    }
    queryClient.removeQueries({ queryKey: ['prompt', prompt.id] });
    if (router.canGoBack()) router.back();
    else router.navigate('/');
  };

  const confirmDelete = () =>
    dialog.alert('Delete this prompt?', 'This permanently deletes the prompt and its image.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);

  const open = () =>
    dialog.menu(
      prompt.title,
      isOwn
        ? [
            {
              text: 'Edit',
              icon: 'create-outline',
              onPress: () => router.push({ pathname: '/edit-prompt/[id]', params: { id: prompt.id } }),
            },
            { text: 'Delete', icon: 'trash-outline', destructive: true, onPress: confirmDelete },
          ]
        : [
            {
              text: 'Report',
              icon: 'flag-outline',
              destructive: true,
              onPress: () =>
                user
                  ? router.push({ pathname: '/report/[id]', params: { id: prompt.id } })
                  : router.push({ pathname: '/sign-in', params: { reason: 'report' } }),
            },
          ]
    );

  return (
    <Pressable
      onPress={open}
      disabled={deleting}
      style={[styles.more, { top: insets.top + Spacing.sm }, solid && styles.moreSolid]}
      accessibilityRole="button"
      accessibilityLabel={deleting ? 'Deleting' : 'More options'}
      accessibilityState={{ busy: deleting }}>
      {deleting ? (
        <ActivityIndicator color={iconColor} />
      ) : (
        <Ionicons name="ellipsis-horizontal" size={22} color={iconColor} />
      )}
    </Pressable>
  );
}

/**
 * The bar behind the back and ⋯ buttons once the image has scrolled away:
 * page colour from the top of the screen, a hairline below, and the title
 * between the buttons, so the page still says what it is.
 */
function SolidHeader({ title }: { title: string }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(Duration.fast)}
      exiting={reduceMotion ? undefined : FadeOut.duration(Duration.fast)}
      style={[
        styles.header,
        {
          height: insets.top + HEADER_HEIGHT,
          paddingTop: insets.top,
          backgroundColor: colors.background,
          borderBottomColor: colors.border,
        },
      ]}>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={MaxFontScale.tight}
        style={[styles.headerTitle, { color: colors.foreground }]}
        accessibilityRole="header">
        {title}
      </Text>
    </Animated.View>
  );
}

/** Tapping the creator opens their profile. Follow sits on the right, except on your own. */
function CreatorRow({ userId, creator }: { userId: string; creator: NonNullable<FeedPrompt['creator']> }) {
  const colors = useTheme();
  const { creator: full, isOwn, toggleFollow } = useCreator(userId);
  const following = full?.followedByViewer ?? false;

  return (
    <View style={styles.creator}>
      <Pressable
        onPress={() => router.push({ pathname: '/profile/[id]', params: { id: userId } })}
        style={styles.creatorLink}
        accessibilityRole="link"
        accessibilityLabel={`${creator.displayName}, open profile`}>
        {creator.avatarUrl ? (
          <Image source={{ uri: creator.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.initial, { color: colors.secondaryForeground }]}>
              {creator.displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.creatorText}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
              {creator.displayName}
            </Text>
            {creator.verified && <Ionicons name="checkmark-circle" size={14} color="#0095F6" />}
          </View>
          {creator.username && (
            <Text style={[styles.small, { color: colors.mutedForeground }]}>@{creator.username}</Text>
          )}
        </View>
      </Pressable>

      {!isOwn && (
        <Pressable
          onPress={toggleFollow}
          // The pill is 34 tall; this makes the tap area the full 44.
          hitSlop={{ top: 5, bottom: 5 }}
          style={[
            styles.followButton,
            following
              ? { borderColor: colors.input, borderWidth: 1 }
              : { backgroundColor: colors.primary },
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: following }}>
          <Text
            maxFontSizeMultiplier={MaxFontScale.control}
            style={[
              styles.followLabel,
              { color: following ? colors.foreground : colors.primaryForeground },
            ]}>
            {following ? 'Following' : 'Follow'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function Stats({ prompt, social }: { prompt: FeedPrompt; social: PromptSocial | undefined }) {
  const colors = useTheme();

  return (
    <View style={styles.metaRow}>
      <Stat icon="eye-outline" value={prompt.viewCount} label="views" />
      <Stat icon="copy-outline" value={prompt.copyCount} label="copies" />
      {social && <Stat icon="heart-outline" value={social.likeCount} label="likes" />}
      {/* No rating yet says nothing: the stars to give the first one are just below. */}
      {social && social.ratingAverage !== null && (
        <View
          style={styles.stat}
          accessibilityLabel={`Rated ${social.ratingAverage.toFixed(1)} out of 5 by ${social.ratingCount}`}>
          <Ionicons name="star" size={13} color={colors.goldInk} />
          <Text style={[styles.small, styles.number, { color: colors.goldInk }]} maxFontSizeMultiplier={MaxFontScale.tight}>
            {social.ratingAverage.toFixed(1)}
          </Text>
          <Text style={[styles.small, { color: colors.mutedForeground }]}>({social.ratingCount})</Text>
        </View>
      )}
    </View>
  );
}

function Stat({ icon, value, label }: { icon: keyof typeof Ionicons.glyphMap; value: number; label: string }) {
  const colors = useTheme();

  return (
    <View style={styles.stat} accessibilityLabel={`${value} ${label}`}>
      <Ionicons name={icon} size={13} color={colors.mutedForeground} />
      <Text style={[styles.small, styles.number, { color: colors.mutedForeground }]} maxFontSizeMultiplier={MaxFontScale.tight}>
        {value.toLocaleString()}
      </Text>
    </View>
  );
}

/**
 * "Does this prompt work?", web's Prompt Accuracy Rating. Nothing on web ever
 * asks for a rating, which is why most prompts have no rating yet, so after a
 * copy the line underneath asks directly.
 */
function Rating({
  social,
  onRate,
  justCopied,
}: {
  social: PromptSocial;
  onRate: (rating: number) => void;
  justCopied: boolean;
}) {
  const colors = useTheme();
  const mine = social.myRating;

  const hint = mine
    ? `You rated it ${mine} out of 5. Tap to change.`
    : justCopied
      ? 'Copied. Once you have tried it, rate how well it worked.'
      : 'Rate how closely the result matched the image.';

  return (
    <View style={[styles.rating, { borderColor: colors.border }]}>
      <Text style={[styles.ratingTitle, { color: colors.foreground }]}>Does this prompt work?</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            onPress={() => onRate(value)}
            hitSlop={4}
            style={styles.star}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${value} out of 5`}
            accessibilityState={{ selected: mine === value }}>
            <Ionicons
              name={mine && value <= mine ? 'star' : 'star-outline'}
              size={28}
              color={mine && value <= mine ? colors.goldInk : colors.mutedForeground}
            />
          </Pressable>
        ))}
      </View>
      <Text style={[styles.small, { color: justCopied && !mine ? colors.foreground : colors.mutedForeground }]}>
        {hint}
      </Text>
    </View>
  );
}

/**
 * Copy, like, save and share, pinned to the bottom.
 *
 * Copy: signed out it opens the sign in sheet, since the
 * database will not hand over the text to anyone else. Signed in it fetches
 * the text, puts it on the clipboard, buzzes, reads "Copied" for a moment and
 * counts the copy. The text is never kept in state or shown.
 */
function ActionBar({
  prompt,
  social,
  onLike,
  onSave,
  onCopied,
  bottomInset,
  invitation,
}: {
  prompt: FeedPrompt;
  social: PromptSocial | undefined;
  onLike: () => void;
  onSave: () => void;
  onCopied: () => void;
  bottomInset: number;
  /** Shown just above the buttons, where the thumb already is after a copy. */
  invitation?: ReactNode;
}) {
  const colors = useTheme();
  const { copy: copyPrompt, state: copyState } = useCopyPrompt();

  const copy = async () => {
    if (await copyPrompt(prompt.id)) onCopied();
  };

  const share = () =>
    sharePrompt({ id: prompt.id, title: prompt.title }).catch((error) =>
      console.warn('Share failed', error)
    );

  const liked = social?.liked ?? false;
  const saved = social?.saved ?? false;

  return (
    <View
      style={[
        styles.actionBarWrap,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          paddingBottom: bottomInset + Spacing.sm,
        },
      ]}>
      {invitation}
      <View style={styles.actionBar}>
        <View style={styles.flex}>
          <Button
            label={copyState === 'copied' ? 'Copied' : 'Copy prompt'}
            icon={copyState === 'copied' ? 'checkmark' : 'copy-outline'}
            onPress={copy}
            loading={copyState === 'copying'}
          />
        </View>
        <IconButton
          icon={liked ? 'heart' : 'heart-outline'}
          color={liked ? colors.destructive : colors.foreground}
          label={liked ? 'Unlike' : 'Like'}
          onPress={onLike}
        />
        <IconButton
          icon={saved ? 'bookmark' : 'bookmark-outline'}
          color={saved ? colors.goldInk : colors.foreground}
          label={saved ? 'Remove from saved' : 'Save'}
          onPress={onSave}
        />
        <IconButton icon="share-outline" color={colors.foreground} label="Share" onPress={share} />
      </View>
    </View>
  );
}

/**
 * "More like this": up to six prompts sharing a tag, in two plain columns.
 * Not a second scrolling list inside the page, which would fight the page's
 * own scroll. Tapping one hands its card to the next page, so it opens with
 * the image and title already in place.
 */
function MoreLikeThis({ prompt }: { prompt: FeedPrompt }) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const { data: related } = useQuery({
    queryKey: ['related', prompt.id],
    queryFn: () => getRelatedPrompts(prompt),
  });

  if (!related || related.length === 0) return null;

  const open = (item: FeedPrompt) => {
    queryClient.setQueryData(['prompt', item.id], item);
    router.push({ pathname: '/prompt/[id]', params: { id: item.id } });
  };

  const columns = [related.filter((_, i) => i % 2 === 0), related.filter((_, i) => i % 2 === 1)];

  return (
    <View style={styles.related}>
      <Text style={[styles.relatedTitle, { color: colors.foreground }]}>More like this</Text>
      <View style={styles.relatedColumns}>
        {columns.map((column, i) => (
          <View key={i} style={styles.flex}>
            {column.map((item) => (
              <PromptCard key={item.id} prompt={item} onPress={() => open(item)} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Shown right after a copy, above the bottom bar: the prompt is on the
 * clipboard, and one tap opens the AI app it was written for.
 */
function ToolOffer({ tool, onOpen, onDismiss }: { tool: ToolApp; onOpen: () => void; onDismiss: () => void }) {
  const colors = useTheme();

  return (
    <View
      style={[styles.invitation, { backgroundColor: colors.secondary }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <Ionicons name="checkmark-circle" size={20} color={colors.goldInk} />
      <View style={styles.flex}>
        <Text style={[styles.invitationText, { color: colors.foreground }]}>
          Copied. Paste it in {tool.name}.
        </Text>
        <Pressable onPress={onOpen} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.invitationLink, { color: colors.goldInk }]}>Open {tool.name} →</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        style={styles.invitationClose}
        accessibilityRole="button"
        accessibilityLabel={`Dismiss open in ${tool.name}`}>
        <Ionicons name="close" size={18} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

/** Web's RatingInvitation (web #130), as a card above the bottom bar. */
function RatingInvitation({ onRate, onDismiss }: { onRate: () => void; onDismiss: () => void }) {
  const colors = useTheme();

  return (
    <View
      style={[styles.invitation, { backgroundColor: colors.secondary }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <View style={styles.flex}>
        <Text style={[styles.invitationText, { color: colors.foreground }]}>
          Did it work?
        </Text>
        <Pressable onPress={onRate} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.invitationLink, { color: colors.goldInk }]}>Rate how close you got</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        style={styles.invitationClose}
        accessibilityRole="button"
        accessibilityLabel="Dismiss rating invitation">
        <Ionicons name="close" size={18} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}


/** Image block, three text lines and a stat row. */
function PromptSkeleton() {
  const colors = useTheme();
  const block = { backgroundColor: colors.secondary };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.image, block, { aspectRatio: 0.8 }]} />
      <View style={[styles.body, { gap: Spacing.md }]}>
        <View style={[styles.line, block, { width: '80%', height: 20 }]} />
        <View style={[styles.line, block, { width: '45%' }]} />
        <View style={[styles.line, block, { width: '60%' }]} />
      </View>
      <FloatingBack />
    </View>
  );
}

function Problem({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action: { label: string; onPress: () => void };
}) {
  const colors = useTheme();

  return (
    <View style={[styles.screen, styles.problem, { backgroundColor: colors.background }]}>
      <Text style={[styles.problemTitle, { color: colors.foreground }]}>{title}</Text>
      {body && <Text style={[styles.small, { color: colors.mutedForeground }]}>{body}</Text>}
      <View style={styles.problemAction}>
        <Button label={action.label} variant="outline" onPress={action.onPress} />
      </View>
      <FloatingBack />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  image: {
    width: '100%',
  },
  body: {
    padding: Spacing.base,
    gap: Spacing.base,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  creator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  creatorLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  creatorText: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
    flexShrink: 1,
  },
  followButton: {
    minHeight: 34,
    paddingHorizontal: Spacing.base,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.md,
    rowGap: Spacing.xs,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  tagLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  rating: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.base,
    gap: Spacing.sm,
  },
  ratingTitle: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  stars: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  star: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  related: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
  },
  relatedTitle: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    marginBottom: Spacing.md,
  },
  relatedColumns: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBarWrap: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  invitation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.base,
  },
  invitationText: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  invitationLink: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  invitationClose: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontFamily: Fonts.sansSemibold,
    fontSize: FontSize.base,
    textAlign: 'center',
    // Clear of the buttons on both sides.
    paddingHorizontal: Spacing.base + TouchTarget + Spacing.sm,
  },
  more: {
    position: 'absolute',
    right: Spacing.base,
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreSolid: {
    backgroundColor: 'transparent',
  },
  line: {
    height: 12,
    borderRadius: Radius.sm,
  },
  problem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  problemTitle: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    textAlign: 'center',
  },
  problemAction: {
    marginTop: Spacing.base,
    alignSelf: 'stretch',
  },
});
