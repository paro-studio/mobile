import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';

import { promptThumbUrl } from '@/lib/prompt-thumb';

type Props = Omit<ImageProps, 'source'> & { imageUrl: string };

/**
 * A prompt's picture on a card or in a list: its small copy, about 640px,
 * instead of the full image of up to 2048px. Falls back to the full image
 * when the copy is missing, as it is for images from before copies were made,
 * so a card never shows a broken picture. The prompt page and the viewer use
 * the full image directly.
 */
export function PromptImage({ imageUrl, onError, ...props }: Props) {
  // Keyed by the image, so a recycled card showing another prompt starts from
  // that prompt's small copy again.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const uri = failedFor === imageUrl ? imageUrl : promptThumbUrl(imageUrl);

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
