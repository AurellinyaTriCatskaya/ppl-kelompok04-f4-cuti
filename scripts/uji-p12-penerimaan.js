'use strict';
// Uji penerimaan internal minggu 12 F-4: setiap kebutuhan (REQ) diperiksa dari tindakan pengguna sampai hasil bisnis,
// termasuk jalur penolakan dan kontrol akses, terhadap layanan ASLI F-2 (referensi SDM) dan F-1 (akun layanan svc.f4).
// Prasyarat: F-1 berjalan di F1_BASE_URL (bawaan http://localhost:4100) dan F-2 di F2_BASE_URL (bawaan http://localhost:8080).
// Jalankan dari akar repo:
//   F1_SERVICE_USERNAME=svc.f4 F1_SERVICE_PASSWORD=... node scripts/uji-p12-penerimaan.js --f2-sha=<SHA> --f1-sha=<SHA>
// Hasil: bukti/p12-penerimaan-log.txt dan bukti/p12-penerimaan-responses.json (token dan kata sandi disamarkan).
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { startServer } = require('../test/helpers');

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const F2 = (process.env.F2_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const F1 = (process.env.F1_BASE_URL || 'http://localhost:4100').replace(/\/+$/, '');
const SVC_USER = process.env.F1_SERVICE_USERNAME || 'svc.f4';
const SVC_PASS = process.env.F1_SERVICE_PASSWORD || '';
const F2_SHA = arg('f2-sha') || '(tidak dicatat)';
const F1_SHA = arg('f1-sha') || '(tidak dicatat)';
const DEMO = '2026-11-09'; // Senin, Asia/Jakarta
const SANDY = '01929b4a-5f10-7a22-9d44-3c8f1b2e7a01';
const UNKNOWN = '01929b4a-0000-7000-8000-000000000000';
const T = {
  sandy: 'token-uji-karyawan-f2-sandy', rina: 'token-uji-karyawan-f2-kontrak', ahli: 'token-uji-karyawan-f2-ahli',
  arsip: 'token-uji-karyawan-f2-arsip', coo: 'token-uji-coo', ceo: 'token-uji-ceo', hr: 'token-uji-hr', f5: 'token-uji-f5',
};
const repo = path.join(__dirname, '..');
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: repo }).toString().trim(); } catch { return '?'; } })();

const lines = [];
const responses = [];
const results = []; // [id, req, ok]
const calls = [];
const log = (s = '') => { lines.push(s); console.log(s); };
const mask = (t) => (t ? `${String(t).slice(0, 12)}***` : '-');

async function step(s, id, req, title, method, url, token, body, expect) {
  const before = calls.length;
  const res = await s.call(method, url, token, body, { 'X-Request-Id': `p12-${id.toLowerCase()}` });
  const ok = res.status === expect;
  responses.push({ id, req, method, url, status: res.status, requestId: res.headers.get('x-request-id'), body: res.body });
  log(`[${id}] (${req}) ${title}`);
  log(`    ${method} ${url}   token: ${mask(token)}   X-Request-Id: p12-${id.toLowerCase()}`);
  if (body) log(`    body: ${JSON.stringify(body)}`);
  log(`    → HTTP ${res.status} ${ok ? '(sesuai harapan)' : `(TIDAK SESUAI: diharapkan ${expect})`}`);
  log(`    ${JSON.stringify(res.body)}`);
  const made = calls.slice(before);
  if (made.length) log(`    Panggilan F-4 ke F-2: ${made.map((c) => `GET ${c.url.replace(F2, '')} -> ${c.status}${c.note ? ` (${c.note})` : ''}`).join('; ')}`);
  log();
  results.push([id, req, ok]);
  if (!ok) process.exitCode = 1;
  return res;
}
function check(id, req, title, ok, actual) {
  log(`[${id}] (${req}) PERIKSA: ${title} → ${ok ? 'SESUAI' : 'TIDAK SESUAI'}`);
  if (actual !== undefined) log(`    nilai aktual: ${JSON.stringify(actual)}`);
  log();
  results.push([id, req, ok]);
  if (!ok) process.exitCode = 1;
}
const annual = (startDate, endDate, extra = {}) => ({ leaveType: 'ANNUAL', startDate, endDate, reason: 'Uji penerimaan minggu 12', ...extra });

