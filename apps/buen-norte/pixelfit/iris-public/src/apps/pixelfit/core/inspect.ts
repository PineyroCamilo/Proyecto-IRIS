// Reads the first bytes of a file. The real type comes from its content, never
// from its name, and the size is known before spending memory on decoding.
export interface FileFacts { type: string; w: number; h: number; animated: boolean }

const ascii = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n));
const find = (b: Uint8Array, tag: string): boolean => {
  const t = [...tag].map((c) => c.charCodeAt(0));
  for (let i = 0; i <= b.length - t.length; i++) if (t.every((c, k) => b[i + k] === c)) return true;
  return false;
};

/** null when the bytes don't belong to any image format we know. Size is 0 when the header doesn't tell. */
export function inspect(b: Uint8Array): FileFacts | null {
  if (b.length < 12) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const fact = (type: string, w = 0, h = 0, animated = false): FileFacts => ({ type, w, h, animated });

  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return b.length < 24 ? fact('image/png') : fact('image/png', v.getUint32(16), v.getUint32(20), find(b.subarray(0, 4096), 'acTL'));
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1]!;
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return fact('image/jpeg', v.getUint16(i + 7), v.getUint16(i + 5));
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue; }
      i += 2 + v.getUint16(i + 2);
    }
    return fact('image/jpeg');
  }
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    const kind = ascii(b, 12, 4);
    if (kind === 'VP8X' && b.length > 30) return fact('image/webp', 1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(26, true) >>> 8), !!(b[20]! & 2));
    if (kind === 'VP8 ' && b.length > 30) return fact('image/webp', v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff);
    if (kind === 'VP8L' && b.length > 25) { const n = v.getUint32(21, true); return fact('image/webp', 1 + (n & 0x3fff), 1 + ((n >>> 14) & 0x3fff)); }
    return fact('image/webp');
  }
  if (ascii(b, 0, 4) === 'GIF8') return fact('image/gif', v.getUint16(6, true), v.getUint16(8, true), find(b, 'NETSCAPE2.0'));
  if (ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    if (/^avi[fs]/.test(brand)) return fact('image/avif', 0, 0, brand === 'avis');
    if (/^(hei|hev|mif1|msf1)/.test(brand)) return fact('image/heic');
    return null;
  }
  if (ascii(b, 0, 2) === 'BM' && b.length > 26) return fact('image/bmp', Math.abs(v.getInt32(18, true)), Math.abs(v.getInt32(22, true)));
  if (['II*\0', 'MM\0*'].includes(ascii(b, 0, 4))) return fact('image/tiff');
  return null;
}
