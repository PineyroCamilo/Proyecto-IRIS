import { readFile, writeFile } from 'node:fs/promises';
const registry = new URL('./iris-public/src/apps/registry.ts', import.meta.url);
const source = await readFile(registry, 'utf8');
const header = /export const apps:\s*Partial<Record<ProductSlug, AppEntry>>\s*=\s*\{/;
const existing = source.match(/^\s*monetra\s*:\s*\{[^}]*\}/m);
if (existing) {
  if (!/code:\s*['"]BN-001['"]/.test(existing[0]) || !/path:\s*['"]apps\/monetra\/['"]/.test(existing[0])) {
    throw new Error('Hay otro registro Monetra. Revisalo manualmente; no se realizaron cambios.');
  }
  console.log('Monetra ya está registrada; se conservó el estado existente.');
} else {
  if (!header.test(source)) throw new Error('El registro cambió. Añadí la línea de Monetra manualmente.');
  const updated = source.replace(header, match => match + "\n  monetra: { code: 'BN-001', path: 'apps/monetra/', launched: false },");
  await writeFile(registry, updated);
  console.log('Monetra registrada en modo preview. No se alteraron las otras aplicaciones.');
}
