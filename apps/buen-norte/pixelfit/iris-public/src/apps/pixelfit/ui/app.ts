import { LIMITS, PRESETS, RATIOS } from '../config';
import { fitRatio, roundRect, type Rect, type Size } from '../core/crop';
import { extension, isLossy, label, mayHaveAlpha, resolveType, type FormatChoice, type OutputType } from '../core/format';
import type { FileFacts } from '../core/inspect';
import { outputName, uniqueNames } from '../core/names';
import { decode, ImageProblem, readFacts, render, supportedOutputs, thumbnail, type Job, type Output, type Problem } from '../core/render';
import { change, enlarges, outputSize, type Resize } from '../core/size';
import { makeZip } from '../core/zip';
import { emit } from '../events';
import type { PixelFitText } from '../i18n/types';
import { createCropper } from './cropper';

interface Item {
  id: number;
  file: File;
  facts: FileFacts;
  size: Size;
  thumb: string;
  crop: Rect;
  done: { key: string; output: Output } | null;
}
interface Settings {
  ratio: string;
  preset: string;
  resize: Resize;
  format: FormatChoice;
  quality: number;
  limit: number | null;
  background: string;
}
type Strings = Pick<PixelFitText, 'crop' | 'format' | 'result' | 'batch' | 'errors'>;

const defaults = (): Settings => ({ ratio: 'free', preset: '', resize: { mode: 'original' }, format: 'keep', quality: 82, limit: null, background: '#ffffff' });

