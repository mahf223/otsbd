import './buffer-global';
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic } from 'sql.js';
import { existsSync, readFileSync, writeFileSync } from './fs';
import { resolve } from './path';

let SQL: SqlJsStatic | null = null;
const liveDbs = new Set<DatabaseSync>();

export async function initSqlEngine(): Promise<void> {
  if (SQL) return;
  SQL = await initSqlJs({
    locateFile: () => '/sql-wasm.wasm',
  });
}

function normalizeValue(v: unknown): string | number | Uint8Array | null {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'number' || typeof v === 'string') return v;
  if (v instanceof Uint8Array) return v;
  if (ArrayBuffer.isView(v)) {
    return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  }
  return String(v);
}

function bindParams(sql: string, args: unknown[]): (string | number | Uint8Array | null)[] | Record<string, string | number | Uint8Array | null> | undefined {
  if (args.length === 0) return undefined;
  if (args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0]) && !ArrayBuffer.isView(args[0])) {
    const raw = args[0] as Record<string, unknown>;
    const out: Record<string, string | number | Uint8Array | null> = {};
    for (const [k, v] of Object.entries(raw)) {
      const nv = normalizeValue(v);
      if (k.startsWith('$') || k.startsWith(':') || k.startsWith('@')) {
        out[k] = nv;
      } else {
        if (sql.includes(`:${k}`)) out[`:${k}`] = nv;
        if (sql.includes(`@${k}`)) out[`@${k}`] = nv;
        if (sql.includes(`$${k}`)) out[`$${k}`] = nv;
      }
    }
    return out;
  }
  return args.map(normalizeValue);
}

function isWriteSql(sql: string): boolean {
  return /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|VACUUM|REINDEX|ATTACH|DETACH|COMMIT|END)/i.test(sql);
}

class StatementSyncAdapter {
  constructor(
    private readonly owner: DatabaseSync,
    private readonly sql: string
  ) {}

  run(...args: unknown[]): { changes: number; lastInsertRowid: number } {
    const db = this.owner._raw();
    const stmt = db.prepare(this.sql);
    try {
      const bound = bindParams(this.sql, args);
      if (bound !== undefined) stmt.bind(bound);
      stmt.step();
    } finally {
      stmt.free();
    }
    const changes = db.getRowsModified();
    let lastInsertRowid = 0;
    try {
      const res = db.exec('SELECT last_insert_rowid() AS id');
      const v = res[0]?.values?.[0]?.[0];
      if (typeof v === 'number') lastInsertRowid = v;
    } catch {
      // Ignore
    }
    this.owner._markDirty();
    return { changes, lastInsertRowid };
  }

  get(...args: unknown[]): Record<string, unknown> | undefined {
    const db = this.owner._raw();
    const stmt = db.prepare(this.sql);
    try {
      const bound = bindParams(this.sql, args);
      if (bound !== undefined) stmt.bind(bound);
      if (!stmt.step()) return undefined;
      return stmt.getAsObject() as Record<string, unknown>;
    } finally {
      stmt.free();
    }
  }

  all(...args: unknown[]): Record<string, unknown>[] {
    const db = this.owner._raw();
    const stmt = db.prepare(this.sql);
    const rows: Record<string, unknown>[] = [];
    try {
      const bound = bindParams(this.sql, args);
      if (bound !== undefined) stmt.bind(bound);
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as Record<string, unknown>);
      }
    } finally {
      stmt.free();
    }
    return rows;
  }
}

export class DatabaseSync {
  private readonly dbPath: string;
  private db: SqlJsDatabase;
  private saveTimer: number | null = null;
  private isClosed = false;

  constructor(filePath: string) {
    if (!SQL) {
      throw new Error('SQLite WASM engine is not initialized yet. Call initSqlEngine() first.');
    }
    this.dbPath = resolve(filePath);
    if (this.dbPath !== ':memory:' && existsSync(this.dbPath)) {
      try {
        const bytes = readFileSync(this.dbPath);
        if (bytes instanceof Uint8Array && bytes.byteLength > 0) {
          this.db = new SQL.Database(bytes);
        } else {
          this.db = new SQL.Database();
        }
      } catch {
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }
    liveDbs.add(this);
  }

  _raw(): SqlJsDatabase {
    return this.db;
  }

  _persistNow(): void {
    if (this.isClosed || this.dbPath === ':memory:') return;
    if (this.saveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      const data = this.db.export();
      writeFileSync(this.dbPath, data);
    } catch {
      // Ignore if closed during flush
    }
  }

  _markDirty(): void {
    if (this.isClosed || this.dbPath === ':memory:') return;
    if (this.saveTimer === null && typeof window !== 'undefined') {
      this.saveTimer = window.setTimeout(() => {
        this._persistNow();
      }, 25);
    }
  }

  prepare(sql: string): StatementSyncAdapter {
    return new StatementSyncAdapter(this, sql);
  }

  exec(sql: string): void {
    const trimmed = String(sql || '').trim();
    if (!trimmed) return;

    // Ignore WAL pragma in WASM mode (foreign_keys & integrity_check run normally)
    if (/^PRAGMA\s+journal_mode\s*=/i.test(trimmed)) return;
    if (/^PRAGMA\s+synchronous\s*=/i.test(trimmed)) return;
    if (/^PRAGMA\s+busy_timeout\s*=/i.test(trimmed)) return;

    // Support VACUUM INTO 'destPath' by exporting SQLite binary into virtual FS
    const vacuumMatch = /^VACUUM\s+INTO\s+'((?:[^']|'')+)'\s*;?$/i.exec(trimmed);
    if (vacuumMatch) {
      const destPath = vacuumMatch[1].replace(/''/g, "'");
      const bytes = this.db.export();
      writeFileSync(destPath, bytes);
      return;
    }

    this.db.exec(trimmed);
    if (isWriteSql(trimmed)) {
      this._markDirty();
    }
  }

  close(): void {
    if (this.isClosed) return;
    this._persistNow();
    this.isClosed = true;
    liveDbs.delete(this);
    this.db.close();
  }
}

export async function backup(sourceDb: DatabaseSync, destinationFile: string): Promise<number> {
  sourceDb._persistNow();
  const bytes = sourceDb._raw().export();
  writeFileSync(destinationFile, bytes);
  return 1;
}

export function flushAllBrowserDatabases(): void {
  for (const db of liveDbs) {
    db._persistNow();
  }
}
