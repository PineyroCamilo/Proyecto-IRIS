type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = { class?: string; on?: Partial<Record<string, (e: Event) => void>>; [k: string]: unknown };

/** Small element builder. `key` keeps the focus when a panel is drawn again. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v as string;
    else if (k === 'on') for (const [n, f] of Object.entries(v as object)) el.addEventListener(n, f as EventListener);
    else if (k === 'key') el.dataset.key = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const add = (k: Kid): void => { if (Array.isArray(k)) k.forEach(add); else if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : String(k)); };
  kids.forEach(add);
  return el;
}

const paths: Record<string, string> = {
  plant: 'M3 20V10l5 3v-3l5 3v-3l5 3V4h3v16zM7 17h.01M11 17h.01M15 17h.01', store: 'M3 9l9-5 9 5v11H3zM8 20v-7h8v7M8 16.500h8', research: 'M9 18h6M10 21h4M8 14.500A6 6 0 1 1 16 14.500c-.7.6-1 1.300-1 2H9c0-.7-.3-1.400-1-2z', orders: 'M5 4h14v17l-3-2-2 2-2-2-2 2-2-2-3 2zM8.500 9h7M8.500 13h7', company: 'M12 3v18M12 3h7l-2 3 2 3h-7M7 21h10',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  truck: 'M2 6h12v10H2zM14 10h4l4 3.500V16h-8M6.500 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.500 19.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', person: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-4.500 3-7 7.500-7s7.500 2.500 7.500 7z', check: 'M5 12.500l4.500 4.500L19 7.500', arrow: 'M9 5l7 7-7 7',
};
export function icon(name: string): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', `ie-i ie-i-${name}`);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', paths[name] ?? ''); s.append(p); return s;
}
export const goodImg = (src: string, alt = ''): HTMLImageElement => h('img', { src, alt, class: 'ie-good', width: 36, height: 36, draggable: false });