function start(root: HTMLElement): void {
  const $ = <T extends Element = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string): T[] => [...root.querySelectorAll<T>(s)];
  const text = JSON.parse(root.dataset.strings!) as Strings;
  const tag = root.dataset.tag!;
  const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
  const number = new Intl.NumberFormat(tag, { useGrouping: false });
  const decimal = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const weight = (bytes: number) => (bytes < 1024 * 1000 ? `${number.format(Math.max(1, Math.round(bytes / 1024)))} KB` : `${decimal.format(bytes / 1048576)} MB`);
  const measure = (s: Size) => `${number.format(s.w)} × ${number.format(s.h)}`;

  const form = $<HTMLFormElement>('[data-panel]');
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const file = $<HTMLInputElement>('[data-file]');
  const after = $<HTMLImageElement>('[data-after]');
  const before = $<HTMLCanvasElement>('[data-before]');
  const live = $('[data-live]');

  let items: Item[] = [];
  let active: Item | null = null;
  let settings = defaults();
  let canEncode = new Set<OutputType>(['image/jpeg', 'image/png', 'image/webp']);
  let nextId = 1;
  let saved = true;
  let busy = false;
  let loading = 0;
  let session = 0;
  let afterUrl = '';
  let timer = 0;
  let ticket = 0;
  // Only the image on screen stays decoded; a 24 MP photo takes about 100 MB.
  let open: { id: number; bitmap: ImageBitmap } | null = null;

  // Heavy work runs one job at a time, so a batch never fills the memory.
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(job: () => Promise<T>): Promise<T> => {
    const next = chain.then(job, job);
    chain = next.catch(() => undefined);
    return next;
  };

  const ratioOf = (): number | null => {
    const preset = PRESETS.find((p) => p.id === settings.preset);
    const r = preset ?? RATIOS.find((x) => x.id === settings.ratio);
    return r ? r.w / r.h : null;
  };
  const typeOf = (item: Item) => resolveType(settings.format, item.facts.type, canEncode);
  const jobOf = (item: Item): Job => {
    const crop = roundRect(item.crop, item.size);
    const preset = PRESETS.find((p) => p.id === settings.preset);
    const type = typeOf(item);
    return {
      crop, type, out: preset ? { w: preset.w, h: preset.h } : outputSize(crop, settings.resize),
      quality: settings.quality, maxBytes: settings.limit ? settings.limit * 1024 : null, background: settings.background,
    };
  };

  // ---------------------------------------------------------------- errors
  const problems: string[] = [];
  const showProblems = () => {
    $('[data-errors]').hidden = !problems.length;
    $('[data-error-list]').replaceChildren(...problems.slice(-6).map((p) => Object.assign(document.createElement('li'), { textContent: p })));
  };
  const problemOf = (e: unknown): Problem => (e instanceof ImageProblem ? e.problem : 'memory');
  const report = (message: string, name?: string) => { const line = name ? `${name}: ${message}` : message; if (!problems.includes(line)) problems.push(line); showProblems(); };

  // ---------------------------------------------------------------- images
  async function bitmapOf(item: Item): Promise<ImageBitmap> {
    if (open?.id === item.id) return open.bitmap;
    const bitmap = await decode(item.file, item.facts.type);
    if (item === active) { open?.bitmap.close(); open = { id: item.id, bitmap }; }
    return bitmap;
  }
  async function outputOf(item: Item): Promise<Output> {
    const job = jobOf(item), key = JSON.stringify(job);
    if (item.done?.key === key) return item.done.output;
    const bitmap = await bitmapOf(item);
    try {
      const output = await render(bitmap, job);
      item.done = { key, output };
      return output;
    } finally { if (open?.bitmap !== bitmap) bitmap.close(); }
  }

  async function add(files: File[]): Promise<void> {
    if (!files.length || busy) return;
    problems.length = 0;
    showProblems();
    const mine = session;
    const room = LIMITS.files - items.length - loading;
    if (files.length > room) report(text.errors.tooMany);
    const list = files.slice(0, Math.max(0, room));
    loading += list.length;
    root.toggleAttribute('data-loading', true);
    const wasEmpty = !items.length;
    for (const f of list) {
      try {
        await queue(async () => {
          if (mine !== session) return;
          const facts = await readFacts(f);
          const bitmap = await decode(f, facts.type);
          const size = { w: bitmap.width, h: bitmap.height };
          const thumb = URL.createObjectURL(await thumbnail(bitmap));
          if (mine !== session) { bitmap.close(); URL.revokeObjectURL(thumb); return; }
          const item: Item = { id: nextId++, file: f, facts, size, thumb, crop: fitRatio(size, ratioOf()), done: null };
          items.push(item);
          saved = false;
          if (!active) { active = item; open?.bitmap.close(); open = { id: item.id, bitmap }; enter(); } else bitmap.close();
          paintStrip();
          refresh();
        });
      } catch (e) { if (mine === session) report(text.errors[problemOf(e)], f.name); }
      if (mine === session) loading--;
    }
    if (mine !== session) return;
    root.toggleAttribute('data-loading', loading > 0);
    if (wasEmpty && items.length) emit({ name: 'edit_start', images: items.length });
  }

  function enter(): void {
    root.dataset.state = 'edit';
    document.documentElement.toggleAttribute('data-pf-open', true);
    $('[data-start]').hidden = true;
    $('[data-editor]').hidden = false;
    scrollTo(0, 0);
    setView('crop');
    $('[data-editor]').focus({ preventScroll: true });
  }

  function leave(): void {
    session++;
    clearTimeout(timer);
    items.forEach((i) => URL.revokeObjectURL(i.thumb));
    if (afterUrl) URL.revokeObjectURL(afterUrl);
    open?.bitmap.close();
    afterUrl = ''; open = null; items = []; active = null; saved = true; loading = 0;
    settings = defaults();
    after.removeAttribute('src');
    for (const c of $$<HTMLCanvasElement>('canvas')) c.width = c.height = 0;
    problems.length = 0;
    showProblems();
    root.dataset.state = 'start';
    root.removeAttribute('data-loading');
    document.documentElement.removeAttribute('data-pf-open');
    $('[data-start]').hidden = false;
    $('[data-editor]').hidden = true;
    $<HTMLButtonElement>('.pf-intro [data-act=choose]').focus();
  }

  function remove(item: Item): void {
    const at = items.indexOf(item);
    URL.revokeObjectURL(item.thumb);
    items.splice(at, 1);
    if (!items.length) { leave(); return; }
    if (item === active) select(items[Math.min(at, items.length - 1)]!);
    paintStrip();
    refresh();
    $<HTMLButtonElement>('[data-strip] [aria-current=true]')?.focus();
  }

  function select(item: Item): void {
    if (item === active) return;
    active = item;
    paintStrip();
    refresh();
  }

  // ---------------------------------------------------------------- drawing
  const space = $('[data-space]');
  const cropper = createCropper({
    host: $('[data-cropper]'),
    box: $('[data-box]'),
    veil: $('[data-veil]'),
    state: () => (active ? { size: active.size, crop: active.crop, ratio: ratioOf() } : null),
    change(crop, final) {
      if (!active) return;
      active.crop = crop;
      saved = false;
      numbers();
      if (final) { schedule(); say(fill(text.crop.status, { w: roundRect(crop, active.size).w, h: roundRect(crop, active.size).h })); }
    },
  });

  /** Fits a shape into the free space and returns its CSS size. */
  const fit = (s: Size): Size => {
    const k = Math.min(space.clientWidth / s.w, space.clientHeight / s.h);
    return { w: Math.max(1, s.w * k), h: Math.max(1, s.h * k) };
  };
  const place = (el: HTMLElement, s: Size) => { el.style.width = `${s.w}px`; el.style.height = `${s.h}px`; };

  function drawSource(): void {
    if (!active || open?.id !== active.id) return;
    const box = fit(active.size), dpr = Math.min(devicePixelRatio || 1, 2);
    place($('[data-cropper]'), box);
    const c = $<HTMLCanvasElement>('[data-source]');
    c.width = Math.min(active.size.w, Math.round(box.w * dpr));
    c.height = Math.min(active.size.h, Math.round(box.h * dpr));
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(open.bitmap, 0, 0, c.width, c.height);
    cropper.paint();
  }
  function drawCompare(output: Output): void {
    if (!active || open?.id !== active.id) return;
    const { crop } = jobOf(active), box = fit({ w: output.w, h: output.h }), dpr = Math.min(devicePixelRatio || 1, 2);
    place($('[data-compare]'), box);
    before.width = Math.max(1, Math.round(box.w * dpr));
    before.height = Math.max(1, Math.round(box.h * dpr));
    const ctx = before.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(open.bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, before.width, before.height);
  }

  function setView(view: 'crop' | 'compare'): void {
    root.dataset.view = view;
    $('[data-cropper]').hidden = view !== 'crop';
    $('[data-compare]').hidden = view !== 'compare';
    $$('[data-view-to]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewTo === view)));
    if (view === 'crop') drawSource();
    else if (active?.done) drawCompare(active.done.output);
  }

  // ---------------------------------------------------------------- panel
  function numbers(output?: Output): void {
    if (!active) return;
    const job = jobOf(active);
    $('[data-before-size]').textContent = measure(active.size);
    $('[data-before-weight]').textContent = `${label(active.facts.type)} ${weight(active.file.size)}`.trim();
    $('[data-after-size]').textContent = measure(job.out);
    $('[data-enlarged]').hidden = !enlarges(job.crop, job.out);
    const w = $('[data-after-weight]'), c = $('[data-change]'), hint = $('[data-weight]');
    root.toggleAttribute('data-working', !output);
    if (!output) return;
    w.textContent = `${label(output.type)} ${weight(output.blob.size)}`;
    const diff = change(active.file.size, output.blob.size);
    c.textContent = diff ? new Intl.NumberFormat(tag, { style: 'percent', signDisplay: 'always' }).format(diff / 100) : '';
    c.toggleAttribute('data-heavier', diff > 0);
    const note = !output.fits ? (isLossy(output.type) ? text.format.missed : text.format.missedPng) : output.quality < settings.quality ? fill(text.format.adjusted, { q: number.format(output.quality) }) : '';
    hint.textContent = note;
    hint.hidden = !note;
  }

  function controls(): void {
    if (!active) return;
    const { resize } = settings, out = jobOf(active).out;
    for (const [name, value] of [['ratio', settings.preset ? '' : settings.ratio], ['mode', resize.mode], ['format', settings.format]] as const)
      for (const r of form.querySelectorAll<HTMLInputElement>(`input[name=${name}]`)) r.checked = r.value === value;
    input('preset').value = settings.preset;
    $$('[data-when]').forEach((el) => { el.hidden = el.dataset.when !== resize.mode; });
    // Never overwrite the field someone is typing in.
    const set = (name: string, value: number | string) => { const el = input(name); if (el !== document.activeElement) el.value = String(value); };
    if (resize.mode === 'percent') { set('percent', resize.percent); set('percentNumber', resize.percent); }
    if (resize.mode === 'pixels') { set('width', out.w); set('height', out.h); input('lock').checked = resize.lock; }
    set('quality', settings.quality);
    set('limit', settings.limit ?? '');
    set('background', settings.background);
    $('[data-quality-out]').textContent = number.format(settings.quality);
    const types = new Set(items.map(typeOf));
    const lossy = [...types].some(isLossy);
    $('[data-lossy]').hidden = !lossy;
    $('[data-lossless]').hidden = lossy;
    $('[data-background]').hidden = !items.some((i) => typeOf(i) === 'image/jpeg' && mayHaveAlpha(i.facts.type));
    $('[data-animated]').hidden = !active.facts.animated;
    const many = items.length > 1;
    $('[data-batch]').hidden = !many;
    $('[data-batch]').textContent = many ? fill(text.batch.note, { n: number.format(items.length) }) : '';
    $('[data-act=download-one]').hidden = !many;
    $('[data-download-label]').textContent = many ? text.result.downloadAll : text.result.download;
  }

  function paintStrip(): void {
    const strip = $('[data-strip]');
    $('[data-strip-wrap]').hidden = items.length < 2;
    strip.replaceChildren(...items.map((item) => {
      const li = document.createElement('li');
      const pick = Object.assign(document.createElement('button'), { type: 'button', className: 'pf-thumb' });
      pick.setAttribute('aria-label', fill(text.batch.open, { name: item.file.name }));
      pick.setAttribute('aria-current', String(item === active));
      pick.append(Object.assign(new Image(), { src: item.thumb, alt: '', draggable: false }));
      pick.addEventListener('click', () => select(item));
      const drop = Object.assign(document.createElement('button'), { type: 'button', className: 'pf-x', textContent: '×' });
      drop.setAttribute('aria-label', fill(text.batch.remove, { name: item.file.name }));
      drop.addEventListener('click', () => { if (!busy) remove(item); });
      li.append(pick, drop);
      return li;
    }));
    strip.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  let talk = 0;
  const say = (message: string) => { clearTimeout(talk); talk = window.setTimeout(() => { live.textContent = message; }, 350); };

  /** Repaints at once and renders the real file shortly after the last change. */
  function refresh(): void {
    if (!active) return;
    controls();
    numbers();
    schedule(0);
  }
  function schedule(wait = 170): void {
    clearTimeout(timer);
    const mine = ++ticket;
    timer = window.setTimeout(() => {
      void queue(async () => {
        if (mine !== ticket || !active) return;
        const item = active;
        try {
          if (open?.id !== item.id) { await bitmapOf(item); }
          if (root.dataset.view === 'crop' && item === active) drawSource();
          const output = await outputOf(item);
          if (mine !== ticket || item !== active) return;
          const old = afterUrl;
          afterUrl = URL.createObjectURL(output.blob);
          after.src = afterUrl;
          await after.decode().catch(() => undefined);
          if (old) URL.revokeObjectURL(old);
          if (mine !== ticket || item !== active) return;
          if (root.dataset.view === 'compare') drawCompare(output);
          numbers(output);
          root.dataset.ready = String(mine);
          $<HTMLButtonElement>('[data-act=download]').disabled = busy;
          say(fill(text.result.ready, { w: output.w, h: output.h, size: weight(output.blob.size) }));
        } catch (e) {
          if (mine !== ticket) return;
          root.removeAttribute('data-working');
          $('[data-after-weight]').textContent = '';
          $('[data-change]').textContent = '';
          const hint = $('[data-weight]');
          hint.textContent = text.errors[problemOf(e)];
          hint.hidden = false;
          $<HTMLButtonElement>('[data-act=download]').disabled = items.length === 1;
        }
      });
    }, wait);
  }

  // ---------------------------------------------------------------- downloads
  function hand(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    root.append(a);
    a.click();
    a.remove();
    // Safari reads the file after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  const nameOf = (item: Item, o: Output) => outputName(item.file.name, o.w, o.h, extension(o.type));

  async function download(all: boolean): Promise<void> {
    if (busy || !active) return;
    const list = all && items.length > 1 ? [...items] : [active];
    const bar = $<HTMLProgressElement>('[data-progress]');
    busy = true;
    problems.length = 0;
    showProblems();
    form.setAttribute('aria-busy', 'true');
    root.toggleAttribute('data-busy', true);
    const done: { item: Item; output: Output }[] = [];
    try {
      for (const [i, item] of list.entries()) {
        if (list.length > 1) { bar.hidden = false; bar.value = i / list.length; $('[data-download-label]').textContent = fill(text.result.progress, { done: number.format(i + 1), total: number.format(list.length) }); }
        try { done.push({ item, output: await queue(() => outputOf(item)) }); } catch (e) { report(text.errors[problemOf(e)], item.file.name); }
        await new Promise((r) => setTimeout(r)); // let the page breathe between photos
      }
      if (!done.length) return;
      if (list.length > 1) {
        const names = uniqueNames(done.map(({ item, output }) => nameOf(item, output)));
        hand(await makeZip(done.map(({ output }, i) => ({ name: names[i]!, data: output.blob }))), 'pixelfit.zip');
      } else hand(done[0]!.output.blob, nameOf(done[0]!.item, done[0]!.output));
      const kinds = new Set(done.map(({ output }) => extension(output.type)));
      emit({ name: 'edit_complete', images: done.length, format: kinds.size > 1 ? 'mixed' : ([...kinds][0] as 'jpg' | 'png' | 'webp') });
      emit({ name: 'download', kind: list.length > 1 ? 'zip' : 'single', images: done.length });
      if (list.length === items.length) saved = true;
    } catch { report(text.errors.memory); } finally {
      busy = false;
      bar.hidden = true;
      form.removeAttribute('aria-busy');
      root.removeAttribute('data-busy');
      controls();
    }
  }

  // ---------------------------------------------------------------- input
  const touched = () => { saved = false; refresh(); };
  const recrop = () => { const r = ratioOf(); items.forEach((i) => { i.crop = fitRatio(i.size, r); }); drawSource(); };
  const positive = (el: HTMLInputElement, max: number): number | null => { const n = Math.round(Number(el.value)); return el.value !== '' && n >= 1 ? Math.min(n, max) : null; };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const computed = active ? jobOf(active).out : { w: 1, h: 1 };
    switch (el.name) {
      case 'ratio':
        settings.ratio = el.value; settings.preset = '';
        if (el.value !== 'free') recrop(); // "free" keeps the current area
        setView('crop'); break;
      case 'preset': {
        const p = PRESETS.find((x) => x.id === el.value);
        settings.preset = el.value;
        if (p) { settings.ratio = RATIOS.find((r) => r.w * p.h === r.h * p.w)?.id ?? 'free'; settings.resize = { mode: 'pixels', w: p.w, h: p.h, lock: true, lead: 'w' }; recrop(); setView('crop'); } else settings.resize = { mode: 'original' };
        break;
      }
      case 'mode':
        settings.preset = '';
        settings.resize = el.value === 'percent' ? { mode: 'percent', percent: 50 } : el.value === 'pixels' ? { mode: 'pixels', ...computed, lock: true, lead: 'w' } : { mode: 'original' };
        break;
      case 'percent': case 'percentNumber': {
        const n = positive(el, 400);
        if (!n) return;
        settings.resize = { mode: 'percent', percent: n }; break;
      }
      case 'width': case 'height': {
        const n = positive(el, LIMITS.side), lead = el.name === 'width' ? 'w' : 'h';
        if (!n) return;
        const lock = input('lock').checked;
        settings.preset = '';
        settings.resize = { mode: 'pixels', ...computed, [lead]: n, lock, lead }; break;
      }
      case 'lock':
        settings.preset = '';
        settings.resize = { mode: 'pixels', ...computed, lock: el.checked, lead: 'w' }; break;
      case 'format': settings.format = el.value as FormatChoice; setView('compare'); break;
      case 'quality': settings.quality = Number(el.value); if (root.dataset.view !== 'compare') setView('compare'); break;
      case 'limit': settings.limit = positive(el, 1_000_000); break;
      case 'background': settings.background = el.value; setView('compare'); break;
      default: return;
    }
    touched();
  });
  // Leaving a field empty or out of range puts the real value back.
  form.addEventListener('focusout', (e) => { if ((e.target as HTMLElement).matches('input[type=number]')) setTimeout(controls); });

  $<HTMLInputElement>('[data-divider]').addEventListener('input', (e) => $('[data-compare]').style.setProperty('--at', `${(e.target as HTMLInputElement).value}%`));
  $$('[data-view-to]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewTo as 'crop' | 'compare')));
  $$('[data-tab-to]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.tab = b.dataset.tabTo;
    $$('[data-tab-to]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    setView(b.dataset.tabTo === 'crop' ? 'crop' : 'compare');
  }));

  const dialog = $<HTMLDialogElement>('[data-dialog]');
  const acts: Record<string, () => void> = {
    choose: () => file.click(),
    add: () => file.click(),
    paste: () => void pasteButton(),
    dismiss: () => { problems.length = 0; showProblems(); },
    reset: () => { if (busy) return; settings = defaults(); items.forEach((i) => { i.crop = fitRatio(i.size, null); }); setView('crop'); touched(); },
    restart: () => { if (busy) return; if (saved) leave(); else dialog.showModal(); },
    confirm: () => { dialog.close(); leave(); },
    cancel: () => dialog.close(),
    download: () => void download(true),
    'download-one': () => void download(false),
  };
  root.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-act]'); if (b) acts[b.dataset.act!]?.(); });
  file.addEventListener('change', () => { void add([...(file.files ?? [])]); file.value = ''; });

  // Clipboard: Ctrl+V anywhere, and a button where the browser allows it.
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) { e.preventDefault(); void add(files); }
  });
  async function pasteButton(): Promise<void> {
    try {
      const found: File[] = [];
      for (const entry of await navigator.clipboard.read()) {
        const type = entry.types.find((x) => x.startsWith('image/'));
        if (type) found.push(new File([await entry.getType(type)], `image.${type.split('/')[1]!.replace('jpeg', 'jpg')}`, { type }));
      }
      if (!found.length) throw new Error('empty');
      void add(found);
    } catch { report(text.errors.clipboard); }
  }
  if (typeof navigator.clipboard?.read === 'function') $$('[data-act=paste]').forEach((b) => { b.hidden = false; });

  // Drag and drop works on the whole page, so nobody has to aim.
  let depth = 0;
  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
  const drag = (on: boolean) => root.toggleAttribute('data-drag', on);
  document.addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); depth++; drag(true); } });
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer!.dropEffect = 'copy'; } });
  document.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; drag(false); } });
  document.addEventListener('drop', (e) => { if (hasFiles(e)) { e.preventDefault(); depth = 0; drag(false); void add([...e.dataTransfer!.files]); } });

  new ResizeObserver(() => { if (active) { if (root.dataset.view === 'crop') drawSource(); else if (active.done) drawCompare(active.done.output); } }).observe(space);
  addEventListener('beforeunload', (e) => { if (items.length && !saved) e.preventDefault(); });

  void supportedOutputs().then((found) => {
    canEncode = found;
    if (!found.has('image/webp')) {
      form.querySelector<HTMLInputElement>('input[name=format][value="image/webp"]')!.disabled = true;
      $('[data-nowebp]').hidden = false;
    }
    root.setAttribute('data-booted', '');
    refresh();
  });
  emit({ name: 'app_open' });
}

const root = document.querySelector<HTMLElement>('[data-pf]');
if (root) start(root);
