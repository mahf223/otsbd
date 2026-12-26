export const sep = '/';
export const delimiter = ':';

function normalizeParts(rawPath: string): { isAbs: boolean; parts: string[] } {
  const normalized = String(rawPath || '').replace(/\\/g, '/');
  const isAbs = normalized.startsWith('/');
  const out: string[] = [];
  for (const seg of normalized.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (out.length > 0 && out[out.length - 1] !== '..') {
        out.pop();
      } else if (!isAbs) {
        out.push('..');
      }
      continue;
    }
    out.push(seg);
  }
  return { isAbs, parts: out };
}

export function normalize(p: string): string {
  const { isAbs, parts } = normalizeParts(p);
  const joined = parts.join('/');
  if (isAbs) return '/' + joined;
  return joined || '.';
}

export function join(...segments: string[]): string {
  const filtered = segments.filter((s) => typeof s === 'string' && s.length > 0);
  if (filtered.length === 0) return '.';
  return normalize(filtered.join('/'));
}

export function resolve(...segments: string[]): string {
  let resolved = '';
  let isAbs = false;
  for (let i = segments.length - 1; i >= 0 && !isAbs; i--) {
    const seg = segments[i];
    if (!seg) continue;
    resolved = resolved ? `${seg}/${resolved}` : seg;
    if (seg.replace(/\\/g, '/').startsWith('/')) {
      isAbs = true;
    }
  }
  if (!isAbs) {
    resolved = `/${resolved}`;
  }
  const res = normalize(resolved);
  return res.startsWith('/') ? res : `/${res}`;
}

export function dirname(p: string): string {
  const clean = normalize(p);
  if (clean === '/' || clean === '.') return clean;
  const idx = clean.lastIndexOf('/');
  if (idx < 0) return '.';
  if (idx === 0) return '/';
  return clean.slice(0, idx);
}

export function basename(p: string, ext?: string): string {
  const clean = normalize(p);
  if (clean === '/') return '';
  const idx = clean.lastIndexOf('/');
  let base = idx >= 0 ? clean.slice(idx + 1) : clean;
  if (ext && base.endsWith(ext)) {
    base = base.slice(0, -ext.length);
  }
  return base;
}

export function extname(p: string): string {
  const base = basename(p);
  const idx = base.lastIndexOf('.');
  if (idx <= 0) return '';
  return base.slice(idx);
}

export function relative(from: string, to: string): string {
  const f = resolve(from).split('/').filter(Boolean);
  const t = resolve(to).split('/').filter(Boolean);
  let i = 0;
  while (i < f.length && i < t.length && f[i] === t[i]) i++;
  const ups = Array(f.length - i).fill('..');
  return [...ups, ...t.slice(i)].join('/') || '';
}

export function isAbsolute(p: string): boolean {
  return String(p || '').replace(/\\/g, '/').startsWith('/');
}

const pathShim = {
  sep,
  delimiter,
  normalize,
  join,
  resolve,
  dirname,
  basename,
  extname,
  relative,
  isAbsolute,
};

export default pathShim;
