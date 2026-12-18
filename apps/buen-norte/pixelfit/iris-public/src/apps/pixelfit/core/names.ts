/** "Foto: playa.HEIC" + 1080×1350 + jpg → "Foto playa-1080x1350.jpg" */
export function outputName(source: string, w: number, h: number, ext: string): string {
  const base = source
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    // Characters that Windows, macOS or ZIP tools reject, and invisible controls.
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g, '')
    .replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || 'image';
  return `${base}-${w}x${h}.${ext}`;
}

/** Adds (2), (3)… so no file overwrites another inside the ZIP. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf('.');
    let pick = name;
    for (let n = 2; used.has(pick.toLowerCase()); n++) pick = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    used.add(pick.toLowerCase());
    return pick;
  });
}
