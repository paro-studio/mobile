import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { Button } from '@/components/button';
import { Message } from '@/components/message';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { profileQueryKey, useAuth } from '@/hooks/use-auth';
import { useCreator } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import { USERNAME_PATTERN } from '@/services/auth';
import { ProfileFieldError, updateProfile, type Creator } from '@/services/profiles';
import { PictureLimitError, uploadAvatar, uploadBanner, type PickedImage } from '@/services/storage';

/** Web's form limits, below the database's 100 and 500. */
const NAME_MAX = 50;
const BIO_MAX = 300;

/**
 * Edit profile: banner, photo, username, name and bio, the same fields as
 * web's Settings page. Pictures are uploaded when Save is tapped, not when
 * picked, so backing out changes nothing.
 */
export default function EditProfileScreen() {
  const colors = useTheme();
  const { user } = useAuth();
  const { creator, isPending, refetch } = useCreator(user?.id ?? '');

  if (creator && user) {
    return (
      <Screen bottom>
        <EditForm userId={user.id} creator={creator} />
      </Screen>
    );
  }

  // Loading, or it failed: either way there has to be a way back out.
  return (
    <Screen bottom>
      <Header />
      {isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
      ) : (
        <Message
          title="Could not load your profile"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => void refetch() }}
        />
      )}
    </Screen>
  );
}

function Header() {
  const colors = useTheme();

  return (
    <View style={[styles.header, { borderBottomColor: colors.border }]}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
        <Text style={[styles.cancel, { color: colors.mutedForeground }]}>Cancel</Text>
      </Pressable>
      <Text style={[styles.title, { color: colors.foreground }]}>Edit profile</Text>
      <View style={styles.spacer} />
    </View>
  );
}

function EditForm({ userId, creator }: { userId: string; creator: Creator }) {
  const colors = useTheme();
  const queryClient = useQueryClient();

  const [avatar, setAvatar] = useState<PickedImage | null>(null);
  const [cover, setCover] = useState<PickedImage | null>(null);
  const [username, setUsername] = useState(creator.username ?? '');
  const [fullName, setFullName] = useState((creator.fullName ?? '').slice(0, NAME_MAX));
  const [bio, setBio] = useState(creator.bio ?? '');
  // The return key moves from field to field.
  const nameInput = useRef<TextInput>(null);
  const bioInput = useRef<TextInput>(null);

  const usernameProblem = !USERNAME_PATTERN.test(username)
    ? 'Lowercase letters, numbers and underscores, 3 to 30 characters'
    : null;

  const save = useMutation({
    // Try now even if the phone looks offline, and fail with a message,
    // rather than wait silently behind a spinner for a connection.
    networkMode: 'always',
    mutationFn: async () => {
      // The words first: a taken username or a field the database refuses
      // fails here, before anything is uploaded. Pictures replace the file
      // at the same address, so uploading first would change the photo
      // everyone sees even when the save then failed.
      const edits = { username, fullName, bio, avatarUrl: creator.avatarUrl, coverUrl: creator.coverUrl };
      await updateProfile(userId, edits);
      if (!avatar && !cover) return;

      const avatarUrl = avatar ? await uploadAvatar(userId, avatar) : creator.avatarUrl;
      const coverUrl = cover ? await uploadBanner(userId, cover) : creator.coverUrl;
      await updateProfile(userId, { ...edits, avatarUrl, coverUrl });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['creator', userId] });
      queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
      // Cards and prompt pages carry the creator's name and photo too.
      for (const queryKey of [['prompts', 'feed'], ['creator-prompts'], ['prompt'], ['library']]) {
        queryClient.invalidateQueries({ queryKey });
      }
      router.back();
    },
    onError: (error) =>
      dialog.alert(
        'Could not save',
        error instanceof ProfileFieldError || error instanceof PictureLimitError
          ? error.message
          : 'Something went wrong. Please try again.'
      ),
  });

  const pick = async (set: (image: PickedImage) => void, aspect: [number, number]) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect,
      quality: 1,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (asset) set({ uri: asset.uri, width: asset.width, height: asset.height });
  };

  const coverUri = cover?.uri ?? creator.coverUrl;
  const avatarUri = avatar?.uri ?? creator.avatarUrl;
  const inputStyle = [styles.input, { backgroundColor: colors.secondary, color: colors.foreground }];

  return (
    <>
      <Header />

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Pressable
            onPress={() => pick(setCover, [3, 1])}
            style={[styles.cover, { backgroundColor: colors.secondary }]}
            accessibilityRole="button"
            accessibilityLabel="Change banner">
            {coverUri && <Image source={{ uri: coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" />}
            <EditBadge />
          </Pressable>

          <Pressable
            onPress={() => pick(setAvatar, [1, 1])}
            style={[styles.avatar, { borderColor: colors.background, backgroundColor: colors.muted }]}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo">
            {avatarUri && <Image source={{ uri: avatarUri }} style={StyleSheet.absoluteFill} />}
            <EditBadge />
          </Pressable>

          <View style={styles.fields}>
            <Field label="Username" error={username ? usernameProblem : null}>
              <TextInput
                value={username}
                onChangeText={(text) => setUsername(text.toLowerCase().trim())}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={30}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => nameInput.current?.focus()}
                style={inputStyle}
              />
            </Field>

            <Field label="Display name" hint={`${fullName.length}/${NAME_MAX}`}>
              <TextInput
                ref={nameInput}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your name"
                placeholderTextColor={colors.mutedForeground}
                maxLength={NAME_MAX}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => bioInput.current?.focus()}
                style={inputStyle}
              />
            </Field>

            <Field label="Bio" hint={`${bio.length}/${BIO_MAX}`}>
              <TextInput
                ref={bioInput}
                value={bio}
                onChangeText={setBio}
                placeholder="A line or two about you"
                placeholderTextColor={colors.mutedForeground}
                multiline
                maxLength={BIO_MAX}
                textAlignVertical="top"
                style={[...inputStyle, styles.multiline]}
              />
            </Field>

            <Button
              label="Save"
              onPress={() => save.mutate()}
              loading={save.isPending}
              disabled={!!usernameProblem}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

function EditBadge() {
  return (
    <View style={styles.badge}>
      <Ionicons name="camera-outline" size={16} color="#fff" />
    </View>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  const colors = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      {children}
      {error ? (
        <Text style={[styles.hint, { color: colors.destructive }]}>{error}</Text>
      ) : (
        hint && <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text>
      )}
    </View>
  );
}

const AVATAR = 88;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    width: 60,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  spacer: {
    width: 60,
  },
  content: {
    paddingBottom: Spacing.xxl,
  },
  cover: {
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: Radius.pill,
    borderWidth: 3,
    marginTop: -AVATAR / 2,
    marginLeft: Spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fields: {
    padding: Spacing.base,
    gap: Spacing.lg,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  input: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.base,
  },
  multiline: {
    minHeight: 100,
    paddingTop: Spacing.md,
  },
});
