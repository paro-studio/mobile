/**
 * Image uploads to the three public buckets.
 *
 * Every image is re-saved as JPEG before upload. That resizes it to web's
 * bounds, and it also converts iPhone HEIC photos, which the buckets reject.
 * JPEG rather than WebP because WebP output is not reliable on every phone.
 * The extension and content type therefore always come from us, never from the
 * picked file's name.
 *
 * The first folder of every path is the user's id; that is how the buckets
 * decide who owns a file.
 */

import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';

/** A picked image: where it is on the phone, and its size in pixels. */
export type PickedImage = { uri: string; width: number; height: number };

const BUCKET_LIMITS = {
  avatars: { max: 512, quality: 0.85, bytes: 2 * 1024 * 1024 },
  banners: { max: 1600, quality: 0.85, bytes: 5 * 1024 * 1024 },
  'prompt-images': { max: 2048, quality: 0.9, bytes: 3 * 1024 * 1024 },
} as const;

type Bucket = keyof typeof BUCKET_LIMITS;

/** Resize to fit the bucket's bounds and re-save as JPEG. Returns the bytes. */
async function prepare(image: PickedImage, bucket: Bucket): Promise<ArrayBuffer> {
  const { max, quality, bytes } = BUCKET_LIMITS[bucket];

  let context = ImageManipulator.manipulate(image.uri);
  if (image.width > max || image.height > max) {
    context =
      image.width >= image.height ? context.resize({ width: max }) : context.resize({ height: max });
  }

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  const data = await new File(saved.uri).arrayBuffer();

  if (data.byteLength > bytes) throw new ImageTooLargeError(bytes);
  return data;
}

/** The one upload failure the user can fix themselves, so screens show its message as is. */
export class ImageTooLargeError extends Error {
  constructor(bytes: number) {
    super(`That image is still over ${bytes / 1024 / 1024} MB after resizing. Try another.`);
  }
}

/** The database allows 10 profile photos and banners a day, since each is checked. */
export class PictureLimitError extends Error {
  constructor() {
    super("You've changed your profile pictures 10 times today. You can change them again tomorrow.");
  }
}

async function upload(bucket: Bucket, path: string, data: ArrayBuffer, upsert: boolean) {
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, data, { contentType: 'image/jpeg', upsert });
  if (error?.message?.includes('Daily limit on profile pictures')) throw new PictureLimitError();
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/**
 * A new prompt image at {user_id}/{uuid}.jpg, never overwritten. Returns
 * exactly what getPublicUrl gives, which is the only form prompts.image_url
 * accepts.
 *
 * Prompt images are capped at the user's prompt count plus 5, so the caller
 * must create the prompt straight away and delete this file if that fails.
 */
export async function uploadPromptImage(userId: string, image: PickedImage): Promise<string> {
  const data = await prepare(image, 'prompt-images');
  return upload('prompt-images', `${userId}/${Crypto.randomUUID()}.jpg`, data, false);
}

/**
 * Removes a prompt image by its public URL. A failure here only leaks a file,
 * so it is logged rather than thrown: it must never turn a successful save or
 * delete into an error.
 */
export async function deletePromptImage(imageUrl: string) {
  const path = imageUrl.split('/prompt-images/')[1]?.split('?')[0];
  if (!path) return;

  const { data, error } = await supabase.storage.from('prompt-images').remove([path]);
  // remove() reports success even when a policy hid the file, so check it went.
  if (error || !data?.length) console.warn('Prompt image not removed', path, error?.message);
}

/**
 * Avatars and banners have one fixed name each, which the buckets enforce:
 * exactly {user_id}/avatar.jpg and {user_id}/banner.jpg. The URL never changes
 * when replaced, so ?v= makes the new one show instead of the cached old one.
 */
export async function uploadAvatar(userId: string, image: PickedImage): Promise<string> {
  const data = await prepare(image, 'avatars');
  const url = await upload('avatars', `${userId}/avatar.jpg`, data, true);
  return `${url}?v=${Date.now()}`;
}

export async function uploadBanner(userId: string, image: PickedImage): Promise<string> {
  const data = await prepare(image, 'banners');
  const url = await upload('banners', `${userId}/banner.jpg`, data, true);
  return `${url}?v=${Date.now()}`;
}
