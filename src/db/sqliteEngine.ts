import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';

const SQLITE_MAGIC = 'SQLite format 3\0';
const REQUIRED_TABLES = [
  'ProductModels',
  'TvModels',
  'ProductTvLinks',
  'PanelInfos',
  'AppSettings',
  'Parties',
  'Cashboxes',
];

let sqlJsPromise: Promise<SqlJsStatic> | null = null;
let cachedWasmBuffer: ArrayBuffer | null = null;

async function fetchVerifiedWasmBuffer(): Promise<ArrayBuffer> {
  if (cachedWasmBuffer) return cachedWasmBuffer;

  const response = await fetch(sqlWasmUrl);
  const contentType = response.headers.get('content-type') ?? 'unknown';
  if (!response.ok) {
    throw new Error(
      `Failed to fetch WASM (${response.status} ${response.statusText}) at ${sqlWasmUrl} [Content-Type: ${contentType}]`,
    );
  }

  const buffer = await response.arrayBuffer();
  const head = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  if (
    head.length < 4 ||
    head[0] !== 0x00 ||
    head[1] !== 0x61 ||
    head[2] !== 0x73 ||
    head[3] !== 0x6d
  ) {
    const hex = Array.from(head, (b) => b.toString(16).padStart(2, '0')).join(' ');
    throw new Error(
      `Invalid WASM binary at ${sqlWasmUrl} (status ${response.status}, Content-Type: ${contentType}, head: ${hex})`,
    );
  }

  cachedWasmBuffer = buffer;
  return buffer;
}

export async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      const wasmBuffer = await fetchVerifiedWasmBuffer();
      return initSqlJs({ wasmBinary: wasmBuffer });
    })().catch((err) => {
      sqlJsPromise = null;
      throw err;
    });
  }
  return sqlJsPromise;
}

export function hasSqliteMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 100) return false;
  for (let i = 0; i < SQLITE_MAGIC.length; i++) {
    if (bytes[i] !== SQLITE_MAGIC.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

export function normalizeSqliteWalHeader(bytes: Uint8Array): Uint8Array {
  const copy = new Uint8Array(bytes);
  if (copy.byteLength >= 20 && (copy[18] === 2 || copy[19] === 2)) {
    copy[18] = 1;
    copy[19] = 1;
  }
  return copy;
}

export class InvalidDatabaseError extends Error {
  readonly code: 'INVALID_HEADER' | 'CORRUPT_OR_UNREADABLE' | 'MISSING_TABLES';
  readonly missingTables?: string[];

  constructor(
    code: 'INVALID_HEADER' | 'CORRUPT_OR_UNREADABLE' | 'MISSING_TABLES',
    message: string,
    missingTables?: string[],
  ) {
    super(message);
    this.code = code;
    this.missingTables = missingTables;
  }
}

export function validateAndOpenWithSqlJs(SQL: SqlJsStatic, rawBytes: Uint8Array): Database {
  if (!hasSqliteMagicHeader(rawBytes)) {
    throw new InvalidDatabaseError(
      'INVALID_HEADER',
      'الملف المختار ليس قاعدة بيانات SQLite صالحة (ترويسة SQLite غير متطابقة).',
    );
  }

  const bytes = normalizeSqliteWalHeader(rawBytes);

  let db: Database;
  try {
    db = new SQL.Database(bytes);
    const rows = queryAll<{ name: string }>(
      db,
      `SELECT name FROM sqlite_master WHERE type = 'table'`,
    );
    const existingLower = new Set(rows.map((r) => String(r.name ?? '').toLowerCase()));
    const missing = REQUIRED_TABLES.filter((t) => !existingLower.has(t.toLowerCase()));
    if (missing.length > 0) {
      db.close();
      throw new InvalidDatabaseError(
        'MISSING_TABLES',
        `قاعدة البيانات لا تحتوي على جداول SmartTVStore المطلوبة: ${missing.join(', ')}`,
        missing,
      );
    }
    return db;
  } catch (err) {
    if (err instanceof InvalidDatabaseError) throw err;
    const detail = err instanceof Error ? err.message : String(err);
    throw new InvalidDatabaseError(
      'CORRUPT_OR_UNREADABLE',
      `تعذّر قراءة قاعدة البيانات. تأكد أن الملف نسخة احتياطية سليمة (.db). (${detail})`,
    );
  }
}

export async function openDatabaseFromBytes(bytes: Uint8Array): Promise<Database> {
  const SQL = await getSqlJs();
  return validateAndOpenWithSqlJs(SQL, bytes);
}

export function queryAll<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = [],
): T[] {
  const stmt = db.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params);
    }
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = [],
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function extractDbCounts(db: Database): {
  partsCount: number;
  tvsCount: number;
  panelsCount: number;
} {
  const partsRow = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM ProductModels WHERE IsArchived = 0`,
  );
  const tvsRow = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM TvModels`);
  const panelsRow = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM PanelInfos`);
  return {
    partsCount: Number(partsRow?.c ?? 0),
    tvsCount: Number(tvsRow?.c ?? 0),
    panelsCount: Number(panelsRow?.c ?? 0),
  };
}
