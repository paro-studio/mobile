import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Message } from '@/components/message';
import { GridSkeleton, GUTTER, PromptGrid } from '@/components/prompt-grid';
import { PromptImage } from '@/components/prompt-image';
import { Screen } from '@/components/screen';
import { TagFilter } from '@/components/tag-filter';
import { ToolBadge } from '@/components/tool-badge';
import { AI_TOOLS, OTHER_AI_TOOL } from '@/constants/ai-tools';
import { STANDARD_TAGS } from '@/constants/tags';
import { FontSize, Fonts, Radius, Spacing, TouchTarget, MaxFontScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dailyMix, styleCovers, today, toolsInUse, trending } from '@/lib/explore';
import { addRecentSearch, getRecentSearches, removeRecentSearch } from '@/lib/recent-searches';
import { cleanSearch } from '@/lib/search-text';
import { FEED_PAGE_SIZE, getExplorePool, searchPrompts, type FeedPrompt } from '@/services/prompts';
import { searchCreators, type CreatorResult } from '@/services/profiles';

/** Wait this long after the last keystroke before searching. */
const DEBOUNCE_MS = 300;

/**
 * The style tiles' fade: thin, faint layers, each starting a little lower and
 * all running to the bottom edge, so the dark builds up smoothly. Strips laid
 * end to end left visible seams between them.
 */
const FADE_LAYERS = 20;
const FADE = Array.from({ length: FADE_LAYERS }, (_, layer) => `${(layer / FADE_LAYERS) * 100}%` as const);

/** How many prompts the Trending row holds. */
const TRENDING_COUNT = 10;

/** The tools Explore can list. "Other" is a choice, not a tool. */
const LISTED_TOOLS = AI_TOOLS.filter((tool) => tool !== OTHER_AI_TOOL);

/**
 * Search, and Explore before anything is typed.
 *
 * Search is server side, so it finds every prompt, not only the newest 100
 * like web does (web #82). It matches prompt titles and tags, and creators by
 * username or name, creators first. Tags and a tool narrow it, with or
 * without words.
 *
 * With nothing typed or picked, the page is Explore: recent searches, what is
 * trending, the tools, the styles as picture tiles, and a daily mix. Picking
 * a tool or style turns it into results; clearing them, or Back, returns.
 */
