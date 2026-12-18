/** Public name in events. The inventory code stays in src/apps/registry.ts and never reaches the browser. */
export const ID = 'pixelfit';

export const LIMITS = {
  files: 50,
  bytes: 80 * 1024 * 1024,
  /** Above this, decoding alone can exhaust a phone's memory. */
  pixels: 120_000_000,
  /** Largest side and area that browsers encode reliably. */
  side: 16_384,
  area: 64_000_000,
  /** iPhone and iPad canvases stop at 16.7 megapixels. */
  areaIOS: 16_700_000,
} as const;

export interface Preset { id: string; group: string; label: 'square' | 'portrait' | 'tall' | 'story' | 'link' | 'cover' | 'thumbnail' | 'post' | 'pin'; w: number; h: number }

// Checked against Buffer, Hootsuite and Sked Social guides, December 2026.
export const PRESETS: Preset[] = [
  { id: 'ig-portrait', group: 'Instagram', label: 'portrait', w: 1080, h: 1350 },
  { id: 'ig-tall', group: 'Instagram', label: 'tall', w: 1080, h: 1440 },
  { id: 'ig-square', group: 'Instagram', label: 'square', w: 1080, h: 1080 },
  { id: 'ig-story', group: 'Instagram', label: 'story', w: 1080, h: 1920 },
  { id: 'fb-link', group: 'Facebook', label: 'link', w: 1200, h: 630 },
  { id: 'fb-cover', group: 'Facebook', label: 'cover', w: 851, h: 315 },
  { id: 'yt-thumb', group: 'YouTube', label: 'thumbnail', w: 1280, h: 720 },
  { id: 'yt-cover', group: 'YouTube', label: 'cover', w: 2560, h: 1440 },
  { id: 'x-post', group: 'X', label: 'post', w: 1600, h: 900 },
  { id: 'x-cover', group: 'X', label: 'cover', w: 1500, h: 500 },
  { id: 'in-post', group: 'LinkedIn', label: 'post', w: 1200, h: 627 },
  { id: 'in-cover', group: 'LinkedIn', label: 'cover', w: 1584, h: 396 },
  { id: 'pin', group: 'Pinterest', label: 'pin', w: 1000, h: 1500 },
];

export const RATIOS: { id: string; w: number; h: number }[] = [
  { id: '1:1', w: 1, h: 1 },
  { id: '3:4', w: 3, h: 4 },
  { id: '4:3', w: 4, h: 3 },
  { id: '16:9', w: 16, h: 9 },
  { id: '9:16', w: 9, h: 16 },
];
