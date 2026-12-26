'use strict';
// Uji demo end-to-end minggu 13 F-4 TANPA akun uji: pengguna masuk lewat layanan identitas ASLI F-1 (AUTH_SOURCE=f1),
// data karyawan dari layanan ASLI F-2, lalu status cuti dibaca F-5. Alur 1 materi minggu 13 (SDM sampai payroll).
// Akun: dwi.saputra (karyawan, ada di F-1 dan F-2), yuril.salsabila (COO), ceo.uji (CEO). Sandy dan Rina belum punya
// akun F-1, dan F-1 belum punya peran HR, jadi keduanya tidak dipakai di sini.
// Prasyarat: F-1 di F1_BASE_URL (bawaan http://localhost:4100), F-2 di F2_BASE_URL (bawaan http://localhost:8080),
// JWT_SECRET F-1 sama dengan F1_JWT_SECRET. Jalankan dari akar repo:
//   node scripts/uji-p13-tanpa-mock.js --f2-sha=<SHA> --f1-sha=<SHA>
// Hasil: bukti/p13-tanpa-mock-log.txt dan bukti/p13-tanpa-mock-responses.json (token dan kata sandi disamarkan).
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { startServer, SAMPLE_PDF } = require('../test/helpers');

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const F2 = (process.env.F2_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const F1 = (process.env.F1_BASE_URL || 'http://localhost:4100').replace(/\/+$/, '');
const SECRET = process.env.F1_JWT_SECRET || 'ganti-dengan-rahasia-acak-minimal-32-karakter';
const PASS = process.env.F1_DEMO_PASSWORD || 'Password123!'; // kata sandi demo seed F-1 (demo/local-server.js)
const SVC_USER = process.env.F1_SERVICE_USERNAME || 'svc.f4';
const SVC_PASS = process.env.F1_SERVICE_PASSWORD || PASS;
const F2_SHA = arg('f2-sha') || '(tidak dicatat)';
const F1_SHA = arg('f1-sha') || '(tidak dicatat)';
const DEMO = '2026-11-09'; // Senin, Asia/Jakarta
const DWI = '01929b4a-5f10-7a22-9d44-3c8f1b2e7a92';
const F5 = 'token-uji-f5'; // token layanan F-5: F-1 belum menerbitkan token antarlayanan
const repo = path.join(__dirname, '..');
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: repo }).toString().trim(); } catch { return '?'; } })();

const lines = [];
const responses = [];
const results = [];
const calls = [];
const log = (s = '') => { lines.push(s); console.log(s); };
const mask = (t) => (t ? `${String(t).slice(0, 12)}***` : '-');

