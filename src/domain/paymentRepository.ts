import { db } from '../db/database';
import {
  allocatePerson,
  normalizePersonName,
  type AllocationPayment,
  type AllocationTransaction,
  type AllocationResult,
  type Side,
  type PaymentIntent,
} from './allocation';

type TransactionRow = {
  id: number; tanggal: string; pengecer?: string | null; barang?: string | null;
  jenis?: string | null; total?: number | null; qty?: number | null; harga?: number | null;
};
type DiluarRow = {
  id: number; tanggal: string; nama: string; items_json: string;
  mode?: string | null; nominal?: number | null; total?: number | null;
};
type PaymentRow = {
  id: number; tanggal: string; nama: string; jumlah: number; metode: string;
  kind: Side; niat: PaymentIntent; jenis: PaymentIntent; potongan: number;
  target_ids_json: string; selected_scope: number; grup_id?: string | null;
};

const parseArray = <T,>(value: string | null | undefined): T[] => {
  try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
};
const totalDiluar = (row: DiluarRow) => {
  if (row.mode === 'nominal') return Number(row.nominal) || Number(row.total) || 0;
  return parseArray<{ berat?: number; harga?: number }>(row.items_json)
    .reduce((sum, item) => sum + (Number(item.berat) || 0) * (Number(item.harga) || 0), 0);
};

export interface PersonPaymentInput {
  name: string;
  date: string;
  amount: number;
  method: 'Cash' | 'Tf';
  intent: PaymentIntent;
  /** IDs prefixed with P or D, e.g. P12 and D7. */
  targetIds?: string[];
  discount?: boolean;
  /** Existing grouped payment to replace when editing history. */
  editGroupId?: string;
}

export function recalculatePerson(name: string, excludeGroupId?: string): AllocationResult {
  const normalized = normalizePersonName(name);
  const pRows = db.getAllSync<TransactionRow>(
    `SELECT * FROM transaksi WHERE LOWER(TRIM(COALESCE(pengecer,'')))=? AND COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY tanggal,id`,
    [normalized],
  );
  const dRows = db.getAllSync<DiluarRow>(
    'SELECT * FROM diluar WHERE LOWER(TRIM(nama))=? ORDER BY tanggal,id',
    [normalized],
  );
  const paymentRows = excludeGroupId
    ? excludeGroupId.startsWith('legacy-')
      ? db.getAllSync<PaymentRow>(
          'SELECT * FROM pembayaran WHERE LOWER(TRIM(nama))=? AND id<>? ORDER BY tanggal,id',
          [normalized, Number(excludeGroupId.slice(7))],
        )
      : db.getAllSync<PaymentRow>(
          'SELECT * FROM pembayaran WHERE LOWER(TRIM(nama))=? AND (grup_id IS NULL OR grup_id<>?) ORDER BY tanggal,id',
          [normalized, excludeGroupId],
        )
    : db.getAllSync<PaymentRow>(
        'SELECT * FROM pembayaran WHERE LOWER(TRIM(nama))=? ORDER BY tanggal,id',
        [normalized],
      );

  const transactions: AllocationTransaction[] = [
    ...pRows.map((row) => ({
      id: 'P' + row.id, hari: row.tanggal, side: 'P' as const,
      total: Number(row.total) || (Number(row.qty) || 0) * (Number(row.harga) || 0),
      barang: row.barang || '-',
    })),
    ...dRows.map((row) => ({
      id: 'D' + row.id, hari: row.tanggal, side: 'D' as const,
      total: totalDiluar(row), barang: parseArray<{ nama?: string }>(row.items_json).map((x) => x.nama).filter(Boolean).join(', ') || 'Diluar',
    })),
  ];

  const payments: AllocationPayment[] = paymentRows.map((row) => ({
    id: row.id, nama: row.nama, kind: row.kind || 'P', tgl: row.tanggal,
    jumlah: Number(row.jumlah) || 0, metode: row.metode || 'Cash',
    niat: row.niat || row.jenis || 'TU', jenis: row.jenis || row.niat || 'TU',
    potongan: !!row.potongan, targetIds: parseArray<string>(row.target_ids_json),
    selectedScope: !!row.selected_scope,
  }));

  return allocatePerson(transactions, payments);
}

/**
 * Saves one payment event. Pengecer and Diluar are split into side records
 * with one group id, then replayed together exactly as the web application does.
 */
