const assert = require('node:assert/strict');
const { allocatePerson } = require('../.test-dist/allocation.js');

function transaction(id, hari, side, total) {
  return { id, hari, side, total, barang: side === 'P' ? 'Rawit' : 'Pembelian luar' };
}
function payment(id, tgl, jumlah, niat, targetIds = [], potongan = false) {
  return {
    id, nama: 'Pembeli A', kind: 'P', tgl, jumlah, metode: 'Cash',
    niat, jenis: niat, targetIds, selectedScope: niat === 'Lunas', potongan,
  };
}
function byId(result, id) {
  return result.transactions.find((item) => String(item.id) === String(id));
}

// TU is a shared balance and is consumed by the oldest open bills first.
{
  const result = allocatePerson([
    transaction('P1', '2026-01-01', 'P', 200000),
    transaction('P2', '2026-01-02', 'P', 250000),
  ], [payment(1, '2026-01-03', 300000, 'TU')]);
  assert.equal(byId(result, 'P1').alloc, 200000);
  assert.equal(byId(result, 'P2').alloc, 100000);
  assert.equal(byId(result, 'P1').status, 'TU Cash');
  assert.equal(byId(result, 'P2').status, 'TU Cash');
  assert.equal(250000 - byId(result, 'P2').alloc, 150000);
}

// Pengecer and Diluar for one person share the same TU lot and chronology.
{
  const result = allocatePerson([
    transaction('P1', '2026-02-01', 'P', 100000),
    transaction('D1', '2026-02-02', 'D', 100000),
  ], [payment(2, '2026-02-03', 150000, 'TU')]);
  assert.equal(byId(result, 'P1').alloc, 100000);
  assert.equal(byId(result, 'D1').alloc, 50000);
  assert.equal(byId(result, 'P1').status, 'TU Cash');
  assert.equal(byId(result, 'D1').status, 'TU Cash');
}

// A zero-cash Lunas action can close a bill already covered by TU;
// an unselected bill remains open in a fresh cycle.
{
  const result = allocatePerson([
    transaction('P1', '2026-03-01', 'P', 100000),
    transaction('P2', '2026-03-02', 'P', 100000),
  ], [
    payment(3, '2026-03-03', 100000, 'TU'),
    payment(4, '2026-03-04', 0, 'Lunas', ['P1']),
  ]);
  assert.equal(byId(result, 'P1').status, 'Lunas Cash');
  assert.equal(byId(result, 'P2').status, 'Belum');
  assert.equal(byId(result, 'P2').baruSiklus, true);
}

// A discount under Rp50,000 is accepted only when explicitly enabled.
{
  const result = allocatePerson(
    [transaction('P1', '2026-04-01', 'P', 100000)],
    [payment(5, '2026-04-02', 60000, 'Lunas', ['P1'], true)],
  );
  assert.equal(byId(result, 'P1').lunas, true);
  assert.equal(byId(result, 'P1').potongan, 40000);
}

// Rp50,000 is not a valid discount threshold: the transaction remains open.
{
  const result = allocatePerson(
    [transaction('P1', '2026-05-01', 'P', 100000)],
    [payment(6, '2026-05-02', 50000, 'Lunas', ['P1'], true)],
  );
  assert.equal(byId(result, 'P1').lunas, false);
  assert.equal(byId(result, 'P1').status, 'TU Cash');
  assert.equal(byId(result, 'P1').alloc, 50000);
}

console.log('Allocation tests passed (5 scenarios).');
