/**
 * A tiny notation for formulas, turned into MathML so they read well on screen
 * and aloud: `A = frac{b h}{2}`, `c = sqrt{a^2 + b^2}`, `«1.5»` for a number
 * already written for the reader's region, `"text"` for words.
 */
const names: Record<string, string> = { pi: 'π', alpha: 'α', beta: 'β', sigma: 'σ', mu: 'μ', theta: 'θ', xbar: 'x̄' };
const operators: Record<string, string> = { '*': '×', '/': '÷', '-': '−', '~': '≈', sum: '∑', '≤': '≤', '≥': '≥', inf: '∞', int: '∫', to: '→', union: '∪' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function mathml(source: string): string {
  const tokens = source.match(/«[^»]*»|"[^"]*"|[a-zA-Zα-ω]+|[^\s]/gu) ?? [];
  let i = 0;
  const row = (items: string[]) => (items.length === 1 ? items[0]! : `<mrow>${items.join('')}</mrow>`);
  const group = (): string => {
    if (tokens[i] !== '{') return atom();
    i++;
    const items = list('}');
    i++;
    return row(items);
  };
  const atom = (): string => {
    const k = tokens[i++] ?? '';
    if (k[0] === '«') return `<mn>${esc(k.slice(1, -1))}</mn>`;
    if (k[0] === '"') return `<mtext>${esc(k.slice(1, -1))}</mtext>`;
    if (k === '{') { i--; return group(); }
    if (k === 'frac') { const a = group(); return `<mfrac>${a}${group()}</mfrac>`; }
    if (k === 'sqrt') return `<msqrt>${group()}</msqrt>`;
    if (k === 'root') { const a = group(); return `<mroot>${a}${group()}</mroot>`; }
    if (/^iv[oc][oc]$/.test(k)) { const a = group(), b = group(); return `<mrow><mo stretchy="true">${k[2] === 'o' ? '(' : '['}</mo>${a}<mo separator="true">;</mo>${b}<mo stretchy="true">${k[3] === 'o' ? ')' : ']'}</mo></mrow>`; }
    // mat{columns}{ {a}{b}… }, with a rule before the last column in "aug" and down the middle in "duo".
    if (k === 'mat' || k === 'aug' || k === 'duo') {
      i++;
      const n = Number(tokens[i++]);
      i += 2;
      const cells: string[] = [];
      while (i < tokens.length && tokens[i] !== '}') cells.push(group());
      i++;
      const rows = Array.from({ length: Math.ceil(cells.length / n) }, (_, r) => `<mtr>${cells.slice(r * n, (r + 1) * n).map((c, j) => `<mtd${(k === 'aug' && j === n - 1) || (k === 'duo' && j === n / 2) ? ' class="last"' : ''}>${c}</mtd>`).join('')}</mtr>`).join('');
      return `<mrow><mo stretchy="true">(</mo><mtable class="mat">${rows}</mtable><mo stretchy="true">)</mo></mrow>`;
    }
    if (k === 'cases') {
      i++;
      let rows = '';
      while (i < tokens.length && tokens[i] !== '}') { const a = group(), b = group(); rows += `<mtr><mtd>${a}</mtd><mtd>${b}</mtd></mtr>`; }
      i++;
      return `<mrow><mo stretchy="true" form="prefix">{</mo><mtable columnalign="left">${rows}</mtable></mrow>`;
    }
    if (k === 'cbrt') return `<mroot>${group()}<mn>3</mn></mroot>`;
    if (/^\d$/.test(k)) { let n = k; while (/^\d$/.test(tokens[i] ?? '')) n += tokens[i++]; return `<mn>${n}</mn>`; }
    if (k === '(') { const inner = list(')'); i++; return `<mrow><mo stretchy="true">(</mo>${inner.join('')}<mo stretchy="true">)</mo></mrow>`; }
    if (k === 'int') return '<mo largeop="true">∫</mo>';
    if (k === '-' && (i < 2 || /^[={(|;,+*~/-]$|^to$/.test(tokens[i - 2]!))) return '<mo form="prefix">−</mo>';
    if (k in operators) return `<mo>${operators[k]}</mo>`;
    if (/^[a-zA-Zα-ω]+$/u.test(k)) { const n = names[k] ?? k; return n.length > 1 && k !== 'xbar' ? `<mi class="fn">${n}</mi>` : `<mi>${n}</mi>`; }
    return `<mo${/[()|]/.test(k) ? ' stretchy="true"' : ''}>${esc(k)}</mo>`;
  };
  const list = (end: string): string[] => {
    const out: string[] = [];
    while (i < tokens.length && tokens[i] !== end) {
      let a = atom();
      let sub = '', sup = '';
      while (tokens[i] === '^' || tokens[i] === '_') { if (tokens[i++] === '^') sup = group(); else sub = group(); }
      if (sub && sup) a = `<msubsup>${a}${sub}${sup}</msubsup>`; else if (sup) a = `<msup>${a}${sup}</msup>`; else if (sub) a = `<msub>${a}${sub}</msub>`;
      out.push(a);
    }
    return out;
  };
  return `<math display="block">${list('').join('')}</math>`;
}