function record(id, title, method, url, token, body, res, expect) {
  const ok = res.status === expect;
  responses.push({ id, method, url, status: res.status, requestId: res.headers?.get?.('x-request-id') ?? null, body: res.body });
  log(`[${id}] ${title}`);
  log(`    ${method} ${url}   token: ${mask(token)}`);
  if (body) log(`    body: ${JSON.stringify(body)}`);
  log(`    → HTTP ${res.status} ${ok ? '(sesuai harapan)' : `(TIDAK SESUAI: diharapkan ${expect})`}`);
  log(`    ${JSON.stringify(res.body)}`);
  log();
  results.push([id, ok]);
  if (!ok) process.exitCode = 1;
  return res;
}
async function step(s, id, title, method, url, token, body, expect) {
  const before = calls.length;
  const res = await s.call(method, url, token, body, { 'X-Request-Id': `p13-${id.toLowerCase()}` });
  record(id, title, method, url, token, body, res, expect);
  const made = calls.slice(before);
  if (made.length) {
    lines.splice(lines.length - 1, 0, `    Panggilan F-4 ke F-2: ${made.map((c) => `GET ${c.url.replace(F2, '')} -> ${c.status}`).join('; ')}`);
  }
  return res;
}
function check(id, title, ok, actual) {
  log(`[${id}] PERIKSA: ${title} → ${ok ? 'SESUAI' : 'TIDAK SESUAI'}`);
  if (actual !== undefined) log(`    nilai aktual: ${JSON.stringify(actual)}`);
  log();
  results.push([id, ok]);
  if (!ok) process.exitCode = 1;
}
async function login(id, username) {
  const res = await fetch(`${F1}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emailOrUsername: username, password: PASS }) });
  const body = await res.json();
  record(id, `Login F-1 ${username}`, 'POST', `${F1}/auth/login`, null, { emailOrUsername: username, password: '***' },
    { status: res.status, headers: res.headers, body: { ...body, accessToken: mask(body.accessToken) } }, 200);
  return body.accessToken;
}
const annual = (startDate, endDate) => ({ leaveType: 'ANNUAL', startDate, endDate, reason: 'Uji demo tanpa mock minggu 13' });

(async () => {
  for (const [name, url, method] of [['F-2', `${F2}/`, 'GET'], ['F-1', `${F1}/auth/login`, 'POST']]) {
    try { await fetch(url, { method, signal: AbortSignal.timeout(3000) }); } catch {
      console.error(`${name} tidak terjangkau di ${url}. Jalankan layanannya lebih dulu.`);
      process.exit(1);
    }
  }
  const employees = { source: 'f2', baseUrl: F2, auth: 'f1', f1: { baseUrl: F1, username: SVC_USER, password: SVC_PASS }, onCall: (c) => calls.push(c) };
  const auth = { source: 'f1', baseUrl: F1, jwtSecret: SECRET };

  log('UJI DEMO END-TO-END MINGGU 13 F-4: TANPA AKUN UJI (LOGIN F-1, DATA F-2, STATUS KE F-5)');
  log(`F-4: repo AurellinyaTriCatskaya/ppl-kelompok04-f4-cuti SHA ${sha} (layanan ${require('../package.json').version}), AUTH_SOURCE=f1, EMPLOYEE_SOURCE=f2`);
  log(`F-1: ${F1} (repo Izra29/PPL_F1 commit ${F1_SHA}) — login pengguna dan akun layanan ${SVC_USER}, API NYATA`);
  log(`F-2: ${F2} API-K02-17 (repo derrwnd/PPL-F-2 commit ${F2_SHA}, PostgreSQL lokal) — API NYATA`);
  log('Masih bergantung data F-4: tanggal masuk kerja dan saldo awal (F-2 belum menyediakan), kalender libur (F-3 belum ada).');
  log(`Pemanggil F-5 memakai token layanan ${F5} (F-1 belum menerbitkan token antarlayanan). Semua data fiktif.`);
  log(`Tanggal demo ${DEMO} (Senin, Asia/Jakarta). Dijalankan ${new Date().toISOString()}, Node ${process.version}, ${process.platform}`);
  log('='.repeat(88));
  log();

  log('A. LOGIN KE LAYANAN IDENTITAS F-1');
  log();
  const dwi = await login('A-01', 'dwi.saputra');
  const coo = await login('A-02', 'yuril.salsabila');
  const ceo = await login('A-03', 'ceo.uji');

  const s = await startServer(DEMO, { employees, auth });
  try {
    log('B. LAYANAN F-4 MEMAKAI TOKEN F-1');
    log();
    const h = await step(s, 'B-01', 'Kesehatan layanan', 'GET', '/health', null, null, 200);
    check('B-02', 'authSource = f1, employeeSource = f2, employeeAuth = f1', h.body.authSource === 'f1' && h.body.employeeSource === 'f2' && h.body.employeeAuth === 'f1',
      { authSource: h.body.authSource, employeeSource: h.body.employeeSource, employeeAuth: h.body.employeeAuth });
    await step(s, 'B-03', 'Token uji seed tidak berlaku lagi (bukan dari F-1)', 'GET', '/api/v1/leave-requests?scope=mine', 'token-uji-karyawan', null, 401);
    await step(s, 'B-04', 'Karyawan (Dwi) tidak boleh membuka antrean persetujuan', 'GET', '/api/v1/leave-requests?scope=approval', dwi, null, 403);
    await step(s, 'B-05', 'COO dari F-1 (Yuril) boleh membuka antrean persetujuan', 'GET', '/api/v1/leave-requests?scope=approval', coo, null, 200);

    log('C. KARYAWAN MENGAJUKAN CUTI (DATA DARI F-2)');
    log();
    const b0 = await step(s, 'C-01', 'Saldo awal Dwi 2026', 'GET', `/api/v1/leave-balances/${DWI}?year=2026`, dwi, null, 200);
    check('C-02', 'Saldo awal 12 hari', b0.body.remainingDays === 12, b0.body.remainingDays);
    const r1 = await step(s, 'C-03', 'Dwi mengirim cuti tahunan 23-24 Nov', 'POST', '/api/v1/leave-requests', dwi, annual('2026-11-23', '2026-11-24'), 201);
    const det = await step(s, 'C-04', 'Detail pengajuan (nama pemohon diambil dari F-2)', 'GET', `/api/v1/leave-requests/${r1.body.leaveRequestId}`, dwi, null, 200);
    check('C-04b', 'Status PENDING_COO, 2 hari kerja, nama Dwi Saputra dari F-2', r1.body.status === 'PENDING_COO' && r1.body.workingDays === 2 && det.body.employeeName === 'Dwi Saputra',
      { status: r1.body.status, workingDays: r1.body.workingDays, employeeName: det.body.employeeName });
    const up = await s.upload(dwi, { name: 'surat-dokter-dwi.pdf', bytes: SAMPLE_PDF });
    record('C-05', 'Dwi mengunggah surat dokter (API-K04-06)', 'POST', '/api/v1/leave-attachments', dwi, null, up, 201);
    const sk = await step(s, 'C-06', 'Dwi mengirim cuti sakit 12 Nov dengan surat dokter', 'POST', '/api/v1/leave-requests', dwi,
      { leaveType: 'SICK', startDate: '2026-11-12', endDate: '2026-11-12', reason: 'Demam', attachmentIds: [up.body.attachmentId] }, 201);

    log('D. PERSETUJUAN COO DAN CEO (AKUN F-1)');
    log();
    const open = async (token) => {
      const res = await fetch(`${s.base}/api/v1/leave-attachments/${up.body.attachmentId}`, { headers: { Authorization: `Bearer ${token}` } });
      return { status: res.status, headers: res.headers, body: res.ok ? { contentType: res.headers.get('content-type'), bytes: (await res.arrayBuffer()).byteLength } : await res.json() };
    };
    record('D-01', 'COO membuka surat dokter cuti sakit yang menunggu keputusannya', 'GET', `/api/v1/leave-attachments/${up.body.attachmentId}`, coo, null, await open(coo), 200);
    record('D-02', 'CEO belum boleh membuka surat dokter (bukan tahapnya)', 'GET', `/api/v1/leave-attachments/${up.body.attachmentId}`, ceo, null, await open(ceo), 403);
    await step(s, 'D-03', 'Dwi mencoba menyetujui pengajuannya sendiri: ditolak', 'POST', `/api/v1/leave-requests/${r1.body.leaveRequestId}/decisions`, dwi, { decision: 'APPROVE' }, 403);
    const c1 = await step(s, 'D-04', 'COO (Yuril) menyetujui cuti tahunan Dwi', 'POST', `/api/v1/leave-requests/${r1.body.leaveRequestId}/decisions`, coo, { decision: 'APPROVE' }, 200);
    check('D-05', 'Status PENDING_CEO', c1.body.status === 'PENDING_CEO', c1.body.status);
    const c2 = await step(s, 'D-06', 'CEO (CEO Uji) menyetujui', 'POST', `/api/v1/leave-requests/${r1.body.leaveRequestId}/decisions`, ceo, { decision: 'APPROVE' }, 200);
    check('D-07', 'Status APPROVED', c2.body.status === 'APPROVED', c2.body.status);
    const b1 = await step(s, 'D-08', 'Saldo Dwi setelah disetujui', 'GET', `/api/v1/leave-balances/${DWI}?year=2026`, dwi, null, 200);
    check('D-09', 'Saldo berkurang 12 → 10 setelah CEO menyetujui', b1.body.remainingDays === 10, b1.body.remainingDays);
    await step(s, 'D-10', 'COO menyetujui cuti sakit Dwi', 'POST', `/api/v1/leave-requests/${sk.body.leaveRequestId}/decisions`, coo, { decision: 'APPROVE' }, 200);
    await step(s, 'D-11', 'CEO menyetujui cuti sakit Dwi', 'POST', `/api/v1/leave-requests/${sk.body.leaveRequestId}/decisions`, ceo, { decision: 'APPROVE' }, 200);

    log('E. STATUS CUTI UNTUK PAYROLL F-5');
    log();
    const st = await step(s, 'E-01', 'F-5 membaca status cuti Dwi November (employeeId F-2)', 'GET', `/api/v1/leave-status?employeeId=${DWI}&from=2026-11-01&to=2026-11-30`, F5, null, 200);
    const items = st.body.items || [];
    check('E-02', 'Dua cuti APPROVED terbaca: tahunan 2 hari (dibayar) dan sakit 1 hari (dibayar)',
      items.length === 2 && items.every((i) => i.status === 'APPROVED' && i.paid === true),
      items.map((i) => ({ leaveType: i.leaveType, workingDays: i.workingDays, paid: i.paid, status: i.status })));

    log('F. JEJAK AUDIT MEMAKAI AKUN F-1');
    log();
    const au = await s.call('GET', `/api/v1/audit-events?objectId=${r1.body.leaveRequestId}`, ceo);
    record('F-01', 'Audit pengajuan cuti tahunan Dwi (dibaca CEO)', 'GET', `/api/v1/audit-events?objectId=${r1.body.leaveRequestId}`, ceo, null, au, 200);
    const actors = (au.body.items || []).map((e) => `${e.action}:${e.actorRole}`);
    check('F-02', 'Pelaku tercatat dengan peran dari F-1 (EMPLOYEE, COO, CEO)',
      ['LEAVE_SUBMITTED:EMPLOYEE', 'LEAVE_APPROVED_COO:COO', 'LEAVE_APPROVED_CEO:CEO'].every((x) => actors.includes(x)), actors);

    log('G. UJI ULANG TP12-01 (BUG-01): ID BUKAN UUID KE F-2');
    log();
    await step(s, 'G-01', 'F-5 membaca status EMP-005 (bukan UUID; F-2 membalas 400): harapan 404, sebelum perbaikan 503', 'GET', '/api/v1/leave-status?employeeId=EMP-005&from=2026-11-01&to=2026-11-30', F5, null, 404);
    await step(s, 'G-02', 'F-5 membaca status UUID yang tidak terdaftar di F-2: tetap 404', 'GET', '/api/v1/leave-status?employeeId=01929b4a-0000-7000-8000-000000000000&from=2026-11-01&to=2026-11-30', F5, null, 404);
  } finally {
    await s.close();
  }

  log('='.repeat(88));
  const okCount = results.filter((r) => r[1]).length;
  log(`RINGKASAN: ${results.length} pemeriksaan, ${okCount} sesuai, ${results.length - okCount} tidak sesuai.`);
  log(results.map(([id, ok]) => `${id}:${ok ? 'OK' : 'GAGAL'}`).join('  '));
  const dir = path.join(repo, 'bukti');
  fs.writeFileSync(path.join(dir, 'p13-tanpa-mock-log.txt'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(dir, 'p13-tanpa-mock-responses.json'), `${JSON.stringify(responses, null, 2)}\n`);
  console.log('\nLog disimpan di bukti/p13-tanpa-mock-log.txt');
})().catch((err) => { console.error(err); process.exit(1); });
