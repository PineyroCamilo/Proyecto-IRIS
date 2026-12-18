import { describe, expect, it } from 'vitest';
import { isVisible } from '../../../src/apps/availability';
import { PRESETS, RATIOS } from '../../../src/apps/pixelfit/config';
import { fitRatio, isFull, moveRect, resizeRect, roundRect, type Handle, type Rect } from '../../../src/apps/pixelfit/core/crop';
import { resolveType, type OutputType } from '../../../src/apps/pixelfit/core/format';
import { inspect } from '../../../src/apps/pixelfit/core/inspect';
import { outputName, uniqueNames } from '../../../src/apps/pixelfit/core/names';
import { change, enlarges, outputSize } from '../../../src/apps/pixelfit/core/size';
import { crc32, makeZip } from '../../../src/apps/pixelfit/core/zip';

const img = { w: 4000, h: 3000 };

describe('crop', () => {
  it('fits each ratio centred and as large as possible', () => {
    expect(fitRatio(img, 1)).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
    expect(fitRatio(img, 16 / 9)).toEqual({ x: 0, y: 375, w: 4000, h: 2250 });
    expect(isFull(fitRatio(img, 4 / 3), img)).toBe(true);
    expect(fitRatio(img, null)).toEqual({ x: 0, y: 0, w: 4000, h: 3000 });
  });
  it('stays inside when moved', () => {
    expect(moveRect({ x: 10, y: 10, w: 100, h: 100 }, -999, 9999, img)).toEqual({ x: 0, y: 2900, w: 100, h: 100 });
  });
  it('never leaves the image, collapses or loses its ratio, whatever the drag', () => {
    const handles: Handle[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const size of [img, { w: 37, h: 2000 }, { w: 5, h: 5 }]) for (const ratio of [null, 1, 3 / 4, 16 / 9, 9 / 16, 4]) {
      let r: Rect = fitRatio(size, ratio);
      for (let i = 0; i < 400; i++) {
        r = i % 5 ? resizeRect(r, handles[Math.floor(rnd() * 8)]!, (rnd() - 0.5) * size.w * 2, (rnd() - 0.5) * size.h * 2, size, ratio) : moveRect(r, (rnd() - 0.5) * size.w, (rnd() - 0.5) * size.h, size);
        expect(r.x).toBeGreaterThanOrEqual(-1e-6); expect(r.y).toBeGreaterThanOrEqual(-1e-6);
        expect(r.x + r.w).toBeLessThanOrEqual(size.w + 1e-6); expect(r.y + r.h).toBeLessThanOrEqual(size.h + 1e-6);
        expect(r.w).toBeGreaterThan(0); expect(r.h).toBeGreaterThan(0);
        if (ratio) expect(r.w / r.h).toBeCloseTo(ratio, 5);
        const p = roundRect(r, size);
        expect(p.w).toBeGreaterThanOrEqual(1); expect(p.x + p.w).toBeLessThanOrEqual(size.w); expect(p.y + p.h).toBeLessThanOrEqual(size.h);
      }
    }
  });
  it('keeps the opposite corner still', () => {
    const r = resizeRect({ x: 100, y: 100, w: 400, h: 400 }, 'nw', 50, 50, img, 1);
    expect([r.x + r.w, r.y + r.h]).toEqual([500, 500]);
  });
});

describe('size', () => {
  it('keeps proportions from the side typed last', () => {
    expect(outputSize(img, { mode: 'pixels', w: 1000, h: 5, lock: true, lead: 'w' })).toEqual({ w: 1000, h: 750 });
    expect(outputSize(img, { mode: 'pixels', w: 5, h: 600, lock: true, lead: 'h' })).toEqual({ w: 800, h: 600 });
    expect(outputSize(img, { mode: 'pixels', w: 500, h: 500, lock: false, lead: 'w' })).toEqual({ w: 500, h: 500 });
    expect(outputSize(img, { mode: 'percent', percent: 25 })).toEqual({ w: 1000, h: 750 });
    expect(outputSize({ w: 3, h: 900 }, { mode: 'percent', percent: 1 })).toEqual({ w: 1, h: 9 });
    expect(outputSize(img, { mode: 'original' })).toEqual(img);
  });
  it('every preset gives exactly its size from any photo', () => {
    for (const size of [img, { w: 3024, h: 4032 }, { w: 1237, h: 811 }, { w: 9000, h: 777 }]) for (const p of PRESETS) {
      const crop = roundRect(fitRatio(size, p.w / p.h), size);
      expect(outputSize(crop, { mode: 'pixels', w: p.w, h: p.h, lock: false, lead: 'w' })).toEqual({ w: p.w, h: p.h });
    }
    expect(RATIOS.map((r) => r.id)).toEqual(['1:1', '3:4', '4:3', '16:9', '9:16']);
  });
  it('knows when an image grows or gets lighter', () => {
    expect(enlarges({ w: 100, h: 100 }, { w: 200, h: 100 })).toBe(true);
    expect(enlarges(img, { w: 1000, h: 750 })).toBe(false);
    expect(change(1000, 70)).toBe(-93);
    expect(change(0, 10)).toBe(0);
  });
});

