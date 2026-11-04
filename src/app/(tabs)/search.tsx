import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Message } from '@/components/message';
import { GridSkeleton, GUTTER, PromptGrid } from '@/components/prompt-grid';
import { Screen } from '@/components/screen';
import { TagFilter } from '@/components/tag-filter';
import { STANDARD_TAGS } from '@/constants/tags';
import { FontSize, Fonts, Radius, Spacing, TouchTarget, MaxFontScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addRecentSearch, getRecentSearches, removeRecentSearch } from '@/lib/recent-searches';
import { cleanSearch } from '@/lib/search-text';
import { FEED_PAGE_SIZE, searchPrompts } from '@/services/prompts';
import { searchCreators, type CreatorResult } from '@/services/profiles';

/** Wait this long after the last keystroke before searching. */
const DEBOUNCE_MS = 300;

/**
 * Search. Server side, so it finds every prompt, not only the newest
 * 100 like web does (web #82). Matches prompt titles and tags, and creators by
 * username or name. Tag chips filter with or without a query.
 *
 * With nothing typed and no tags picked, it shows recent searches.
 */
export default function SearchScreen() {
  const colors = useTheme();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    getRecentSearches().then(setRecent);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(cleanSearch(input)), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const active = query.length > 0 || tags.length > 0;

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
        <TagFilter tags={STANDARD_TAGS} selected={tags} onToggle={toggleTag} onClear={() => setTags([])} />
      </View>

      {active ? (
        <Results query={query} tags={tags} />
      ) : (
        <Recent
          items={recent}
          onPick={runRecent}
          onRemove={(value) => removeRecentSearch(value).then(setRecent)}
        />
      )}
    </Screen>
  );
}

function Results({ query, tags }: { query: string; tags: string[] }) {
  const prompts = useInfiniteQuery({
    queryKey: ['search', query, tags],
    queryFn: ({ pageParam }) => searchPrompts(query, tags, pageParam),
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
            title={query ? `Nothing found for "${query}"` : 'Nothing matches those tags'}
            body="Try a different search or browse tags."
          />
        )
      }
    />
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

function Recent({
  items,
  onPick,
  onRemove,
}: {
  items: string[];
  onPick: (value: string) => void;
  onRemove: (value: string) => void;
}) {
  const colors = useTheme();

  if (items.length === 0) {
    return (
      <Message
        icon="search-outline"
        title="Find a prompt"
        body="Search by title, tag or creator, or pick a tag above to browse."
      />
    );
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <SectionTitle>Recent</SectionTitle>
      {items.map((item) => (
        <View key={item} style={styles.recentRow}>
          <Pressable
            onPress={() => onPick(item)}
            style={styles.recentMain}
            accessibilityRole="button"
            accessibilityLabel={`Search for ${item}`}>
            <Ionicons name="time-outline" size={18} color={colors.mutedForeground} />
            <Text style={[styles.recentText, { color: colors.foreground }]} numberOfLines={1}>
              {item}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onRemove(item)}
            style={styles.remove}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item} from recent searches`}>
            <Ionicons name="close" size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>
      ))}
    </ScrollView>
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
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GUTTER,
  },
  recentMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget,
  },
  recentText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
  remove: {
    width: TouchTarget + Spacing.sm,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
