import { Buffer } from './buffer-global';
import { dirname, normalize, resolve } from './path';

const IDB_NAME = 'ots_business_desk_vfs_v1';
const IDB_STORE = 'files';

const files = new Map<string, Uint8Array>();
const dirs = new Set<string>(['/', '/data', '/data/backups', '/data/product_images', '/migrations', '/tmp']);
let idbPromise: Promise<IDBDatabase | null> | null = null;
const pendingPersist = new Map<string, Uint8Array | null>();
let persistTimer: number | null = null;

function openIdb(): Promise<IDBDatabase | null> {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((res) => {
    try {
      if (typeof indexedDB === 'undefined') {
        res(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
  return idbPromise;
}

function shouldPersist(p: string): boolean {
  return p.startsWith('/data/');
}

function flushPersist(): void {
  persistTimer = null;
  if (pendingPersist.size === 0) return;
  const batch = Array.from(pendingPersist.entries());
  pendingPersist.clear();
  void openIdb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const [k, val] of batch) {
        if (val === null) {
          store.delete(k);
        } else {
          store.put(val, k);
        }
      }
    } catch {
      // Ignore quota or private-mode restrictions
    }
  });
}

function queuePersist(p: string, data: Uint8Array | null): void {
  if (!shouldPersist(p)) return;
  pendingPersist.set(p, data ? new Uint8Array(data) : null);
  if (persistTimer === null && typeof window !== 'undefined') {
    persistTimer = window.setTimeout(flushPersist, 30);
  }
}

export async function hydrateVirtualFs(migrations: Record<string, string>): Promise<void> {
  // Seed SQL migration files from Vite raw imports
  for (const [name, content] of Object.entries(migrations)) {
    const p = resolve('/migrations', name);
    files.set(p, new TextEncoder().encode(content));
    ensureParentDirs(p);
  }

  // Restore persisted user data (SQLite DB, logos, product images, backups) from IndexedDB
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((res) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          res();
          return;
        }
        const key = String(cursor.key);
        const val = cursor.value;
        if (val instanceof Uint8Array) {
          files.set(key, new Uint8Array(val));
          ensureParentDirs(key);
        } else if (val instanceof ArrayBuffer) {
          files.set(key, new Uint8Array(val));
          ensureParentDirs(key);
        }
        cursor.continue();
      };
      req.onerror = () => res();
    } catch {
      res();
    }
  });
}

export async function flushVirtualFsNow(): Promise<void> {
  if (persistTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (pendingPersist.size === 0) return;
  const batch = Array.from(pendingPersist.entries());
  pendingPersist.clear();
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((res) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const [k, val] of batch) {
        if (val === null) store.delete(k);
        else store.put(val, k);
      }
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    } catch {
      res();
    }
  });
}

function ensureParentDirs(p: string): void {
  let cur = dirname(p);
  while (cur && cur !== '/' && !dirs.has(cur)) {
    dirs.add(cur);
    cur = dirname(cur);
  }
}

export function getVirtualFileBytes(p: string): Uint8Array | null {
  const target = resolve(p);
  const found = files.get(target);
  return found ? new Uint8Array(found) : null;
}

export function existsSync(p: string): boolean {
  const target = resolve(p);
  return files.has(target) || dirs.has(target);
}

export function mkdirSync(p: string, _options?: { recursive?: boolean }): void {
  const target = resolve(p);
  dirs.add(target);
  ensureParentDirs(target);
}

export function writeFileSync(
  p: string,
  data: string | Uint8Array | ArrayBufferView,
  _encoding?: BufferEncoding
): void {
  const target = resolve(p);
  ensureParentDirs(target);
  const bytes =
    typeof data === 'string'
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
        ? new Uint8Array(data)
        : new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  files.set(target, bytes);
  queuePersist(target, bytes);
}

