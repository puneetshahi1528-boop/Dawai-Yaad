import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import { initSchema } from './schema.js';
import { seedData } from './seed.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const require = createRequire(import.meta.url);

export interface StatementWrapper {
  get(...params: any[]): any;
  all(...params: any[]): any[];
  run(...params: any[]): { changes: number; lastInsertRowid: number };
}

export interface DbWrapper {
  prepare(sql: string): StatementWrapper;
  exec(sql: string): void;
  pragma(str: string): void;
}

class SqlJsDbWrapper implements DbWrapper {
  constructor(private rawDb: SqlJsDatabase, private dbPath: string) {}

  private persist() {
    const data = this.rawDb.export();
    writeFileSync(this.dbPath, Buffer.from(data));
  }

  pragma(str: string): void {
    try {
      this.rawDb.run(`PRAGMA ${str};`);
    } catch {
      // Ignore unsupported pragmas in WASM
    }
  }

  exec(sql: string): void {
    this.rawDb.run(sql);
    this.persist();
  }

  prepare(sql: string): StatementWrapper {
    const rawDb = this.rawDb;
    const persist = () => this.persist();

    return {
      get(...params: any[]) {
        const stmt = rawDb.prepare(sql);
        try {
          if (params.length > 0) stmt.bind(params);
          if (stmt.step()) {
            return stmt.getAsObject();
          }
          return undefined;
        } finally {
          stmt.free();
        }
      },
      all(...params: any[]) {
        const stmt = rawDb.prepare(sql);
        const rows: any[] = [];
        try {
          if (params.length > 0) stmt.bind(params);
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
          return rows;
        } finally {
          stmt.free();
        }
      },
      run(...params: any[]) {
        const stmt = rawDb.prepare(sql);
        try {
          if (params.length > 0) stmt.bind(params);
          stmt.step();
        } finally {
          stmt.free();
        }
        const changes = rawDb.getRowsModified();
        const rowidRes = rawDb.exec('SELECT last_insert_rowid() as id');
        const lastInsertRowid =
          rowidRes.length > 0 && rowidRes[0].values.length > 0
            ? Number(rowidRes[0].values[0][0])
            : 0;
        persist();
        return { changes, lastInsertRowid };
      },
    };
  }
}

let db: DbWrapper | null = null;

export async function initDb(): Promise<DbWrapper> {
  if (db) return db;

  const dataDir = process.env.VERCEL
    ? '/tmp/dawai-yaad-data'
    : join(__dirname, '..', '..', 'data');
  mkdirSync(dataDir, { recursive: true });
  const dbPath = join(dataDir, 'dawai-yaad.db');

  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const SQL = await initSqlJs({ locateFile: () => wasmPath });
  let rawDb: SqlJsDatabase;
  if (existsSync(dbPath)) {
    const buf = readFileSync(dbPath);
    rawDb = new SQL.Database(buf);
  } else {
    rawDb = new SQL.Database();
  }

  db = new SqlJsDbWrapper(rawDb, dbPath);
  db.pragma('foreign_keys = ON');
  initSchema(db);
  seedData(db);

  return db;
}

export function getDb(): DbWrapper {
  if (!db) {
    throw new Error('Database not initialized. Call await initDb() first.');
  }
  return db;
}

export default getDb;
