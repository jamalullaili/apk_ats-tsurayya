import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('ats_tsurayya.db');

function ensureColumn(table: string, column: string, definition: string) {
  const columns = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((item) => item.name === column)) {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

const SYNCABLE_COLUMNS: Record<string, string[]> = {
  pengirim: ['id','tanggal','nama','jenis','ongkos'],
  barang: ['id','tanggal','pengirim','nama','dus','qty','modal','pieces_json'],
  transaksi: ['id','tanggal','pengirim','barang','pengecer','jenis','qty','harga','total','bayar','status','catatan'],
  diluar: ['id','tanggal','nama','items_json','mode','nominal','total'],
  pembayaran: ['id','tanggal','nama','jumlah','metode','catatan','kind','niat','jenis','potongan','target_ids_json','selected_scope','grup_id'],
  pembayaran_pengirim: ['id','tanggal','supplier','jumlah','metode','ket','niat','target_ids_json','potongan'],
  uang_makan: ['id','tanggal','nama','jumlah'],
  app_meta: ['key','value'],
  anak_buah: ['id','nama'],
  makan_days: ['tanggal'],
  absen_makan: ['id','hari','anak_id'],
  bayar_makan: ['id','anak_id','tanggal','jumlah'],
};

/** Captures every local CRUD mutation, including writes made by older screens. */
function installSyncOutboxTriggers() {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK(operation IN ('INSERT','UPDATE','DELETE')),
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_status_id ON sync_outbox(status,id);
    CREATE TABLE IF NOT EXISTS sync_meta (key TEXT PRIMARY KEY, value TEXT);
    INSERT OR IGNORE INTO sync_meta(key,value) VALUES('capture_paused','0');
  `);

  Object.entries(SYNCABLE_COLUMNS).forEach(([table, columns]) => {
    const idColumn = table === 'app_meta' ? 'key' : table === 'makan_days' ? 'tanggal' : 'id';
    const newJson = columns.map((column) => `'${column}', NEW."${column}"`).join(',');
    const oldJson = columns.map((column) => `'${column}', OLD."${column}"`).join(',');
    (['INSERT','UPDATE','DELETE'] as const).forEach((operation) => {
      const ref = operation === 'DELETE' ? 'OLD' : 'NEW';
      const payload = operation === 'DELETE' ? oldJson : newJson;
      const trigger = `ats_sync_${table}_${operation.toLowerCase()}`;
      db.execSync(`
        DROP TRIGGER IF EXISTS "${trigger}";
        CREATE TRIGGER "${trigger}" AFTER ${operation} ON "${table}"
        WHEN COALESCE((SELECT value FROM sync_meta WHERE key='capture_paused'),'0') <> '1'
        BEGIN
          INSERT INTO sync_outbox(table_name,record_id,operation,payload_json,created_at)
          VALUES(
            '${table}',
            CAST(${ref}."${idColumn}" AS TEXT),
            '${operation}',
            json_object(${payload}),
            strftime('%Y-%m-%dT%H:%M:%fZ','now')
          );
        END;
      `);
    });
  });
}

export async function initDatabase() {
  db.execSync(`PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS pengirim (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, nama TEXT NOT NULL,
    jenis TEXT NOT NULL DEFAULT 'Pengirim', ongkos REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS barang (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, pengirim TEXT NOT NULL, nama TEXT NOT NULL,
    dus REAL DEFAULT 0, qty REAL DEFAULT 0, modal REAL DEFAULT 0,
    pieces_json TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS transaksi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, pengirim TEXT, barang TEXT, pengecer TEXT,
    jenis TEXT DEFAULT 'Lain', qty REAL DEFAULT 0, harga REAL DEFAULT 0,
    total REAL DEFAULT 0, bayar REAL DEFAULT 0, status TEXT DEFAULT 'Belum',
    catatan TEXT
  );

  CREATE TABLE IF NOT EXISTS diluar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, nama TEXT NOT NULL,
    items_json TEXT NOT NULL DEFAULT '[]', mode TEXT NOT NULL DEFAULT 'rincian',
    nominal REAL DEFAULT 0, total REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS pembayaran (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, nama TEXT NOT NULL, jumlah REAL NOT NULL,
    metode TEXT NOT NULL DEFAULT 'Cash', catatan TEXT,
    kind TEXT NOT NULL DEFAULT 'P', niat TEXT NOT NULL DEFAULT 'TU',
    jenis TEXT NOT NULL DEFAULT 'TU', potongan INTEGER NOT NULL DEFAULT 0,
    target_ids_json TEXT NOT NULL DEFAULT '[]',
    selected_scope INTEGER NOT NULL DEFAULT 0,
    grup_id TEXT
  );

  CREATE TABLE IF NOT EXISTS pembayaran_pengirim (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, supplier TEXT NOT NULL, jumlah REAL NOT NULL,
    metode TEXT NOT NULL DEFAULT 'Tf', ket TEXT DEFAULT 'TF',
    niat TEXT NOT NULL DEFAULT 'TU', target_ids_json TEXT NOT NULL DEFAULT '[]',
    potongan INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS uang_makan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT NOT NULL, nama TEXT NOT NULL, jumlah REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS anak_buah (id TEXT PRIMARY KEY, nama TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS makan_days (tanggal TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS absen_makan (id TEXT PRIMARY KEY, hari TEXT NOT NULL, anak_id TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS bayar_makan (id TEXT PRIMARY KEY, anak_id TEXT NOT NULL, tanggal TEXT NOT NULL, jumlah REAL NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_transaksi_tanggal ON transaksi(tanggal);
  CREATE INDEX IF NOT EXISTS idx_transaksi_pengecer ON transaksi(pengecer);
  CREATE INDEX IF NOT EXISTS idx_diluar_tanggal ON diluar(tanggal);
  CREATE INDEX IF NOT EXISTS idx_diluar_nama ON diluar(nama);
  CREATE INDEX IF NOT EXISTS idx_pembayaran_nama_tanggal ON pembayaran(nama, tanggal);
  CREATE INDEX IF NOT EXISTS idx_barang_pengirim_tanggal ON barang(pengirim, tanggal);
  `);

  ensureColumn('barang', 'pieces_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('diluar', 'mode', "TEXT NOT NULL DEFAULT 'rincian'");
  ensureColumn('diluar', 'nominal', 'REAL DEFAULT 0');
  ensureColumn('pembayaran', 'kind', "TEXT NOT NULL DEFAULT 'P'");
  ensureColumn('pembayaran', 'niat', "TEXT NOT NULL DEFAULT 'TU'");
  ensureColumn('pembayaran', 'jenis', "TEXT NOT NULL DEFAULT 'TU'");
  ensureColumn('pembayaran', 'potongan', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('pembayaran', 'target_ids_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('pembayaran', 'selected_scope', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('pembayaran', 'grup_id', 'TEXT');
  installSyncOutboxTriggers();
}

export function getPendingSyncCount(): number {
  const row = db.getFirstSync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM sync_outbox WHERE status='pending'",
  );
  return Number(row?.count) || 0;
}

/** One chronological ID space for Pengecer and Diluar, like the web app's uid(). */
export function nextGlobalTransactionId(): number {
  const row = db.getFirstSync<{ maxId: number | null }>(
    'SELECT MAX(id) AS maxId FROM (SELECT id FROM transaksi UNION ALL SELECT id FROM diluar)',
  );
  return Math.max(Date.now(), (Number(row?.maxId) || 0) + 1);
}

export const todayISO = () => {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

export const money = (value: number) =>
  'Rp ' + Math.round(Number(value) || 0).toLocaleString('id-ID');
