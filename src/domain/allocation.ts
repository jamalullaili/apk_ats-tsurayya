/**
 * Native port of alokasiInti() from the production index.html.
 *
 * Important domain rules preserved:
 * - Pengecer (P) and Diluar (D) for the same normalized name share one timeline.
 * - A TU payment creates a balance lot; it does not directly close a bill.
 * - Lots are consumed oldest-first.
 * - A Lunas payment closes its selected open bills using old TU lots first,
 *   then the current payment, and only then an allowed small discount (< Rp50,000).
 * - A TU cycle remains visible until its selected bills are fully settled.
 */
export type Side = 'P' | 'D';
export type PaymentIntent = 'TU' | 'Lunas';

export interface AllocationTransaction {
  id: number | string;
  hari: string;
  side: Side;
  total: number;
  barang?: string;
}

export interface AllocationPayment {
  id: number | string;
  nama: string;
  kind: Side;
  tgl: string;
  jumlah: number;
  metode?: string;
  jenis?: PaymentIntent;
  niat?: PaymentIntent;
  potongan?: boolean;
  targetIds?: Array<number | string>;
  selectedScope?: boolean;
}

export interface PaymentAllocationDetail {
  payId: number | string;
  tgl: string;
  jumlah: number;
  metode: string;
  jenis: PaymentIntent;
}

export interface AllocatedTransaction extends AllocationTransaction {
  bayar: number | '';
  status: string;
  tanggal: string;
  alloc: number;
  lunas: boolean;
  potongan: number;
  rincianBayar: PaymentAllocationDetail[];
  lastPay: AllocationPayment | null;
  lunasPay: AllocationPayment | null;
  siklusNo: number | null;
  siklusTU: boolean;
  aktif: AllocationPayment | null;
  aktifs: AllocationPayment[];
  siklus: AllocationPayment[];
  baruSiklus: boolean;
}

export interface AllocatedPayment extends AllocationPayment {
  niat: PaymentIntent;
  jenis: PaymentIntent;
  ids: Array<number | string>;
  alokasiDetail: string[];
  grupIds: Array<number | string>;
  tutupSejak?: number;
  lepas: number[];
  siklusNos: number[];
  sisaTU: number;
}

export interface AllocationCycle {
  no: number;
  trxIds: Array<number | string>;
  hasTU: boolean;
  tuMetode: string;
}

export interface AllocationResult {
  transactions: AllocatedTransaction[];
  payments: AllocatedPayment[];
  cycles: AllocationCycle[];
}

const numeric = (value: unknown) => Number(String(value ?? '').replace(/^[PD]/, '')) || 0;
const keyId = (value: unknown) => String(value);
const dateSort = (a: string, b: string) => (a || '').localeCompare(b || '');

export function normalizePersonName(name: string | null | undefined): string {
  return (name || '').trim().toLowerCase();
}