export function savePersonPayment(input: PersonPaymentInput): AllocationResult {
  const name = input.name.trim();
  const amount = Math.round(Number(input.amount) || 0);
  if (!name) throw new Error('Nama pelanggan wajib diisi.');
  if (!input.date) throw new Error('Tanggal pembayaran wajib diisi.');
  if (amount < 0) throw new Error('Jumlah pembayaran tidak valid.');

  const before = recalculatePerson(name, input.editGroupId);
  const candidates = before.transactions
    .filter((transaction) => !transaction.lunas && (
      transaction.status.startsWith('TU') ||
      transaction.total - Number(transaction.bayar || 0) - transaction.potongan > 0
    ))
    .map((transaction) => ({
      id: String(transaction.id),
      side: transaction.side,
      hari: transaction.hari,
      remaining: Math.max(0, transaction.total - Number(transaction.bayar || 0) - transaction.potongan),
    }))
    .filter((item) => item.remaining > 0 || before.transactions.some((t) => String(t.id) === item.id && t.status.startsWith('TU')))
    .sort((a, b) => a.hari.localeCompare(b.hari) ||
      (Number(a.id.replace(/^[PD]/, '')) - Number(b.id.replace(/^[PD]/, ''))));

  const targetSet = new Set(input.targetIds || []);
  const selected = input.intent === 'Lunas'
    ? candidates.filter((item) => targetSet.has(item.id))
    : candidates;
  if (!selected.length) throw new Error('Tidak ada tagihan terbuka yang dapat menerima pembayaran ini.');
  const selectedTotal = selected.reduce((sum, item) => sum + item.remaining, 0);
  if (input.intent === 'TU') {
    if (amount <= 0) throw new Error('Jumlah pembayaran TU harus lebih dari nol.');
    if (selectedTotal <= 0) throw new Error('Tidak ada sisa tagihan untuk pembayaran TU.');
    if (amount > selectedTotal) throw new Error('Pembayaran TU tidak boleh melebihi total sisa tagihan.');
  } else {
    if (amount > selectedTotal) throw new Error('Jumlah pembayaran melebihi sisa tagihan yang dipilih.');
    if (selectedTotal === 0 && amount !== 0) throw new Error('Tagihan ini sudah tertutup oleh saldo TU; nominal pelunasan harus Rp0.');
    if (selectedTotal > 0 && amount <= 0) throw new Error('Jumlah pembayaran harus diisi.');
    const difference = selectedTotal - amount;
    if (difference > 0 && (difference >= 50000 || !input.discount)) {
      throw new Error(difference >= 50000
        ? 'Nominal belum cukup untuk Lunas. Gunakan TU atau tambah pembayaran.'
        : 'Centang potongan untuk menganggap selisih di bawah Rp50.000 sebagai Lunas.');
    }
  }

  let remainingMoney = amount;
  const allocated: Record<string, number> = {};
  selected.forEach((item) => {
    const used = Math.min(remainingMoney, item.remaining);
    if (used > 0) { allocated[item.id] = used; remainingMoney -= used; }
  });

  const groupId = `grp-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
  const sideList: Side[] = ['P', 'D'];
  db.withTransactionSync(() => {
    if (input.editGroupId) {
      if (input.editGroupId.startsWith('legacy-')) {
        db.runSync('DELETE FROM pembayaran WHERE id=?', [Number(input.editGroupId.slice(7))]);
      } else {
        db.runSync('DELETE FROM pembayaran WHERE grup_id=?', [input.editGroupId]);
      }
    }
    sideList.forEach((side) => {
      const sideCandidates = candidates.filter((item) => item.side === side);
      const sideSelected = selected.filter((item) => item.side === side);
      if (!sideCandidates.length) return;
      const sideAmount = sideSelected.reduce((sum, item) => sum + (allocated[item.id] || 0), 0);
      const ids = input.intent === 'Lunas' ? sideSelected.map((item) => item.id) : [];
      db.runSync(
        `INSERT INTO pembayaran(tanggal,nama,jumlah,metode,kind,niat,jenis,potongan,target_ids_json,selected_scope,grup_id)
         VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        [input.date, name, sideAmount, input.method, side, input.intent, input.intent,
          input.intent === 'Lunas' && !!input.discount ? 1 : 0,
          JSON.stringify(ids), input.intent === 'Lunas' ? 1 : 0, groupId],
      );
    });
  });
  return recalculatePerson(name);
}

export interface PersonPaymentHistoryItem {
  id: number;
  groupId: string;
  date: string;
  amount: number;
  method: 'Cash' | 'Tf';
  intent: PaymentIntent;
  discount: boolean;
  targetIds: string[];
}

export function getPersonPaymentHistory(name: string): PersonPaymentHistoryItem[] {
  const normalized = normalizePersonName(name);
  const rows = db.getAllSync<PaymentRow>(
    'SELECT * FROM pembayaran WHERE LOWER(TRIM(nama))=? ORDER BY tanggal DESC,id DESC',
    [normalized],
  );
  const groups = new Map<string, PersonPaymentHistoryItem>();
  rows.forEach((row) => {
    const groupId = row.grup_id || 'legacy-' + row.id;
    const existing = groups.get(groupId);
    const targetIds = parseArray<string>(row.target_ids_json);
    if (existing) {
      existing.amount += Number(row.jumlah) || 0;
      existing.discount = existing.discount || !!row.potongan;
      existing.targetIds = [...new Set([...existing.targetIds, ...targetIds])];
    } else {
      groups.set(groupId, {
        id: row.id, groupId, date: row.tanggal, amount: Number(row.jumlah) || 0,
        method: row.metode === 'Tf' ? 'Tf' : 'Cash',
        intent: row.niat || row.jenis || 'TU', discount: !!row.potongan,
        targetIds,
      });
    }
  });
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export function deletePersonPayment(name: string, groupId: string): AllocationResult {
  if (groupId.startsWith('legacy-')) {
    db.runSync('DELETE FROM pembayaran WHERE id=?', [Number(groupId.slice(7))]);
  } else {
    db.runSync('DELETE FROM pembayaran WHERE grup_id=?', [groupId]);
  }
  return recalculatePerson(name);
}

export function getOpenBillsForPerson(name: string, excludeGroupId?: string) {
  return recalculatePerson(name, excludeGroupId).transactions
    .filter((transaction) => !transaction.lunas &&
      (transaction.total - Number(transaction.bayar || 0) - transaction.potongan > 0 || transaction.status.startsWith('TU')))
    .map((transaction) => ({
      id: String(transaction.id),
      side: transaction.side,
      date: transaction.hari,
      description: transaction.barang || '-',
      total: transaction.total,
      paid: Number(transaction.bayar || 0),
      discount: transaction.potongan,
      remaining: Math.max(0, transaction.total - Number(transaction.bayar || 0) - transaction.potongan),
      status: transaction.status.split(' ')[0],
    }));
}
