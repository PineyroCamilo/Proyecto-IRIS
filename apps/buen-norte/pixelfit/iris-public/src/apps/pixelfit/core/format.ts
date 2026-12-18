export const OUTPUTS = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type OutputType = (typeof OUTPUTS)[number];
export type FormatChoice = 'keep' | OutputType;

export const isOutput = (type: string): type is OutputType => (OUTPUTS as readonly string[]).includes(type);
export const isLossy = (type: OutputType): boolean => type !== 'image/png';
export const extension = (type: OutputType): string => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[type];
export const label = (type: string): string =>
  ({ 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/gif': 'GIF', 'image/avif': 'AVIF', 'image/bmp': 'BMP', 'image/heic': 'HEIC', 'image/tiff': 'TIFF', 'image/svg+xml': 'SVG' })[type] ?? '';

/** The type a file is saved as. Formats that browsers can read but not write get the closest one. */
export function resolveType(choice: FormatChoice, source: string, canEncode: ReadonlySet<OutputType>): OutputType {
  const wanted = choice === 'keep' ? (isOutput(source) ? source : source === 'image/gif' ? 'image/png' : 'image/jpeg') : choice;
  return canEncode.has(wanted) ? wanted : 'image/png';
}

export const mayHaveAlpha = (source: string): boolean => ['image/png', 'image/webp', 'image/gif', 'image/avif'].includes(source);
