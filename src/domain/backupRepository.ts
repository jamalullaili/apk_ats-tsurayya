import { db } from '../db/database';
import type { SQLiteBindValue } from 'expo-sqlite';

export const BACKUP_TABLES = [
  'pengirim','barang','transaksi','diluar','pembayaran',
  'pembayaran_pengirim','uang_makan','anak_buah','makan_days',
  'absen_makan','bayar_makan','app_meta',
] as const;

type BackupTable = typeof BACKUP_TABLES[number];
type BackupPayload = {
  app: 'ATS-TSURAYYA';
  formatVersion: 1;
  createdAt: string;
  tables: Record<BackupTable, Array<Record<string, unknown>>>;
};

export function createBackupJson(): string {
  const tables = {} as BackupPayload['tables'];
  BACKUP_TABLES.forEach((table) => {
    tables[table] = db.getAllSync<Record<string, unknown>>(`SELECT * FROM "${table}"`);
  });
  const payload: BackupPayload = {
    app: 'ATS-TSURAYYA',
    formatVersion: 1,
    createdAt: new Date().toISOString(),
    tables,
  };
  return JSON.stringify(payload, null, 2);
}

export function getBackupCounts(): Record<BackupTable, number> {
  const counts = {} as Record<BackupTable, number>;
  BACKUP_TABLES.forEach((table) => {
    const row = db.getFirstSync<{ count: number }>(`SELECT COUNT(*) AS count FROM "${table}"`);
    counts[table] = Number(row?.count) || 0;
  });
  return counts;
}

export function inspectBackupJson(json: string): { createdAt: string; counts: Record<BackupTable, number> } {
  let parsed: unknown;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('File bukan JSON yang valid.'); }
  if (!parsed || typeof parsed !== 'object') throw new Error('Format file backup tidak dikenali.');
  const payload = parsed as Partial<BackupPayload>;
  if (payload.app !== 'ATS-TSURAYYA' || payload.formatVersion !== 1 || !payload.tables) {
    throw new Error('File bukan backup ATS-TSURAYYA atau versinya tidak didukung.');
  }
  const counts = {} as Record<BackupTable, number>;
  BACKUP_TABLES.forEach((table) => {
    const rows = payload.tables?.[table];
    if (!Array.isArray(rows)) throw new Error(`Data tabel ${table} tidak ditemukan atau rusak.`);
    counts[table] = rows.length;
    rows.forEach((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new Error(`Ada baris data yang tidak valid pada tabel ${table}.`);
      }
    });
  });
  return { createdAt: String(payload.createdAt || ''), counts };
}

/** Replaces the local database atomically only after the backup has passed validation. */
export function restoreBackupJson(json: string): Record<BackupTable, number> {
  inspectBackupJson(json);
  const payload = JSON.parse(json) as BackupPayload;
  // Restoring a backup is a local snapshot replacement, not a series of user edits.
  // Pause outbox capture so old rows are not replayed as cloud mutations later.
  db.runSync("UPDATE sync_meta SET value='1' WHERE key='capture_paused'");
  try {
    db.withTransactionSync(() => {
      BACKUP_TABLES.forEach((table) => db.runSync(`DELETE FROM "${table}"`));
      BACKUP_TABLES.forEach((table) => {
        const rows = payload.tables[table];
        const known = new Set(db.getAllSync<{ name: string }>(`PRAGMA table_info("${table}")`).map((c) => c.name));
        rows.forEach((row) => {
          const columns = Object.keys(row).filter((key) => known.has(key) && /^[a-zA-Z0-9_]+$/.test(key));
          if (!columns.length) return;
          const names = columns.map((column) => `"${column}"`).join(',');
          const placeholders = columns.map(() => '?').join(',');
          const values = columns.map((column) => row[column] as SQLiteBindValue);
          db.runSync(`INSERT INTO "${table}" (${names}) VALUES (${placeholders})`, values);
        });
      });
      // Discard stale local mutations from before the restored snapshot.
      db.runSync('DELETE FROM sync_outbox');
    });
  } finally {
    db.runSync("UPDATE sync_meta SET value='0' WHERE key='capture_paused'");
  }
  return getBackupCounts();
}
