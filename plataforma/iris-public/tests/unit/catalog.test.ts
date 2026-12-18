import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { brands, products } from '../../src/content/catalog';

it('keeps the 14 permanent codes', () => {
  expect(products.map((p) => p.code)).toEqual([
    'OP-001', 'OP-002', 'OP-003', 'OP-004', 'OP-005', 'OP-006', 'BN-001', 'BN-002', 'BN-003', 'BN-004', 'PA-001', 'PA-002', 'PA-003', 'PA-004',
  ]);
});

it('never links a planned product and only links the official domain', () => {
  for (const p of products) {
    if (p.status === 'planned') expect(p.url, p.slug).toBeNull();
    else expect(new URL(p.url!).hostname).toBe('pineyroautos.com');
  }
  expect(brands['open-patio'].url).toBeNull();
  expect(brands['buen-norte'].url).toBeNull();
});

it('relates products that exist, never to themselves', () => {
  const slugs = new Set(products.map((p) => p.slug));
  expect(slugs.size).toBe(14);
  for (const p of products) {
    expect(new Set(p.related).size).toBe(3);
    for (const r of p.related) { expect(slugs.has(r)).toBe(true); expect(r).not.toBe(p.slug); }
  }
});

// Runs when the private project sits next to this one, as in the owner's package.
const seed = '../iris-control-center/seed/0001_inventory.sql';
it.skipIf(!existsSync(seed))('agrees with the private inventory on codes, names and status', () => {
  const rows = [...readFileSync(seed, 'utf8').matchAll(/'product-[^']+', 'brand-([^']+)', '([^']+)', '([^']+)', '([^']+)'/g)];
  expect(rows).toHaveLength(14);
  // Renamed here first; the private inventory is updated in its own stage.
  const pending: Record<string, string> = { 'OP-004': 'CalcAtlas' };
  for (const [, brand, code, name, lifecycle] of rows) {
    const p = products.find((x) => x.code === code)!;
    expect(p.brand).toBe(brand);
    if (p.name) expect(p.name).toBe(pending[code!] === name ? 'Ábaco' : name);
    expect(p.status).toBe(lifecycle === 'published' ? 'online' : 'planned');
  }
});