export function readFileSync(p: string, encoding?: BufferEncoding | { encoding?: BufferEncoding }): Buffer | string {
  const target = resolve(p);
  const bytes = files.get(target);
  if (!bytes) {
    const err = new Error(`ENOENT: no such file or directory, open '${target}'`) as Error & { code: string };
    err.code = 'ENOENT';
    throw err;
  }
  const enc = typeof encoding === 'string' ? encoding : encoding?.encoding;
  if (enc === 'utf8' || enc === 'utf-8') {
    return new TextDecoder().decode(bytes);
  }
  if (enc === 'base64') {
    return Buffer.from(bytes).toString('base64');
  }
  return Buffer.from(bytes);
}

export function readdirSync(p: string, options?: { withFileTypes?: boolean }): Array<string | { name: string; isDirectory: () => boolean; isFile: () => boolean }> {
  const target = resolve(p);
  const prefix = target === '/' ? '/' : `${target}/`;
  const names = new Map<string, boolean>(); // name -> isDir

  for (const f of files.keys()) {
    if (f.startsWith(prefix)) {
      const rest = f.slice(prefix.length);
      const slash = rest.indexOf('/');
      if (slash === -1) names.set(rest, false);
      else names.set(rest.slice(0, slash), true);
    }
  }
  for (const d of dirs) {
    if (d !== target && d.startsWith(prefix)) {
      const rest = d.slice(prefix.length);
      const slash = rest.indexOf('/');
      const seg = slash === -1 ? rest : rest.slice(0, slash);
      if (seg) names.set(seg, true);
    }
  }

  const list = Array.from(names.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  if (options?.withFileTypes) {
    return list.map(([name, isDir]) => ({
      name,
      isDirectory: () => isDir,
      isFile: () => !isDir,
    }));
  }
  return list.map(([name]) => name);
}

export function statSync(p: string): { size: number; isDirectory: () => boolean; isFile: () => boolean; mtimeMs: number; mtime: Date } {
  const target = resolve(p);
  const now = new Date();
  if (dirs.has(target) && !files.has(target)) {
    return { size: 0, isDirectory: () => true, isFile: () => false, mtimeMs: now.getTime(), mtime: now };
  }
  const bytes = files.get(target);
  if (!bytes) {
    const err = new Error(`ENOENT: no such file or directory, stat '${target}'`) as Error & { code: string };
    err.code = 'ENOENT';
    throw err;
  }
  return {
    size: bytes.byteLength,
    isDirectory: () => false,
    isFile: () => true,
    mtimeMs: now.getTime(),
    mtime: now,
  };
}

export function rmSync(p: string, options?: { force?: boolean; recursive?: boolean }): void {
  const target = resolve(p);
  if (files.has(target)) {
    files.delete(target);
    queuePersist(target, null);
    return;
  }
  if (options?.recursive && dirs.has(target)) {
    const prefix = target === '/' ? '/' : `${target}/`;
    for (const f of Array.from(files.keys())) {
      if (f.startsWith(prefix)) {
        files.delete(f);
        queuePersist(f, null);
      }
    }
    for (const d of Array.from(dirs)) {
      if (d === target || d.startsWith(prefix)) dirs.delete(d);
    }
    return;
  }
  if (!options?.force) {
    const err = new Error(`ENOENT: no such file or directory, rm '${target}'`) as Error & { code: string };
    err.code = 'ENOENT';
    throw err;
  }
}

export function unlinkSync(p: string): void {
  rmSync(p, { force: true });
}

export function copyFileSync(src: string, dest: string): void {
  const data = getVirtualFileBytes(src);
  if (!data) {
    throw new Error(`ENOENT: no such file '${normalize(src)}'`);
  }
  writeFileSync(dest, data);
}

export function renameSync(src: string, dest: string): void {
  copyFileSync(src, dest);
  rmSync(src, { force: true });
}

export const constants = { F_OK: 0, R_OK: 4, W_OK: 2 };

export function accessSync(p: string): void {
  if (!existsSync(p)) {
    const err = new Error(`ENOENT: no such file '${p}'`) as Error & { code: string };
    err.code = 'ENOENT';
    throw err;
  }
}

const fsShim = {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  statSync,
  rmSync,
  unlinkSync,
  copyFileSync,
  renameSync,
  accessSync,
  constants,
};

export default fsShim;
