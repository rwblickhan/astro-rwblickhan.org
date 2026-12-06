// Wraps Astro's built-in sharp image service so that no generated image
// (default `src` or any `srcset` entry) is wider than MAX_WIDTH.
//
// Without this, Astro emits a variant at the original's full width for every
// image: as the default `src` when no `width` is given, and as the final
// `srcset` entry under the `constrained` layout.
import sharpService from "astro/assets/services/sharp";

const MAX_WIDTH = 2400;

function clamp(transform) {
  if (!transform.width || transform.width <= MAX_WIDTH) return transform;
  const ratio = MAX_WIDTH / transform.width;
  return {
    ...transform,
    width: MAX_WIDTH,
    height: transform.height ? Math.round(transform.height * ratio) : undefined,
  };
}

/** @type {import("astro").LocalImageService} */
export default {
  ...sharpService,
  async validateOptions(options, imageConfig) {
    const validated = await sharpService.validateOptions(options, imageConfig);
    return clamp(validated);
  },
  async getSrcSet(options, imageConfig) {
    const srcSet = await sharpService.getSrcSet(options, imageConfig);
    const seen = new Set();
    return srcSet
      .map((entry) => {
        if (!entry.descriptor.endsWith("w") || entry.transform.width <= MAX_WIDTH) {
          return entry;
        }
        return { ...entry, transform: clamp(entry.transform), descriptor: `${MAX_WIDTH}w` };
      })
      .filter((entry) => !seen.has(entry.descriptor) && seen.add(entry.descriptor));
  },
};