export default function SearchScreen() {
  const colors = useTheme();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tool, setTool] = useState<string>();
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    getRecentSearches().then(setRecent);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(cleanSearch(input)), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const active = query.length > 0 || tags.length > 0 || tool !== undefined;

  const clearAll = useCallback(() => {
    setInput('');
    setQuery('');
    setTags([]);
    setTool(undefined);
  }, []);

  // Back from results goes to Explore, not out of the app.
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        clearAll();
        return true;
      });
      return () => subscription.remove();
    }, [active, clearAll])
  );

  const remember = (value: string) => addRecentSearch(value).then(setRecent);

  const runRecent = (value: string) => {
    setInput(value);
    setQuery(cleanSearch(value));
    remember(value);
    Keyboard.dismiss();
  };

  const toggleTag = (tag: string) =>
    setTags((current) =>
      current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag].sort()
    );

  return (
    <Screen>
      <View style={styles.top}>
        <View style={[styles.searchBox, { backgroundColor: colors.secondary }]}>
          <Ionicons name="search-outline" size={18} color={colors.mutedForeground} />
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => remember(input)}
            placeholder="Search prompts and creators"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: colors.foreground }]}
            accessibilityLabel="Search"
          />
          {input.length > 0 && (
            <Pressable
              onPress={() => {
                setInput('');
                setQuery('');
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
        {/* The filters show once something is being searched; before that,
            Explore's style tiles do their job. */}
        {active && (
          <TagFilter
            tags={STANDARD_TAGS}
            selected={tags}
            onToggle={toggleTag}
            onClear={() => setTags([])}
            leading={
              tool && (
                <Pressable
                  onPress={() => setTool(undefined)}
                  hitSlop={{ top: 8, bottom: 8 }}
                  style={[styles.toolFilter, { backgroundColor: colors.foreground }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove the ${tool} filter`}>
                  <ToolBadge tool={tool} color={colors.background} full />
                  <Ionicons name="close" size={14} color={colors.background} />
                </Pressable>
              )
            }
          />
        )}
      </View>

      {active ? (
        <Results query={query} tags={tags} tool={tool} />
      ) : (
        <Explore
          recent={recent}
          onPickRecent={runRecent}
          onRemoveRecent={(value) => removeRecentSearch(value).then(setRecent)}
          onPickTag={(tag) => setTags([tag])}
          onPickTool={setTool}
        />
      )}
    </Screen>
  );
}

function Results({ query, tags, tool }: { query: string; tags: string[]; tool?: string }) {
  const prompts = useInfiniteQuery({
    queryKey: ['search', query, tags, tool],
    queryFn: ({ pageParam }) => searchPrompts(query, tags, pageParam, tool),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < FEED_PAGE_SIZE ? undefined : allPages.length,
  });

  // Creators only match typed words; tags are about prompts.
  const creators = useQuery({
    queryKey: ['search-creators', query],
    queryFn: () => searchCreators(query),
    enabled: query.length > 0,
  });

  const results = prompts.data?.pages.flat() ?? [];
  const people = query ? (creators.data ?? []) : [];

  return (
    <PromptGrid
      prompts={results}
      refreshing={prompts.isRefetching}
      onRefresh={prompts.refetch}
      loadingMore={prompts.isFetchingNextPage}
      onEndReached={() => {
        if (prompts.hasNextPage && !prompts.isFetchingNextPage) prompts.fetchNextPage();
      }}
      header={
        <View>
          {people.length > 0 && <CreatorRow creators={people} />}
          {results.length > 0 && <SectionTitle>Prompts</SectionTitle>}
          {/* Creators matched but no prompts did: said quietly, so the empty
              space below does not look like it is still loading. */}
          {people.length > 0 && results.length === 0 && !prompts.isPending && !prompts.error && (
            <NoPromptsLine query={query} />
          )}
        </View>
      }
      empty={
        prompts.isPending ? (
          <GridSkeleton />
        ) : prompts.error ? (
          <Message
            title="Could not search"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => prompts.refetch() }}
          />
        ) : people.length > 0 ? undefined : (
          <Message
            icon="search-outline"
            title={query ? `Nothing found for "${query}"` : 'Nothing matches those filters'}
            body="Try a different search or browse tags."
          />
        )
      }
    />
  );
}

function NoPromptsLine({ query }: { query: string }) {
  const colors = useTheme();
  return (
    <Text style={[styles.small, styles.noPrompts, { color: colors.mutedForeground }]}>
      {`No prompts match '${query}'.`}
    </Text>
  );
}

/** Matching creators, scrolling sideways above the prompt results. */
function CreatorRow({ creators }: { creators: CreatorResult[] }) {
  const colors = useTheme();

  return (
    <View>
      <SectionTitle>Creators</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.creators}>
        {creators.map((creator) => (
          <Pressable
            key={creator.id}
            onPress={() => router.push({ pathname: '/profile/[id]', params: { id: creator.id } })}
            style={styles.creator}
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
            <View style={styles.creatorName}>
              <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1} maxFontSizeMultiplier={MaxFontScale.tight}>
                {creator.displayName}
              </Text>
              {creator.verified && <Ionicons name="checkmark-circle" size={13} color="#0095F6" />}
            </View>
            <Text style={[styles.small, { color: colors.mutedForeground }]} numberOfLines={1} maxFontSizeMultiplier={MaxFontScale.tight}>
              @{creator.username}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * Explore: what Search shows before anything is typed. Everything comes from
 * one request (getExplorePool) and is arranged on the phone.
 */
function Explore({
  recent,
  onPickRecent,
  onRemoveRecent,
  onPickTag,
  onPickTool,
}: {
  recent: string[];
  onPickRecent: (value: string) => void;
  onRemoveRecent: (value: string) => void;
  onPickTag: (tag: string) => void;
  onPickTool: (tool: string) => void;
}) {
  const pool = useQuery({ queryKey: ['explore'], queryFn: getExplorePool, staleTime: 5 * 60 * 1000 });
  // Read once per visit: the order should not change under someone's thumb.
  const [now] = useState(() => Date.now());

  const sections = useMemo(() => {
    const prompts = pool.data ?? [];
    const hot = trending(prompts, now, TRENDING_COUNT);
    const hotIds = new Set(hot.map((prompt) => prompt.id));
    return {
      hot,
      tools: toolsInUse(prompts, LISTED_TOOLS),
      styles: styleCovers(prompts, STANDARD_TAGS),
      // Trending prompts are already above; the mix is everything else.
      mix: dailyMix(
        prompts.filter((prompt) => !hotIds.has(prompt.id)),
        today(now),
        now
      ),
    };
  }, [pool.data, now]);

  return (
    <PromptGrid
      prompts={sections.mix}
      refreshing={pool.isRefetching}
      onRefresh={pool.refetch}
      header={
        <View style={styles.explore}>
          {recent.length > 0 && <RecentRow items={recent} onPick={onPickRecent} onRemove={onRemoveRecent} />}
          {sections.hot.length > 0 && <TrendingRow prompts={sections.hot} />}
          {sections.tools.length > 1 && <ToolRow tools={sections.tools} onPick={onPickTool} />}
          {sections.styles.length > 0 && <StyleRow styles={sections.styles} onPick={onPickTag} />}
          {sections.mix.length > 0 && <SectionTitle>Explore</SectionTitle>}
        </View>
      }
      empty={
        pool.isPending ? (
          <GridSkeleton />
        ) : pool.error ? (
          <Message
            title="Could not load Explore"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => pool.refetch() }}
          />
        ) : sections.hot.length > 0 ? undefined : (
          <Message
            icon="search-outline"
            title="Find a prompt"
            body="Search by title, tag or creator."
          />
        )
      }
    />
  );
}

/** Recent searches as chips, each with its own remove button. */
function RecentRow({
  items,
  onPick,
  onRemove,
}: {
  items: string[];
  onPick: (value: string) => void;
  onRemove: (value: string) => void;
}) {
  const colors = useTheme();

  return (
    <View>
      <SectionTitle>Recent</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}>
        {items.map((item) => (
          <View key={item} style={[styles.recentChip, { backgroundColor: colors.secondary }]}>
            <Pressable
              onPress={() => onPick(item)}
              hitSlop={{ top: 8, bottom: 8 }}
              style={styles.recentMain}
              accessibilityRole="button"
              accessibilityLabel={`Search for ${item}`}>
              <Ionicons name="time-outline" size={14} color={colors.mutedForeground} />
              <Text
                style={[styles.chipLabel, { color: colors.secondaryForeground }]}
                numberOfLines={1}
                maxFontSizeMultiplier={MaxFontScale.control}>
                {item}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onRemove(item)}
              hitSlop={{ top: 8, bottom: 8, right: 6 }}
              style={styles.recentRemove}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item} from recent searches`}>
              <Ionicons name="close" size={14} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Trending now: a sideways row of tall pictures, each opening its prompt. */
function TrendingRow({ prompts }: { prompts: FeedPrompt[] }) {
  const colors = useTheme();

  return (
    <View>
      <SectionTitle>Trending now</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
        {prompts.map((prompt) => (
          <Pressable
            key={prompt.id}
            onPress={() => router.push({ pathname: '/prompt/[id]', params: { id: prompt.id } })}
            style={({ pressed }) => [styles.trending, { opacity: pressed ? 0.85 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={`${prompt.title}, trending`}>
            <PromptImage
              imageUrl={prompt.imageUrl}
              style={[styles.trendingImage, { backgroundColor: colors.secondary }]}
              contentFit="cover"
              recyclingKey={prompt.id}
            />
            <Text
              style={[styles.trendingTitle, { color: colors.foreground }]}
              numberOfLines={2}
              maxFontSizeMultiplier={MaxFontScale.tight}>
              {prompt.title}
            </Text>
            <ToolBadge tool={prompt.aiTool} color={colors.mutedForeground} full />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** By tool: one chip per tool with prompts, with its logo and how many. */
function ToolRow({ tools, onPick }: { tools: { tool: string; count: number }[]; onPick: (tool: string) => void }) {
  const colors = useTheme();

  return (
    <View>
      <SectionTitle>By tool</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {tools.map(({ tool, count }) => (
          <Pressable
            key={tool}
            onPress={() => onPick(tool)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={({ pressed }) => [
              styles.toolChip,
              { borderColor: colors.input, backgroundColor: pressed ? colors.secondary : 'transparent' },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Prompts for ${tool}, ${count}`}>
            <ToolBadge tool={tool} color={colors.foreground} full />
            <Text style={[styles.chipLabel, { color: colors.mutedForeground }]} maxFontSizeMultiplier={MaxFontScale.control}>
              {count}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** Browse styles: the standard tags as picture tiles, each cover a real prompt. */
function StyleRow({
  styles: covers,
  onPick,
}: {
  styles: { tag: string; imageUrl: string }[];
  onPick: (tag: string) => void;
}) {
  const colors = useTheme();

  return (
    <View>
      <SectionTitle>Browse styles</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
        {covers.map(({ tag, imageUrl }) => (
          <Pressable
            key={tag}
            onPress={() => onPick(tag)}
            style={({ pressed }) => [styles.style, { opacity: pressed ? 0.85 : 1, backgroundColor: colors.secondary }]}
            accessibilityRole="button"
            accessibilityLabel={`Browse ${tag}`}>
            <PromptImage imageUrl={imageUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
            {/* A fade to dark at the bottom, so the white label reads on any
                picture. Layers rather than a gradient view, which would need a
                native library. */}
            <View style={styles.styleFade} pointerEvents="none">
              {FADE.map((top) => (
                <View key={top} style={[styles.fadeLayer, { top }]} />
              ))}
            </View>
            <Text style={styles.styleLabel} numberOfLines={1} maxFontSizeMultiplier={MaxFontScale.tight}>
              {tag}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  const colors = useTheme();
  return <Text style={[styles.section, { color: colors.foreground }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  top: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: GUTTER,
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget,
    borderRadius: Radius.base,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    paddingVertical: Spacing.sm,
  },
  section: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    paddingHorizontal: GUTTER,
    marginTop: Spacing.base,
    marginBottom: Spacing.md,
  },
  creators: {
    paddingHorizontal: GUTTER,
    gap: Spacing.md,
  },
  creator: {
    width: 96,
    alignItems: 'center',
    gap: 2,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    marginBottom: Spacing.xs,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
  },
  creatorName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: '100%',
  },
  name: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    flexShrink: 1,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  noPrompts: {
    paddingHorizontal: GUTTER,
    marginTop: Spacing.lg,
  },
  toolFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  explore: {
    paddingBottom: Spacing.xs,
  },
  chips: {
    gap: 6,
    paddingHorizontal: GUTTER,
  },
  chipLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    flexShrink: 1,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    maxWidth: 220,
  },
  recentMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 10,
    paddingVertical: 6,
    flexShrink: 1,
  },
  recentRemove: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  tiles: {
    gap: Spacing.md,
    paddingHorizontal: GUTTER,
  },
  trending: {
    width: 132,
    gap: 4,
  },
  trendingImage: {
    width: 132,
    aspectRatio: 3 / 4,
    borderRadius: Radius.card,
    marginBottom: 2,
  },
  trendingTitle: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.sm,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    minHeight: 36,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  style: {
    width: 112,
    height: 140,
    borderRadius: Radius.card,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  styleFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  fadeLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  styleLabel: {
    color: '#fff',
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
});
