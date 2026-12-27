"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

/**
 * next/image with a broken-source fallback. Backend-seeded banner/product
 * image URLs can 404 (e.g. /images/banners/hero.jpg); previews must fall
 * back to a local placeholder instead of a broken-image glyph.
 */
export function SafeImage({
  fallbackSrc = "/77.jpeg",
  src,
  alt,
  ...props
}: ImageProps & { fallbackSrc?: string }) {
  const [failed, setFailed] = useState(false);
  const effectiveSrc = failed || !src ? fallbackSrc : src;
  return (
    <Image
      {...props}
      src={effectiveSrc}
      alt={alt}
      onError={() => {
        if (!failed) setFailed(true);
      }}
    />
  );
}
