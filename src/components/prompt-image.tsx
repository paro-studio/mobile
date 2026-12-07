import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';

import { promptImageCdnUrl, promptThumbUrl } from '@/lib/prompt-thumb';

type Props = Omit<ImageProps, 'source'> & {
  imageUrl: string;
  /** The full image, for the prompt screen, instead of the small copy. */
  full?: boolean;
};

/**
 * A prompt's picture, from the Cloudflare image cache (images.parostudios.in).
 * On a card or in a list it is the small copy, about 640px, instead of the
 * full image of up to 2048px.
 *
 * If that fails, because the cache is down or an image from before small
 * copies has none, it falls back to the full image straight from Supabase, so
 * a picture never shows broken.
 */
export function PromptImage({ imageUrl, full = false, onError, ...props }: Props) {
  // Keyed by the image, so a recycled card showing another prompt starts from
  // that prompt's first choice again.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const first = promptImageCdnUrl(full ? imageUrl : promptThumbUrl(imageUrl));
  const uri = failedFor === imageUrl ? imageUrl : first;

  return (
    <Image
      {...props}
      source={{ uri }}
      onError={(event) => {
        if (uri !== imageUrl) setFailedFor(imageUrl);
        else onError?.(event);
      }}
    />
  );
}