describe('format', () => {
  const all = new Set<OutputType>(['image/jpeg', 'image/png', 'image/webp']);
  it('keeps the original or picks the closest the browser can write', () => {
    expect(resolveType('keep', 'image/webp', all)).toBe('image/webp');
    expect(resolveType('keep', 'image/gif', all)).toBe('image/png');
    expect(resolveType('keep', 'image/avif', all)).toBe('image/jpeg');
    expect(resolveType('keep', 'image/webp', new Set<OutputType>(['image/jpeg', 'image/png']))).toBe('image/png');
    expect(resolveType('image/jpeg', 'image/png', all)).toBe('image/jpeg');
  });
});

describe('inspect', () => {
  const bytes = (...p: (string | number[])[]) => Uint8Array.from([...p.flatMap((x) => (typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : x)), ...new Array<number>(40).fill(0)]);
  it('reads type and size from content', () => {
    expect(inspect(bytes([0x89], 'PNG', [13, 10, 26, 10, 0, 0, 0, 13], 'IHDR', [0, 0, 4, 0, 0, 0, 3, 0]))).toMatchObject({ type: 'image/png', w: 1024, h: 768, animated: false });
    expect(inspect(bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc2, 0, 17, 8, 0x0b, 0xb8, 0x0f, 0xa0]))).toMatchObject({ type: 'image/jpeg', w: 4000, h: 3000 });
    expect(inspect(bytes('GIF89a', [64, 1, 240, 0]))).toMatchObject({ type: 'image/gif', w: 320, h: 240 });
    expect(inspect(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8X', [10, 0, 0, 0, 2, 0, 0, 0, 0xff, 3, 0, 0xff, 2, 0]))).toMatchObject({ type: 'image/webp', w: 1024, h: 768, animated: true });
    expect(inspect(bytes([0, 0, 0, 24], 'ftypheic'))).toMatchObject({ type: 'image/heic' });
    expect(inspect(bytes([0, 0, 0, 24], 'ftypavif'))).toMatchObject({ type: 'image/avif' });
  });
  it('rejects what is not an image and survives broken headers', () => {
    expect(inspect(bytes('%PDF-1.7 hello world'))).toBeNull();
    expect(inspect(bytes('<svg xmlns='))).toBeNull();
    expect(inspect(new Uint8Array(3))).toBeNull();
    expect(inspect(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ type: 'image/jpeg', w: 0 });
  });
});

describe('names and zip', () => {
  it('cleans names and never repeats them', () => {
    expect(outputName('Foto: playa/1.HEIC', 10, 20, 'jpg')).toBe('Foto playa1-10x20.jpg');
    expect(outputName('صورة.png', 1, 1, 'webp')).toBe('صورة-1x1.webp');
    expect(outputName('../..', 1, 1, 'png')).toBe('image-1x1.png');
    expect(outputName('a‮gpj.exe', 1, 1, 'png')).toBe('agpj-1x1.png');
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg'])).toEqual(['a.jpg', 'A (2).jpg', 'a (3).jpg']);
  });
  it('writes a ZIP with correct sums and offsets', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const zip = new Uint8Array(await (await makeZip([{ name: 'ñ.txt', data: new Blob(['hola']) }, { name: 'b.txt', data: new Blob(['x']) }])).arrayBuffer());
    const v = new DataView(zip.buffer), end = zip.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    expect(v.getUint32(v.getUint32(end + 16, true), true)).toBe(0x02014b50);
  });
});

it('an unlaunched tool never reaches a production build', () => {
  const app = { code: 'OP-001', path: 'apps/pixelfit/', launched: false };
  expect(isVisible(app, false, 'https://iris.example')).toBe(false);
  expect(isVisible(app, false, null)).toBe(true);
  expect(isVisible(app, true, 'https://iris.example')).toBe(true);
  expect(isVisible({ ...app, launched: true }, false, 'https://iris.example')).toBe(true);
});
