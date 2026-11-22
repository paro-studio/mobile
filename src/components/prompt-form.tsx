import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { Button } from '@/components/button';
import { ToolBadge } from '@/components/tool-badge';
import { AI_TOOLS, FEATURED_AI_TOOL, isKnownTool, OTHER_AI_TOOL } from '@/constants/ai-tools';
import { STANDARD_TAGS } from '@/constants/tags';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts';
import type { PickedImage } from '@/services/storage';

/**
 * The tool picker's names: the card labels, but spelled out where the card
 * shortens them, since this is where someone chooses.
 */
const PICKER_LABEL: Record<string, string> = {
  'NANO BANANA (Gemini)': 'Nano Banana (Gemini)',
  'Stable Diffusion': 'Stable Diffusion',
  'Leonardo AI': 'Leonardo AI',
};

const TITLE_MAX = 100;
const TAGS_MIN = 3;
const TAGS_MAX = 8;

export type PromptFormValues = {
  title: string;
  prompt: string;
  aiTool: string;
  tags: string[];
  /** A newly picked image, or null to keep `existingImageUrl`. */
  image: PickedImage | null;
};

/**
 * The prompt form, shared by Create and Edit. Same fields and limits as web:
 * an image, the prompt, a title up to 100 characters, the AI tool (Nano Banana
 * pinned first, "Other" opens a text box), and 3 to 8 tags.
 *
 * The title comes before the prompt, as on web: you name the picture while
 * looking at it, then paste the long prompt below.
 *
 * This is the one place the prompt text is on screen, and only ever the user's
 * own: it is what they are typing, or, when editing, what they wrote.
 */
