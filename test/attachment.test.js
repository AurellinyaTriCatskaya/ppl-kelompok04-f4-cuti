'use strict';
// Minggu 13, TP12-04 (temuan uji penerimaan minggu 12): API-K04-06 unggah dan buka lampiran (surat dokter), kepemilikan dan hak akses (Q-13).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer, SAMPLE_PDF } = require('./helpers');

const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);
const EXE = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64, 0)]);
const SEED_ATTACHMENT = '0192f1e6-5a71-7c80-8d9e-1f2a3b4c5d6e'; // surat dokter contoh milik EMP-003 (Sinta)
const sick = (attachmentIds, startDate = '2026-10-15', endDate = startDate) => ({ leaveType: 'SICK', startDate, endDate, reason: 'Demam', attachmentIds });
const open = (s, id, token) => fetch(`${s.base}/api/v1/leave-attachments/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test('TP12-04: unggah PDF → 201 sesuai kontrak, berkas dapat dibuka pemilik dengan isi yang sama, nama tampil di detail', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const up = await s.upload('token-uji-karyawan', { name: 'surat dokter.pdf' });
  assert.equal(up.status, 201, JSON.stringify(up.body));
  assert.match(up.body.attachmentId, UUID7);
  assert.equal(up.body.fileName, 'surat dokter.pdf');
  assert.equal(up.body.fileType, 'application/pdf');
  assert.equal(up.body.sizeBytes, SAMPLE_PDF.length);
  assert.ok(up.body.uploadedAt);

  const res = await open(s, up.body.attachmentId, 'token-uji-karyawan');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.ok(res.headers.get('x-request-id'));
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), SAMPLE_PDF);

  const created = await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([up.body.attachmentId]));
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const detail = await s.call('GET', `/api/v1/leave-requests/${created.body.leaveRequestId}`, 'token-uji-karyawan');
  assert.deepEqual(detail.body.attachments, [{ attachmentId: up.body.attachmentId, fileName: 'surat dokter.pdf' }]);
});

test('TP12-04: jenis dicek dari isi berkas; JPG dan PNG diterima, .exe atau PDF palsu ditolak 422, lebih dari 2 MB ditolak 422', async (t) => {
  const s = await startServer();
  t.after(s.close);
  assert.equal((await s.upload('token-uji-karyawan', { name: 'a.png', type: 'image/png', bytes: PNG })).body.fileType, 'image/png');
  assert.equal((await s.upload('token-uji-karyawan', { name: 'a.jpg', type: 'image/jpeg', bytes: JPG })).body.fileType, 'image/jpeg');
  for (const [name, type, bytes] of [['virus.exe', 'application/octet-stream', EXE], ['palsu.pdf', 'application/pdf', EXE], ['catatan.txt', 'text/plain', Buffer.from('halo')]]) {
    const r = await s.upload('token-uji-karyawan', { name, type, bytes });
    assert.equal(r.status, 422, name);
    assert.equal(r.body.code, 'ATTACHMENT_TYPE_NOT_ALLOWED', name);
  }
  const exact = Buffer.concat([SAMPLE_PDF, Buffer.alloc(2097152 - SAMPLE_PDF.length, 0x20)]);
  assert.equal((await s.upload('token-uji-karyawan', { bytes: exact })).status, 201, 'tepat 2 MB diterima');
  const big = await s.upload('token-uji-karyawan', { bytes: Buffer.concat([exact, Buffer.from(' ')]) });
  assert.equal(big.status, 422);
  assert.equal(big.body.code, 'ATTACHMENT_TOO_LARGE');
  const huge = await s.upload('token-uji-karyawan', { bytes: Buffer.alloc(5 * 1024 * 1024, 0x25) });
  assert.equal(huge.status, 422);
  assert.equal(huge.body.code, 'ATTACHMENT_TOO_LARGE');
});

test('TP12-04: berkas kosong, tanpa field file, atau bukan multipart → 400; tanpa token 401; akun layanan 403', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const empty = await s.upload('token-uji-karyawan', { bytes: Buffer.alloc(0) });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.code, 'VALIDATION_ERROR');
  const form = new FormData();
  form.append('catatan', 'tanpa berkas');
  const noFile = await fetch(`${s.base}/api/v1/leave-attachments`, { method: 'POST', headers: { Authorization: 'Bearer token-uji-karyawan' }, body: form });
  assert.equal(noFile.status, 400);
  const json = await s.call('POST', '/api/v1/leave-attachments', 'token-uji-karyawan', { file: 'bukan berkas' });
  assert.equal(json.status, 400);
  assert.equal((await s.upload(null)).status, 401);
  const svc = await s.upload('token-uji-f5');
  assert.equal(svc.status, 403);
  assert.equal(svc.body.code, 'FORBIDDEN');
});

test('TP12-04: pengajuan hanya boleh memakai lampiran milik sendiri yang benar-benar diunggah dan belum dipakai', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const fake = await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick(['0192f1e0-1111-7222-8333-444455556666']));
  assert.equal(fake.status, 400);
  assert.equal(fake.body.code, 'VALIDATION_ERROR');
  const milikSinta = await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([SEED_ATTACHMENT]));
  assert.equal(milikSinta.status, 400, 'lampiran karyawan lain tidak boleh dipakai');
  const own = (await s.upload('token-uji-karyawan')).body.attachmentId;
  assert.equal((await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([own, own]))).status, 400, 'ID ganda');
  assert.equal((await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([own]))).status, 201);
  const reuse = await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([own], '2026-10-19'));
  assert.equal(reuse.status, 400, 'lampiran yang sudah dipakai pengajuan lain');
  const list = await s.call('GET', '/api/v1/leave-requests?scope=mine', 'token-uji-karyawan');
  assert.equal(list.body.items.filter((r) => r.leaveType === 'SICK').length, 1, 'penolakan tidak menyimpan pengajuan');
});

test('TP12-04: hak buka lampiran: pemilik dan HR boleh, COO hanya pada tahapnya, CEO dan karyawan lain 403, ID tidak dikenal 404; tercatat di audit', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const id = (await s.upload('token-uji-karyawan')).body.attachmentId;
  // Belum ditautkan ke pengajuan: hanya pemilik dan HR.
  assert.equal((await open(s, id, 'token-uji-coo')).status, 403);
  await s.call('POST', '/api/v1/leave-requests', 'token-uji-karyawan', sick([id]));
  assert.equal((await open(s, id, 'token-uji-karyawan')).status, 200);
  assert.equal((await open(s, id, 'token-uji-hr')).status, 200);
  assert.equal((await open(s, id, 'token-uji-coo')).status, 200, 'pengajuan PENDING_COO');
  assert.equal((await open(s, id, 'token-uji-ceo')).status, 403, 'belum tahap CEO');
  assert.equal((await open(s, id, 'token-uji-karyawan-2')).status, 403);
  assert.equal((await open(s, id, 'token-uji-f5')).status, 403);
  assert.equal((await open(s, id)).status, 401);
  const unknown = await open(s, '0192f1e0-1111-7222-8333-444455556666', 'token-uji-hr');
  assert.equal(unknown.status, 404);
  assert.equal((await unknown.json()).code, 'ATTACHMENT_NOT_FOUND');
  assert.equal((await open(s, 'bukan-uuid', 'token-uji-hr')).status, 404);

  const audit = (await s.call('GET', `/api/v1/audit-events?objectId=${id}`, 'token-uji-hr')).body.items;
  assert.deepEqual(audit.map((e) => e.action).sort(), ['LEAVE_ATTACHMENT_OPENED', 'LEAVE_ATTACHMENT_OPENED', 'LEAVE_ATTACHMENT_OPENED', 'LEAVE_ATTACHMENT_UPLOADED']);
  assert.ok(audit.every((e) => e.objectType === 'LEAVE_ATTACHMENT'));
});

test('TP12-04: surat dokter contoh di seed dapat dibuka HR dan tampil di detail cuti sakit Sinta', async (t) => {
  const s = await startServer();
  t.after(s.close);
  const res = await open(s, SEED_ATTACHMENT, 'token-uji-hr');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  const detail = await s.call('GET', '/api/v1/leave-requests/0192f1b3-4d5e-7f60-8b7c-8d9e0f1a2b3c', 'token-uji-hr');
  assert.equal(detail.body.attachments[0].fileName, 'surat-dokter-contoh.pdf');
});

test('TP12-04: lampiran tetap ada setelah layanan dijalankan ulang; bila audit gagal, unggahan dibatalkan', async (t) => {
  const dataFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'f4-lampiran-')), 'f4-cuti.db');
  let fail = false;
  const s1 = await startServer('2026-10-19', { dataFile, simulateAuditFailure: () => fail });
  let s2 = null;
  t.after(async () => {
    await s1.close();
    if (s2) await s2.close();
    fs.rmSync(path.dirname(dataFile), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const id = (await s1.upload('token-uji-karyawan')).body.attachmentId;
  fail = true;
  const failed = await s1.upload('token-uji-karyawan', { name: 'gagal.pdf' });
  assert.equal(failed.status, 500);
  assert.equal(failed.body.code, 'AUDIT_WRITE_FAILED');
  fail = false;
  await s1.close();
  s2 = await startServer('2026-10-19', { dataFile });
  const res = await open(s2, id, 'token-uji-karyawan');
  assert.equal(res.status, 200);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), SAMPLE_PDF);
  const audit = (await s2.call('GET', '/api/v1/audit-events?action=LEAVE_ATTACHMENT_UPLOADED', 'token-uji-hr')).body.items;
  assert.equal(audit.length, 1, 'unggahan yang gagal tidak tersimpan');
});
