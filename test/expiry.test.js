'use strict';
// Minggu 13, TP12-02 (temuan uji penerimaan minggu 12): API-K04-08 saldo hangus 31 Desember (Q-04) dan saldo tahun baru 12 hari (Q-03).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer, IDS } = require('./helpers');

const RUN = '/api/v1/leave-balance-expiry-runs';
const HR_USER = '0192f1a3-4d6e-7f72-9a8b-2c3d4e5f6a7b';
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'seed', 'seed.json'), 'utf8'));
const seed2026 = seed.balances.filter((b) => b.year === 2026);
const remaining2026 = seed2026.reduce((s, b) => s + b.remainingDays, 0);
const balanceOf = (s, id, year) => s.call('GET', `/api/v1/leave-balances/${id}?year=${year}`, 'token-uji-hr');

test('TP12-02: sisa saldo 2026 hangus (EXPIRE), saldo 2027 diberikan 12 hari (GRANT), dan tercatat di audit', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const before = await balanceOf(s, IDS.nadia, 2026);
  assert.equal(before.body.remainingDays, 9);

  const run = await s.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2026-12-31' });
  assert.equal(run.status, 200, JSON.stringify(run.body));
  assert.equal(run.body.year, 2026);
  assert.equal(run.body.alreadyProcessed, false);
  assert.equal(run.body.processedEmployees, seed2026.length);
  assert.equal(run.body.expiredDaysTotal, remaining2026);
  assert.ok(run.body.executedAt);

  const after = await balanceOf(s, IDS.nadia, 2026);
  assert.equal(after.body.remainingDays, 0);
  assert.equal(after.body.usedDays, 3, 'hari yang sudah terpakai tidak berubah');
  const ledger2026 = (await s.call('GET', `/api/v1/leave-balances/${IDS.nadia}/ledger?year=2026`, 'token-uji-hr')).body.items;
  const expire = ledger2026.find((e) => e.entryType === 'EXPIRE');
  assert.equal(expire.changeDays, -9);
  assert.equal(expire.leaveRequestId, null);
  assert.equal(expire.actorUserId, null);

  const next = await balanceOf(s, IDS.nadia, 2027);
  assert.equal(next.body.eligible, true);
  assert.equal(next.body.entitlementDays, 12);
  assert.equal(next.body.remainingDays, 12);
  const ledger2027 = (await s.call('GET', `/api/v1/leave-balances/${IDS.nadia}/ledger?year=2027`, 'token-uji-hr')).body.items;
  assert.deepEqual(ledger2027.map((e) => [e.entryType, e.changeDays]), [['GRANT', 12]]);

  const audit = (await s.call('GET', '/api/v1/audit-events?action=LEAVE_BALANCE_EXPIRED', 'token-uji-hr')).body.items;
  assert.equal(audit.length, 1);
  assert.equal(audit[0].objectType, 'LEAVE_BALANCE_EXPIRY_RUN');
  assert.match(audit[0].objectId, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(audit[0].after.year, 2026);
  assert.equal(audit[0].before.remainingDaysTotal, remaining2026);
  assert.equal(audit[0].actorUserId, HR_USER);
  assert.equal(audit[0].actorRole, 'HR');
  assert.equal(audit[0].after.expiredDaysTotal, remaining2026);
  assert.equal(audit[0].requestId, run.headers.get('x-request-id'));
});

test('TP12-02: proses tahun yang sama tidak memotong atau menambah saldo dua kali (alreadyProcessed)', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const first = await s.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2026-12-31' });
  const second = await s.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2027-01-02' });
  assert.equal(second.status, 200);
  assert.equal(second.body.alreadyProcessed, true);
  assert.equal(second.body.processedEmployees, 0);
  assert.equal(second.body.expiredDaysTotal, 0);
  assert.equal(second.body.executedAt, first.body.executedAt);
  const ledger2027 = (await s.call('GET', `/api/v1/leave-balances/${IDS.nadia}/ledger?year=2027`, 'token-uji-hr')).body.items;
  assert.equal(ledger2027.length, 1, 'GRANT 2027 hanya sekali');
  assert.equal((await balanceOf(s, IDS.nadia, 2027)).body.remainingDays, 12);
  const audit = (await s.call('GET', '/api/v1/audit-events?action=LEAVE_BALANCE_EXPIRED', 'token-uji-hr')).body.items;
  assert.equal(audit.length, 1);
});

test('TP12-02: hanya HR yang boleh menjalankan; input dan tanggal sebelum 31 Desember ditolak tanpa mengubah saldo', async (t) => {
  const s = await startServer();
  t.after(s.close);
  assert.equal((await s.call('POST', RUN, null, { year: 2026, simulatedDate: '2026-12-31' })).status, 401);
  for (const token of ['token-uji-karyawan', 'token-uji-coo', 'token-uji-ceo', 'token-uji-f5']) {
    const r = await s.call('POST', RUN, token, { year: 2026, simulatedDate: '2026-12-31' });
    assert.equal(r.status, 403, token);
    assert.equal(r.body.code, 'FORBIDDEN');
  }
  for (const body of [{}, { year: '2026' }, { year: 1999 }, { year: 2026, simulatedDate: '31-12-2026' }, { year: 2026, simulatedDate: '2026-02-30' }]) {
    const r = await s.call('POST', RUN, 'token-uji-hr', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.body.code, 'VALIDATION_ERROR');
  }
  // Tanpa simulatedDate dipakai tanggal berjalan (demo 2026-10-19), yang belum 31 Desember.
  const early = await s.call('POST', RUN, 'token-uji-hr', { year: 2026 });
  assert.equal(early.status, 400);
  assert.equal((await s.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2026-12-30' })).status, 400);
  assert.equal((await balanceOf(s, IDS.nadia, 2026)).body.remainingDays, 9);
  assert.equal((await balanceOf(s, IDS.nadia, 2027)).body.eligible, false);
  const audit = (await s.call('GET', '/api/v1/audit-events?action=LEAVE_BALANCE_EXPIRED', 'token-uji-hr')).body.items;
  assert.equal(audit.length, 0);
});

test('TP12-02: hasil proses tetap ada setelah layanan dijalankan ulang, dan proses ulang tetap alreadyProcessed', async (t) => {
  const dataFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'f4-hangus-')), 'f4-cuti.db');
  const s1 = await startServer('2026-10-19', { dataFile });
  let s2 = null;
  t.after(async () => {
    await s1.close();
    if (s2) await s2.close();
    fs.rmSync(path.dirname(dataFile), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  assert.equal((await s1.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2026-12-31' })).body.alreadyProcessed, false);
  await s1.close();
  s2 = await startServer('2026-10-19', { dataFile });
  assert.equal((await balanceOf(s2, IDS.nadia, 2026)).body.remainingDays, 0);
  assert.equal((await balanceOf(s2, IDS.nadia, 2027)).body.remainingDays, 12);
  assert.equal((await s2.call('POST', RUN, 'token-uji-hr', { year: 2026, simulatedDate: '2026-12-31' })).body.alreadyProcessed, true);
});