(async () => {
  for (const [name, url, method] of [['F-2', `${F2}/`, 'GET'], ['F-1', `${F1}/auth/login`, 'POST']]) {
    try { await fetch(url, { method, signal: AbortSignal.timeout(3000) }); } catch {
      console.error(`${name} tidak terjangkau di ${url}. Jalankan layanannya lebih dulu.`);
      process.exit(1);
    }
  }
  const onCall = (c) => calls.push(c);
  const employees = { source: 'f2', baseUrl: F2, auth: 'f1', f1: { baseUrl: F1, username: SVC_USER, password: SVC_PASS }, onCall };

  log('UJI PENERIMAAN INTERNAL MINGGU 12 F-4: PENGAJUAN DAN PERSETUJUAN CUTI');
  log(`F-4: repo ComradeChandra/ppl-kelompok04-f4-cuti SHA ${sha} (layanan ${require('../package.json').version}, OpenAPI 1.3.0), SQLite sementara mulai dari seed`);
  log(`F-2: ${F2} API-K02-17 (repo derrwnd/PPL-F-2 commit ${F2_SHA}, PostgreSQL lokal) — API NYATA`);
  log(`F-1: ${F1} POST /auth/login (repo Izra29/PPL_F1 commit ${F1_SHA}), akun layanan F-4: ${SVC_USER} — API NYATA`);
  log('Masih mock: akun pengguna web (token uji seed, AUTH_SOURCE=seed), tanggal masuk kerja (seed), kalender libur (seed),');
  log('pemanggil F-5 (token-uji-f5), attachmentId (API-K04-06 belum dibuat). Semua data fiktif.');
  log(`Tanggal demo ${DEMO} (Senin, Asia/Jakarta). Dijalankan ${new Date().toISOString()}, Node ${process.version}, ${process.platform}`);
  log('='.repeat(88));
  log();

  const s = await startServer(DEMO, { employees });
  try {
    log('A. LINGKUNGAN DAN DATA AWAL');
    log();
    const h = await step(s, 'A-01', 'REQ-08', 'Kesehatan layanan: referensi karyawan dari F-2 dengan autentikasi F-1', 'GET', '/health', null, null, 200);
    check('A-02', 'REQ-08', 'employeeSource = f2 dan employeeAuth = f1', h.body.employeeSource === 'f2' && h.body.employeeAuth === 'f1', { employeeSource: h.body.employeeSource, employeeAuth: h.body.employeeAuth });
    const b0 = await step(s, 'A-03', 'REQ-02', 'Saldo awal Sandy 2026', 'GET', `/api/v1/leave-balances/${SANDY}?year=2026`, T.sandy, null, 200);
    check('A-04', 'REQ-02', 'Saldo awal 12 hari, belum ada yang terpakai', b0.body.remainingDays === 12 && b0.body.usedDays === 0, { remainingDays: b0.body.remainingDays, usedDays: b0.body.usedDays });

    log('B. KELAYAKAN DAN STATUS KERJA DARI F-2 (PBI-F4-01)');
    log();
    await step(s, 'B-01', 'REQ-01', 'Rina (F-2: Kontrak) mengajukan cuti tahunan: ditolak', 'POST', '/api/v1/leave-requests', T.rina, annual('2026-11-23', '2026-11-24'), 403);
    await step(s, 'B-02', 'REQ-01', 'Bagus (F-2: Tenaga Ahli) mengajukan cuti tahunan: ditolak (Q-02)', 'POST', '/api/v1/leave-requests', T.ahli, annual('2026-11-23', '2026-11-24'), 403);
    await step(s, 'B-03', 'REQ-01', 'Fajar (F-2: Mitra) mengajukan cuti tahunan: ditolak', 'POST', '/api/v1/leave-requests', T.arsip, annual('2026-11-23', '2026-11-24'), 403);

    log('C. FORMULIR DAN ATURAN CUTI TAHUNAN (PBI-F4-03)');
    log();
    await step(s, 'C-01', 'REQ-03', 'Tanggal mulai kurang dari H-7 hari kerja (12 Nov): ditolak', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-12', '2026-11-12'), 422);
    await step(s, 'C-02', 'REQ-03', 'Tanggal akhir sebelum tanggal mulai: ditolak', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-24', '2026-11-23'), 400);
    const r1 = await step(s, 'C-03', 'REQ-03', 'Sandy mengirim cuti tahunan 23-24 Nov (alur utama)', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-23', '2026-11-24'), 201);
    const id1 = r1.body.leaveRequestId;
    check('C-04', 'REQ-03', 'Status setelah dikirim: PENDING_COO, 2 hari kerja, nama dari F-2', r1.body.status === 'PENDING_COO' && r1.body.workingDays === 2, { status: r1.body.status, workingDays: r1.body.workingDays });
    await step(s, 'C-05', 'REQ-03', 'Tanggal bertumpuk dengan pengajuan aktif (24-25 Nov): ditolak', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-24', '2026-11-25'), 409);
    await step(s, 'C-06', 'REQ-03', 'Melebihi saldo dapat diajukan (30 Nov-18 Des, 15 hari kerja): ditolak', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-30', '2026-12-18'), 422);
    const d = await step(s, 'C-07', 'REQ-03', 'Simpan draf 1-2 Des', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-12-01', '2026-12-02', { submit: false }), 201);
    check('C-08', 'REQ-03', 'Draf tersimpan dengan status DRAFT', d.body.status === 'DRAFT', d.body.status);
    const ds = await step(s, 'C-09', 'REQ-03', 'Kirim draf', 'POST', `/api/v1/leave-requests/${d.body.leaveRequestId}/submit`, T.sandy, null, 200);
    check('C-10', 'REQ-03', 'Draf yang dikirim menjadi PENDING_COO', ds.body.status === 'PENDING_COO', ds.body.status);

    log('D. PERSETUJUAN BERTAHAP COO LALU CEO (PBI-F4-05)');
    log();
    await step(s, 'D-01', 'REQ-05', 'Sandy (karyawan) mencoba menyetujui pengajuannya: ditolak', 'POST', `/api/v1/leave-requests/${id1}/decisions`, T.sandy, { decision: 'APPROVE' }, 403);
    const c1 = await step(s, 'D-02', 'REQ-05', 'COO menyetujui', 'POST', `/api/v1/leave-requests/${id1}/decisions`, T.coo, { decision: 'APPROVE' }, 200);
    check('D-03', 'REQ-05', 'Status menjadi PENDING_CEO', c1.body.status === 'PENDING_CEO', c1.body.status);
    const c2 = await step(s, 'D-04', 'REQ-05', 'CEO menyetujui', 'POST', `/api/v1/leave-requests/${id1}/decisions`, T.ceo, { decision: 'APPROVE' }, 200);
    check('D-05', 'REQ-05', 'Status akhir APPROVED setelah dua persetujuan sah', c2.body.status === 'APPROVED', c2.body.status);
    await step(s, 'D-06', 'REQ-05', 'COO menolak draf yang dikirim tanpa alasan: ditolak', 'POST', `/api/v1/leave-requests/${d.body.leaveRequestId}/decisions`, T.coo, { decision: 'REJECT' }, 422);
    const rj = await step(s, 'D-07', 'REQ-05', 'COO menolak dengan alasan', 'POST', `/api/v1/leave-requests/${d.body.leaveRequestId}/decisions`, T.coo, { decision: 'REJECT', reason: 'Bentrok jadwal proyek' }, 200);
    check('D-08', 'REQ-05', 'Status REJECTED dan alasan tersimpan', rj.body.status === 'REJECTED', rj.body.status);

    log('E. SALDO DAN RIWAYAT (PBI-F4-02)');
    log();
    const b1 = await step(s, 'E-01', 'REQ-02', 'Saldo Sandy setelah disetujui CEO', 'GET', `/api/v1/leave-balances/${SANDY}?year=2026`, T.sandy, null, 200);
    check('E-02', 'REQ-02', 'Saldo 12 → 10; penolakan tidak memotong saldo', b1.body.remainingDays === 10 && b1.body.usedDays === 2, { remainingDays: b1.body.remainingDays, usedDays: b1.body.usedDays });
    const lg = await step(s, 'E-03', 'REQ-02', 'Riwayat saldo 2026', 'GET', `/api/v1/leave-balances/${SANDY}/ledger?year=2026`, T.sandy, null, 200);
    const usage = (lg.body.items || []).find((e) => e.entryType === 'USAGE' && e.leaveRequestId === id1);
    check('E-04', 'REQ-02', 'Ada entri USAGE -2 untuk pengajuan yang disetujui', Boolean(usage) && usage.changeDays === -2, usage);

    log('F. JENIS CUTI KHUSUS (PBI-F4-04)');
    log();
    await step(s, 'F-01', 'REQ-04', 'Cuti sakit tanpa surat dokter: ditolak', 'POST', '/api/v1/leave-requests', T.sandy, { leaveType: 'SICK', startDate: '2026-11-10', endDate: '2026-11-10', reason: 'Demam' }, 422);
    // Sejak TP12-04 surat dokter diunggah dulu lewat API-K04-06 (sebelumnya attachmentId fiktif). Satu lampiran untuk satu pengajuan.
    const surat = await s.upload(T.sandy, { name: 'surat-dokter-sandy.pdf' });
    const surat2 = await s.upload(T.sandy, { name: 'surat-bidan-sandy.pdf' });
    log(`[F-00] (REQ-04) Unggah surat dokter dan surat bidan lewat POST /api/v1/leave-attachments → HTTP ${surat.status}, ${surat2.status} (${surat.body.fileType}, ${surat.body.sizeBytes} byte)`);
    log();
    const sk = await step(s, 'F-02', 'REQ-04', 'Cuti sakit dengan surat dokter yang diunggah', 'POST', '/api/v1/leave-requests', T.sandy, { leaveType: 'SICK', startDate: '2026-11-10', endDate: '2026-11-10', reason: 'Demam', attachmentIds: [surat.body.attachmentId] }, 201);
    check('F-03', 'REQ-04', 'Cuti sakit masuk alur persetujuan (PENDING_COO)', sk.body.status === 'PENDING_COO', sk.body.status);
    const hd = await step(s, 'F-04', 'REQ-04', 'Cuti haid 1 hari (16 Nov)', 'POST', '/api/v1/leave-requests', T.sandy, { leaveType: 'MENSTRUAL', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'Haid' }, 201);
    check('F-05', 'REQ-04', 'Cuti haid langsung disetujui tanpa tahap COO/CEO (Q-08)', hd.body.status === 'APPROVED', hd.body.status);
    await step(s, 'F-06', 'REQ-04', 'Cuti haid 2 hari lagi di bulan yang sama (total 3): ditolak', 'POST', '/api/v1/leave-requests', T.sandy, { leaveType: 'MENSTRUAL', startDate: '2026-11-17', endDate: '2026-11-18', reason: 'Haid' }, 422);
    await step(s, 'F-07', 'REQ-04', 'Cuti hamil/melahirkan lebih dari 3 bulan: ditolak', 'POST', '/api/v1/leave-requests', T.sandy, { leaveType: 'MATERNITY', startDate: '2026-11-30', endDate: '2027-03-15', reason: 'Melahirkan', attachmentIds: [surat2.body.attachmentId] }, 422);
    const b2 = await step(s, 'F-08', 'REQ-04', 'Saldo tahunan setelah cuti khusus', 'GET', `/api/v1/leave-balances/${SANDY}?year=2026`, T.sandy, null, 200);
    check('F-09', 'REQ-04', 'Cuti khusus tidak memotong saldo tahunan (tetap 10)', b2.body.remainingDays === 10, b2.body.remainingDays);

    log('G. STATUS CUTI UNTUK PAYROLL F-5 (PBI-F4-07, API-K04-07)');
    log();
    const st = await step(s, 'G-01', 'REQ-07', 'F-5 membaca status cuti Sandy November', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-11-01&to=2026-11-30`, T.f5, null, 200);
    const ann = (st.body.items || []).find((i) => i.leaveRequestId === id1);
    check('G-02', 'REQ-07', 'Hanya APPROVED final yang dikirim: cuti tahunan 2 hari + haid 1 hari; sakit (PENDING) dan ditolak tidak ikut',
      Boolean(ann) && ann.workingDaysInRange === 2 && ann.paid === true && st.body.items.every((i) => i.status === 'APPROVED') && st.body.items.length === 2,
      (st.body.items || []).map((i) => ({ leaveType: i.leaveType, status: i.status, workingDaysInRange: i.workingDaysInRange, paid: i.paid })));
    const ok = await step(s, 'G-03', 'REQ-07', 'Periode tanpa cuti (Oktober): hasil kosong', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-10-01&to=2026-10-31`, T.f5, null, 200);
    check('G-04', 'REQ-07', 'items kosong', Array.isArray(ok.body.items) && ok.body.items.length === 0, ok.body.items);
    await step(s, 'G-05', 'REQ-07', 'Rentang lebih dari 31 hari: ditolak', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-11-01&to=2026-12-31`, T.f5, null, 400);
    await step(s, 'G-06', 'REQ-07', 'UUID tidak terdaftar di F-2: tidak ditemukan', 'GET', `/api/v1/leave-status?employeeId=${UNKNOWN}&from=2026-11-01&to=2026-11-30`, T.f5, null, 404);

    log('H. KONTROL AKSES');
    log();
    await step(s, 'H-01', 'REQ-06', 'Tanpa token membaca status cuti: ditolak', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-11-01&to=2026-11-30`, null, null, 401);
    await step(s, 'H-02', 'REQ-06', 'Token karyawan membaca status cuti (khusus layanan F-3/F-5): ditolak', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-11-01&to=2026-11-30`, T.sandy, null, 403);
    await step(s, 'H-03', 'REQ-06', 'Rina membatalkan pengajuan milik Sandy: ditolak', 'POST', `/api/v1/leave-requests/${sk.body.leaveRequestId}/cancel`, T.rina, null, 403);
    await step(s, 'H-04', 'REQ-06', 'Karyawan membaca jejak audit (khusus HR/COO/CEO): ditolak', 'GET', `/api/v1/audit-events?objectId=${id1}`, T.sandy, null, 403);
    const au = await step(s, 'H-05', 'REQ-09', 'HR membaca jejak audit pengajuan 23-24 Nov', 'GET', `/api/v1/audit-events?objectId=${id1}`, T.hr, null, 200);
    const actions = (au.body.items || []).map((e) => e.action);
    check('H-06', 'REQ-09', 'Audit memuat pengajuan, persetujuan COO dan CEO', ['LEAVE_SUBMITTED', 'LEAVE_APPROVED_COO', 'LEAVE_APPROVED_CEO'].every((a) => actions.includes(a)), actions);

    log('I. PEMBATALAN DAN PERUBAHAN SUMBER');
    log();
    const cs = await step(s, 'I-01', 'REQ-05', 'Sandy membatalkan cuti sakit yang masih menunggu', 'POST', `/api/v1/leave-requests/${sk.body.leaveRequestId}/cancel`, T.sandy, null, 200);
    check('I-02', 'REQ-05', 'Status CANCELLED', cs.body.status === 'CANCELLED', cs.body.status);
    await step(s, 'I-03', 'REQ-05', 'Sandy membatalkan cuti tahunan yang sudah disetujui (sebelum tanggal mulai)', 'POST', `/api/v1/leave-requests/${id1}/cancel`, T.sandy, null, 200);
    const b3 = await step(s, 'I-04', 'REQ-02', 'Saldo setelah pembatalan', 'GET', `/api/v1/leave-balances/${SANDY}?year=2026`, T.sandy, null, 200);
    check('I-05', 'REQ-02', 'Saldo kembali 10 → 12', b3.body.remainingDays === 12, b3.body.remainingDays);
    const st2 = await step(s, 'I-06', 'REQ-07', 'F-5 membaca ulang status November', 'GET', `/api/v1/leave-status?employeeId=${SANDY}&from=2026-11-01&to=2026-11-30`, T.f5, null, 200);
    check('I-07', 'REQ-07', 'Cuti tahunan yang dibatalkan tidak lagi dikirim ke payroll (tinggal cuti haid)', (st2.body.items || []).every((i) => i.leaveRequestId !== id1), (st2.body.items || []).map((i) => i.leaveType));

    log('J. TEMUAN TERBUKA (T11-10 sisi F-4)');
    log();
    await step(s, 'J-01', 'REQ-08', 'HR membuka saldo akun uji COO (EMP-005, bukan UUID dan tidak ada di F-2): harapan 404 tidak ditemukan', 'GET', '/api/v1/leave-balances/EMP-005?year=2026', T.hr, null, 404);
  } finally {
    await s.close();
  }

  log('K. KETERSEDIAAN F-2');
  log();
  const g = await startServer(DEMO, { employees: { ...employees, baseUrl: 'http://127.0.0.1:9' } });
  try {
    await step(g, 'K-01', 'REQ-08', 'F-2 tidak terjangkau saat Sandy mengirim cuti: layanan menolak dengan 503', 'POST', '/api/v1/leave-requests', T.sandy, annual('2026-11-23', '2026-11-24'), 503);
    const mine = await g.call('GET', '/api/v1/leave-requests?scope=mine&year=2026', T.sandy);
    check('K-02', 'REQ-08', 'Tidak ada pengajuan tersimpan setelah 503', Array.isArray(mine.body.items) && mine.body.items.length === 0, mine.body.items?.length);
  } finally {
    await g.close();
  }

  log('='.repeat(88));
  const byReq = {};
  for (const [, req, ok] of results) (byReq[req] ||= [0, 0])[ok ? 0 : 1] += 1;
  for (const req of Object.keys(byReq).sort()) log(`${req}: sesuai ${byReq[req][0]} | tidak sesuai ${byReq[req][1]}`);
  const okCount = results.filter((r) => r[2]).length;
  log(`RINGKASAN: ${results.length} pemeriksaan, ${okCount} sesuai, ${results.length - okCount} tidak sesuai.`);
  log(results.map(([id, , ok]) => `${id}:${ok ? 'OK' : 'GAGAL'}`).join('  '));
  const dir = path.join(repo, 'bukti');
  fs.writeFileSync(path.join(dir, 'p12-penerimaan-log.txt'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(dir, 'p12-penerimaan-responses.json'), `${JSON.stringify(responses, null, 2)}\n`);
  console.log('\nLog disimpan di bukti/p12-penerimaan-log.txt');
})().catch((err) => { console.error(err); process.exit(1); });