export function PromptForm({
  initial,
  existingImageUrl,
  submitLabel,
  busy,
  onSubmit,
  notice,
  draftFor,
  imageLocked = false,
}: {
  initial?: Partial<Omit<PromptFormValues, 'image'>>;
  existingImageUrl?: string;
  submitLabel: string;
  busy: boolean;
  onSubmit: (values: PromptFormValues) => void;
  /** Shown above the form, for the daily upload allowance. */
  notice?: ReactNode;
  /**
   * The signed in user's id, to keep a draft on the phone as they type.
   * Create passes it; Edit does not, since the prompt is already saved.
   */
  draftFor?: string;
  /**
   * The picture cannot be changed: a former creator editing an old prompt can
   * fix its words and tags, but not post a new image. The database refuses it
   * too; this only saves them trying.
   */
  imageLocked?: boolean;
}) {
  const colors = useTheme();

  const initialTool = initial?.aiTool ?? FEATURED_AI_TOOL;
  const [image, setImage] = useState<PickedImage | null>(null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [prompt, setPrompt] = useState(initial?.prompt ?? '');
  const [tool, setTool] = useState(isKnownTool(initialTool) ? initialTool : OTHER_AI_TOOL);
  const [customTool, setCustomTool] = useState(isKnownTool(initialTool) ? '' : initialTool);
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  // Nothing is saved until the old draft has been read, or typing in the
  // first moment could overwrite it.
  const [draftReady, setDraftReady] = useState(!draftFor);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!draftFor) return;
    loadDraft(draftFor).then((draft) => {
      if (draft) {
        setImage(draft.image);
        setTitle(draft.title);
        setPrompt(draft.prompt);
        setTool(draft.tool);
        setCustomTool(draft.customTool);
        setTags(draft.tags);
        setRestored(true);
      }
      setDraftReady(true);
    });
  }, [draftFor]);

  useEffect(() => {
    if (!draftFor || !draftReady) return;
    const timer = setTimeout(
      () => saveDraft(draftFor, { image, title, prompt, tool, customTool, tags }),
      500
    );
    return () => clearTimeout(timer);
  }, [draftFor, draftReady, image, title, prompt, tool, customTool, tags]);

  // The prompt was usually just copied from the AI tool, so offer to paste it.
  // Only whether there is text is checked here; the text itself is read on
  // tap, so Android's "pasted from clipboard" notice appears only when asked.
  const [clipboardHasText, setClipboardHasText] = useState(false);
  useEffect(() => {
    const check = () => Clipboard.hasStringAsync().then(setClipboardHasText).catch(() => {});
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const pasteClipboard = async () => {
    const text = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (text) setPrompt(text);
  };

  const discardDraft = () => {
    setImage(null);
    setTitle('');
    setPrompt('');
    setTool(isKnownTool(initialTool) ? initialTool : OTHER_AI_TOOL);
    setCustomTool(isKnownTool(initialTool) ? '' : initialTool);
    setTags([]);
    setRestored(false);
    if (draftFor) clearDraft(draftFor);
  };

  const aiTool = tool === OTHER_AI_TOOL ? customTool.trim() : tool;
  const preview = image?.uri ?? existingImageUrl;

  const problems = [
    !preview && 'Add an image',
    !title.trim() && 'Add a title',
    !prompt.trim() && 'Add the prompt',
    !aiTool && 'Name the AI tool',
    tags.length < TAGS_MIN && `Add at least ${TAGS_MIN} tags`,
  ].filter(Boolean) as string[];

  const pick = async (source: 'library' | 'camera') => {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        dialog.alert('Camera access needed', 'Allow Paro to use the camera in Settings.');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

    const asset = result.canceled ? null : result.assets[0];
    if (asset) setImage({ uri: asset.uri, width: asset.width, height: asset.height });
  };

  const chooseImage = () =>
    dialog.menu('Add an image', [
      { text: 'Photo library', icon: 'images-outline', onPress: () => pick('library') },
      { text: 'Take a photo', icon: 'camera-outline', onPress: () => pick('camera') },
    ]);

  const toggleTag = (tag: string) =>
    setTags((current) =>
      current.includes(tag)
        ? current.filter((t) => t !== tag)
        : current.length < TAGS_MAX
          ? [...current, tag]
          : current
    );

  const addCustomTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !tags.includes(tag) && tags.length < TAGS_MAX) setTags([...tags, tag]);
    setTagInput('');
  };

  const customTags = tags.filter((tag) => !(STANDARD_TAGS as readonly string[]).includes(tag));
  const inputStyle = [styles.input, { backgroundColor: colors.secondary, color: colors.foreground }];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        {notice}

        {restored && (
          <View style={[styles.draftBar, { borderColor: colors.border }]}>
            <Ionicons name="document-text-outline" size={16} color={colors.mutedForeground} />
            <Text style={[styles.draftText, { color: colors.foreground }]}>
              Picked up where you left off
            </Text>
            <Pressable onPress={discardDraft} hitSlop={10} accessibilityRole="button">
              <Text style={[styles.draftAction, { color: colors.mutedForeground }]}>Discard</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={chooseImage}
          disabled={busy || imageLocked}
          style={[styles.imageBox, { backgroundColor: colors.secondary, borderColor: colors.input }]}
          accessibilityRole={imageLocked ? 'image' : 'button'}
          accessibilityLabel={imageLocked ? 'The prompt\'s image' : preview ? 'Change image' : 'Add an image'}>
          {preview ? (
            <>
              <Image source={{ uri: preview }} style={styles.preview} contentFit="cover" />
              {!imageLocked && (
                <View style={styles.changeBadge}>
                  <Ionicons name="camera-outline" size={14} color="#fff" />
                  <Text style={styles.changeLabel}>Change</Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.imageEmpty}>
              <Ionicons name="image-outline" size={32} color={colors.mutedForeground} />
              <Text style={[styles.label, { color: colors.foreground }]}>Add an image</Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                The picture your prompt made
              </Text>
            </View>
          )}
        </Pressable>
        {imageLocked && (
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Only Paro creators can change a prompt&apos;s picture. You can still edit the words and tags.
          </Text>
        )}

        <Field label="Title" hint={`${title.length}/${TITLE_MAX}`}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Cinematic portrait, golden hour"
            placeholderTextColor={colors.mutedForeground}
            maxLength={TITLE_MAX}
            returnKeyType="done"
            editable={!busy}
            style={inputStyle}
          />
        </Field>

        <Field label="Prompt" hint="Only people who sign in can copy it. It is never shown on screen.">
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="The exact prompt you used"
            placeholderTextColor={colors.mutedForeground}
            multiline
            editable={!busy}
            textAlignVertical="top"
            style={[...inputStyle, styles.multiline]}
          />
          {!prompt && clipboardHasText && (
            <Pressable
              onPress={pasteClipboard}
              disabled={busy}
              hitSlop={8}
              style={styles.paste}
              accessibilityRole="button">
              <Ionicons name="clipboard-outline" size={16} color={colors.foreground} />
              <Text style={[styles.pasteLabel, { color: colors.foreground }]}>Paste from clipboard</Text>
            </Pressable>
          )}
        </Field>


        <Field label="AI tool">
          <View style={styles.chips}>
            {AI_TOOLS.map((option) => (
              <Chip
                key={option}
                label={PICKER_LABEL[option] ?? option}
                tool={option === OTHER_AI_TOOL ? undefined : option}
                selected={tool === option}
                onPress={() => setTool(option)}
                wide={option === FEATURED_AI_TOOL}
              />
            ))}
          </View>
          {tool === OTHER_AI_TOOL && (
            <TextInput
              value={customTool}
              onChangeText={setCustomTool}
              placeholder="Which tool?"
              placeholderTextColor={colors.mutedForeground}
              maxLength={50}
              editable={!busy}
              style={[...inputStyle, styles.spaced]}
            />
          )}
        </Field>

        <Field label="Tags" hint={`${tags.length}/${TAGS_MAX}, at least ${TAGS_MIN}`}>
          <View style={styles.chips}>
            {[...STANDARD_TAGS, ...customTags].map((tag) => (
              <Chip key={tag} label={tag} selected={tags.includes(tag)} onPress={() => toggleTag(tag)} />
            ))}
          </View>
          <View style={[styles.tagRow, styles.spaced]}>
            <TextInput
              value={tagInput}
              onChangeText={setTagInput}
              onSubmitEditing={addCustomTag}
              placeholder="Add your own tag"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              returnKeyType="done"
              maxLength={30}
              editable={!busy && tags.length < TAGS_MAX}
              style={[...inputStyle, styles.flex]}
            />
            <Pressable
              onPress={addCustomTag}
              disabled={!tagInput.trim() || tags.length >= TAGS_MAX}
              style={[styles.addTag, { borderColor: colors.input, opacity: tagInput.trim() ? 1 : 0.5 }]}
              accessibilityRole="button"
              accessibilityLabel="Add tag">
              <Ionicons name="add" size={20} color={colors.foreground} />
            </Pressable>
          </View>
        </Field>

        <View style={styles.submit}>
          {problems.length > 0 && (
            <Text style={[styles.hint, styles.centre, { color: colors.mutedForeground }]}>
              {problems.join(' · ')}
            </Text>
          )}
          <Button
            label={submitLabel}
            loading={busy}
            disabled={problems.length > 0}
            onPress={() =>
              onSubmit({ title: title.trim(), prompt: prompt.trim(), aiTool, tags, image })
            }
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const colors = useTheme();

  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      </View>
      {children}
      {hint && <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text>}
    </View>
  );
}

function Chip({
  label,
  tool,
  selected,
  onPress,
  wide,
}: {
  label: string;
  /** An AI tool, shown with its logo, as on the cards. */
  tool?: string;
  selected: boolean;
  onPress: () => void;
  wide?: boolean;
}) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[
        styles.chip,
        wide && styles.wideChip,
        { backgroundColor: selected ? colors.foreground : colors.secondary },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected }}>
      {tool ? (
        <ToolBadge tool={tool} label={label} full color={selected ? colors.background : colors.secondaryForeground} />
      ) : (
        <Text
          style={[styles.chipLabel, { color: selected ? colors.background : colors.secondaryForeground }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.base,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  paste: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
    minHeight: 32,
  },
  pasteLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    textDecorationLine: 'underline',
  },
  draftBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.base,
  },
  draftText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  draftAction: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    textDecorationLine: 'underline',
  },
  imageBox: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  imageEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  changeBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  changeLabel: {
    color: '#fff',
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  field: {
    gap: 6,
  },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  centre: {
    textAlign: 'center',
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
    minHeight: 140,
    paddingTop: Spacing.md,
  },
  spaced: {
    marginTop: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  wideChip: {
    flexBasis: '100%',
    alignItems: 'center',
  },
  chipLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  tagRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  addTag: {
    width: 44,
    height: 44,
    borderRadius: Radius.base,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submit: {
    gap: Spacing.sm,
  },
});
