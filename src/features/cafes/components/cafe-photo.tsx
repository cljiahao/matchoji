'use client';

import { useState } from 'react';

import type { CafePhoto } from '../types';

// A file can fail before React attaches its error handler, so an image that arrives already
// broken is caught as it mounts.
function useFailed() {
  const [failed, setFailed] = useState<string | null>(null);
  const watch = (url: string) => ({
    ref: (node: HTMLImageElement | null) => {
      if (node?.complete && node.naturalWidth === 0) setFailed(url);
    },
    onError: () => setFailed(url),
  });
  return { failed, watch };
}

// The photo and its credit on the café page.
export function CafePhotoFigure({ photo, name }: { photo: CafePhoto; name: string }) {
  const { failed, watch } = useFailed();
  if (failed === photo.url) return null;
  return (
    <figure className="mt-4 w-full max-w-xl md:mt-0 md:w-80 md:shrink-0 lg:w-96">
      {/* The storage host is per project, so next/image remotePatterns cannot be fixed here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...watch(photo.url)}
        src={photo.url}
        alt={`Photo of ${name}`}
        width={640}
        height={360}
        className="aspect-video h-auto w-full rounded-3xl object-cover"
      />
      <figcaption className="text-muted-foreground mt-2 text-xs wrap-anywhere">
        Photo: {photo.credit}
      </figcaption>
    </figure>
  );
}

// The square on a café card. Decorative: the café's name is beside it.
export function CafeThumbnail({ url }: { url: string }) {
  const { failed, watch } = useFailed();
  if (failed === url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...watch(url)}
      src={url}
      alt=""
      width={80}
      height={80}
      loading="lazy"
      className="size-20 shrink-0 rounded-xl object-cover"
    />
  );
}
