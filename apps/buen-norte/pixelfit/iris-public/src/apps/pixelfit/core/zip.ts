// Minimal ZIP writer. Images are already compressed, so entries are stored as
// they are; that is all the format requires and it avoids a dependency.
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = table[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export async function makeZip(files: { name: string; data: Blob }[], date = new Date()): Promise<Blob> {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts: BlobPart[] = [], index: BlobPart[] = [];
  let offset = 0, indexSize = 0;

  for (const { name, data } of files) {
    const label = new TextEncoder().encode(name);
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    // Fields shared by the local and the central header. Flag 0x800: UTF-8 names.
    const common = (v: DataView, at: number) => {
      v.setUint16(at, 20, true); v.setUint16(at + 2, 0x800, true); v.setUint16(at + 4, 0, true);
      v.setUint16(at + 6, time, true); v.setUint16(at + 8, day, true); v.setUint32(at + 10, crc, true);
      v.setUint32(at + 14, data.size, true); v.setUint32(at + 18, data.size, true); v.setUint16(at + 22, label.length, true);
    };
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); common(local, 4);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true); central.setUint16(4, 20, true); common(central, 6); central.setUint32(42, offset, true);
    parts.push(local.buffer as ArrayBuffer, label, data);
    index.push(central.buffer as ArrayBuffer, label);
    offset += 30 + label.length + data.size;
    indexSize += 46 + label.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, indexSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...index, end.buffer as ArrayBuffer], { type: 'application/zip' });
}
