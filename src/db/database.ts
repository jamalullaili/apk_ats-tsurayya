import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('ats_tsurayya.db');

function ensureColumn(table: string, column: string, definition: string) {
  const columns = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((item) => item.name === column)) {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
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
  CREATE INDEX IF NOT EXISTS idx_transaksi_tanggal ON transaksi(tanggal);
  CREATE INDEX IF NOT EXISTS idx_transaksi_pengecer ON transaksi(pengecer);
  CREATE INDEX IF NOT EXISTS idx_diluar_tanggal ON diluar(tanggal);
  CREATE INDEX IF NOT EXISTS idx_diluar_nama ON diluar(nama);
  CREATE INDEX IF NOT EXISTS idx_pembayaran_nama_tanggal ON pembayaran(nama, tanggal);
  CREATE INDEX IF NOT EXISTS idx_barang_pengirim_tanggal ON barang(pengirim, tanggal);
  `);

  // Safe additive migrations for installations created by earlier starter builds.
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
