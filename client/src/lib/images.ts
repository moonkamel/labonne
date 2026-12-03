import type { SyntheticEvent } from 'react';

/**
 * Repli d'image : si la numérisation (Wikimedia Commons) ne se charge pas,
 * on affiche la vignette SVG générée par le serveur pour ce timbre.
 */
export function stampImgFallback(slug: string) {
  return (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const fallback = `/api/art/${slug}.svg`;
    if (!img.src.endsWith(fallback)) img.src = fallback;
  };
}
