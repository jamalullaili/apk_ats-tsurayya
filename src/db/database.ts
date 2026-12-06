import * as SQLite from 'expo-sqlite';
export const db = SQLite.openDatabaseSync('ats_tsurayya.db');
export async function initDatabase() {
  db.execSync(`PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS pengirim (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, nama TEXT NOT NULL, jenis TEXT NOT NULL DEFAULT 'Pengirim', ongkos REAL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS barang (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, pengirim TEXT NOT NULL, nama TEXT NOT NULL, dus REAL DEFAULT 0, qty REAL DEFAULT 0, modal REAL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS transaksi (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, pengirim TEXT, barang TEXT, pengecer TEXT, jenis TEXT DEFAULT 'Lain', qty REAL DEFAULT 0, harga REAL DEFAULT 0, total REAL DEFAULT 0, bayar REAL DEFAULT 0, status TEXT DEFAULT 'Belum');
  CREATE TABLE IF NOT EXISTS diluar (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, nama TEXT NOT NULL, items_json TEXT NOT NULL DEFAULT '[]', total REAL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS pembayaran (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, nama TEXT NOT NULL, jumlah REAL NOT NULL, metode TEXT NOT NULL DEFAULT 'Cash', catatan TEXT);
  CREATE TABLE IF NOT EXISTS uang_makan (id INTEGER PRIMARY KEY AUTOINCREMENT, tanggal TEXT NOT NULL, nama TEXT NOT NULL, jumlah REAL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT);`);
}
export const todayISO = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
export const money = (n:number) => 'Rp '+Math.round(Number(n)||0).toLocaleString('id-ID');