/** Replays every bill and payment for one person, across both transaction sides. */
export function allocatePerson(
  sourceTransactions: AllocationTransaction[],
  sourcePayments: AllocationPayment[],
): AllocationResult {
  const payments: AllocatedPayment[] = sourcePayments
    .map((payment) => ({
      ...payment,
      niat: payment.niat ?? (payment.jenis === 'Lunas' ? 'Lunas' : 'TU'),
      jenis: payment.niat ?? (payment.jenis === 'Lunas' ? 'Lunas' : 'TU'),
      targetIds: [...(payment.targetIds || [])],
      ids: [],
      alokasiDetail: [],
      grupIds: [],
      tutupSejak: undefined,
      lepas: [],
      siklusNos: [],
      sisaTU: 0,
    }))
    .sort((a, b) => dateSort(a.tgl, b.tgl) || (numeric(a.id) - numeric(b.id)));

  payments.forEach((payment) => {
    if (payment.niat === 'TU') payment.targetIds = [];
  });

  const transactions: AllocatedTransaction[] = sourceTransactions
    .map((transaction): AllocatedTransaction => ({
      ...transaction,
      bayar: '' as const,
      status: 'Belum',
      tanggal: '',
      alloc: 0,
      lunas: false,
      potongan: 0,
      rincianBayar: [],
      lastPay: null,
      lunasPay: null,
      siklusNo: null,
      siklusTU: false,
      aktif: null,
      aktifs: [],
      siklus: [],
      baruSiklus: false,
    }))
    .sort((a, b) => dateSort(a.hari, b.hari) || (numeric(a.id) - numeric(b.id)));

  const lots: Array<{ payment: AllocatedPayment; remaining: number }> = [];
  const cycles: AllocationCycle[] = [];
  const created = new Set<string>();
  let active: AllocationCycle | null = null;

  const openCycle = () => {
    active = { no: cycles.length + 1, trxIds: [], hasTU: false, tuMetode: 'Cash' };
    cycles.push(active);
  };
  const remaining = (transaction: AllocatedTransaction) =>
    Math.max(0, numeric(transaction.total) - transaction.alloc);

  const includePayment = (transaction: AllocatedTransaction, payment: AllocatedPayment) => {
    if (!payment.ids.some((id) => keyId(id) === keyId(transaction.id))) {
      payment.ids.push(transaction.id);
      payment.alokasiDetail.push(
        `${transaction.hari} (${transaction.barang || (transaction.side === 'D' ? 'Diluar' : '-')})`,
      );
    }
    transaction.lastPay = payment;
  };

  const addLot = (payment: AllocatedPayment, amount: number) => {
    if (amount > 0) lots.push({ payment, remaining: amount });
  };

  const useLotsForTransaction = (transaction: AllocatedTransaction) => {
    if (transaction.siklusNo == null || transaction.lunas) return;
    let need = remaining(transaction);
    for (const lot of lots) {
      if (need <= 0) break;
      if (lot.remaining <= 0) continue;
      const used = Math.min(lot.remaining, need);
      lot.remaining -= used;
      need -= used;
      transaction.alloc += used;
      transaction.rincianBayar.push({
        payId: lot.payment.id, tgl: lot.payment.tgl, jumlah: used,
        metode: lot.payment.metode || 'Cash', jenis: lot.payment.niat,
      });
      includePayment(transaction, lot.payment);
      if (!lot.payment.siklusNos.includes(transaction.siklusNo)) {
        lot.payment.siklusNos.push(transaction.siklusNo);
      }
    }
  };

  const allocateLotsToOpenTransactions = () => {
    transactions
      .filter((transaction) => !transaction.lunas && created.has(keyId(transaction.id)))
      .forEach(useLotsForTransaction);
  };

  const events = [
    ...transactions.map((transaction) => ({ date: transaction.hari || '', type: 0 as const, transaction })),
    ...payments.map((payment) => ({ date: payment.tgl || '', type: 1 as const, payment })),
  ].sort((a, b) => dateSort(a.date, b.date) || a.type - b.type ||
    (numeric('transaction' in a ? a.transaction.id : a.payment.id) -
     numeric('transaction' in b ? b.transaction.id : b.payment.id)));

  for (const event of events) {
    if (event.type === 0) {
      const transaction = event.transaction;
      if (!active) openCycle();
      transaction.siklusNo = active!.no;
      active!.trxIds.push(transaction.id);
      created.add(keyId(transaction.id));
      useLotsForTransaction(transaction);
      continue;
    }

    const payment = event.payment;
    if (payment.niat !== 'Lunas') {
      if (!active) openCycle();
      active!.hasTU = true;
      active!.tuMetode = payment.metode || active!.tuMetode || 'Cash';
      if (!payment.siklusNos.includes(active!.no)) payment.siklusNos.push(active!.no);
      addLot(payment, numeric(payment.jumlah));
      allocateLotsToOpenTransactions();
      continue;
    }

    const hasTarget = payment.selectedScope === true || (payment.targetIds || []).length > 0;
    const pool = transactions.filter((transaction) =>
      !transaction.lunas &&
      created.has(keyId(transaction.id)) &&
      (!hasTarget || (payment.targetIds || []).some((id) => keyId(id) === keyId(transaction.id))),
    );
    if (pool.length === 0) continue;

    const need = pool.reduce((sum, transaction) => sum + remaining(transaction), 0);
    const lotBalance = lots.reduce((sum, lot) => sum + lot.remaining, 0);
    let currentMoney = numeric(payment.jumlah);
    const available = lotBalance + currentMoney;
    const discountAllowed = !!payment.potongan && (need - available) > 0 && (need - available) < 50000;

    for (const transaction of pool) {
      let transactionNeed = remaining(transaction);
      for (const lot of lots) {
        if (transactionNeed <= 0) break;
        if (lot.remaining <= 0) continue;
        const used = Math.min(lot.remaining, transactionNeed);
        lot.remaining -= used;
        transactionNeed -= used;
        transaction.alloc += used;
        transaction.rincianBayar.push({
          payId: lot.payment.id, tgl: lot.payment.tgl, jumlah: used,
          metode: lot.payment.metode || 'Cash', jenis: lot.payment.niat,
        });
        includePayment(transaction, lot.payment);
        if (active && !lot.payment.siklusNos.includes(active.no)) lot.payment.siklusNos.push(active.no);
      }
      if (transactionNeed > 0 && currentMoney > 0) {
        const used = Math.min(transactionNeed, currentMoney);
        currentMoney -= used;
        transactionNeed -= used;
        transaction.alloc += used;
        transaction.rincianBayar.push({
          payId: payment.id, tgl: payment.tgl, jumlah: used,
          metode: payment.metode || 'Cash', jenis: 'Lunas',
        });
        includePayment(transaction, payment);
        if (active && !payment.siklusNos.includes(active.no)) payment.siklusNos.push(active.no);
      }
      if (transactionNeed > 0 && discountAllowed) {
        transaction.potongan = transactionNeed;
        transactionNeed = 0;
      }
      if (transactionNeed <= 0) {
        transaction.lunas = true;
        transaction.lunasPay = payment;
        includePayment(transaction, payment);
        if (active && !payment.siklusNos.includes(active.no)) payment.siklusNos.push(active.no);
      }
    }

    if (pool.length && pool.every((transaction) => transaction.lunas)) {
      const affectedCycles = new Set(pool.map((transaction) => transaction.siklusNo).filter((n): n is number => n != null));
      cycles.forEach((cycle) => { if (affectedCycles.has(cycle.no)) cycle.hasTU = false; });
    }

    if (active && pool.every((transaction) => transaction.lunas)) {
      const stillOpenIds: Array<number | string> = active.trxIds.filter((id) =>
        !transactions.find((transaction) => keyId(transaction.id) === keyId(id))?.lunas,
      );
      if (stillOpenIds.length) {
        const next: AllocationCycle = { no: cycles.length + 1, trxIds: stillOpenIds, hasTU: false, tuMetode: 'Cash' };
        cycles.push(next);
        stillOpenIds.forEach((id) => {
          const transaction = transactions.find((item) => keyId(item.id) === keyId(id));
          if (transaction) { transaction.siklusNo = next.no; transaction.baruSiklus = true; }
        });
        active.trxIds = active.trxIds.filter((id) => !stillOpenIds.some((openId) => keyId(openId) === keyId(id)));
        active = next;
      } else {
        active = null;
      }
    }
  }

  const cycleByNo = new Map(cycles.map((cycle) => [cycle.no, cycle]));
  transactions.forEach((transaction) => {
    const cycle = transaction.siklusNo == null ? undefined : cycleByNo.get(transaction.siklusNo);
    transaction.siklusTU = !!(cycle && cycle.hasTU);
    if (transaction.lunas) {
      transaction.status = 'Lunas ' + ((transaction.lunasPay && transaction.lunasPay.metode) || 'Cash');
      transaction.tanggal = (transaction.lunasPay && transaction.lunasPay.tgl) || '';
      transaction.aktifs = [];
      transaction.aktif = null;
      transaction.siklus = payments.filter((payment) =>
        payment.ids.some((id) => keyId(id) === keyId(transaction.id)) && payment !== transaction.lunasPay,
      );
    } else if (transaction.alloc > 0 || transaction.siklusTU) {
      const reference = transaction.lastPay;
      transaction.aktif = reference;
      transaction.aktifs = payments.filter((payment) =>
        payment.niat === 'TU' && (payment.siklusNos || []).includes(transaction.siklusNo || -1),
      );
      transaction.status = 'TU ' + ((reference && reference.metode) || (cycle && cycle.tuMetode) || 'Cash');
      transaction.tanggal = reference ? reference.tgl : '';
      transaction.potongan = 0;
    } else {
      transaction.status = 'Belum';
      transaction.tanggal = '';
      transaction.potongan = 0;
    }
    transaction.bayar = transaction.alloc > 0 ? transaction.alloc : '';
  });

  payments.forEach((payment) => {
    payment.jenis = payment.niat;
    payment.sisaTU = lots.find((lot) => lot.payment === payment)?.remaining || 0;
  });

  return { transactions, payments, cycles };
}
