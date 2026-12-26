'use strict';
const http = require('node:http');
const path = require('node:path');
const { createApp } = require('../src/app');

const SEED = path.join(__dirname, '..', 'seed', 'seed.json');
const IDS = {
  nadia: 'EMP-001',
  raka: 'EMP-002',
  sinta: 'EMP-003',
  nadiaApproved: '0192f1b0-1d2e-7f30-8a4b-5c6d7e8f9a0b',
  nadiaPending: '0192f1b2-3c4d-7e5f-9a6b-7c8d9e0f1a2b',
};

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');

// Menjalankan layanan baru dari seed untuk setiap pemanggilan, dengan tanggal demo yang dikunci.
async function startServer(demoToday = '2026-10-19', options = {}) {
  const app = createApp(SEED, { demoToday, ...options });
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(method, p, token, body, headers = {}) {
    const res = await fetch(base + p, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json(), headers: res.headers };
  }
  // Mengunggah lampiran lewat API-K04-06 (multipart/form-data). Bawaan: PDF kecil yang sah.
  async function upload(token, { name = 'surat-dokter.pdf', type = 'application/pdf', bytes = SAMPLE_PDF } = {}) {
    const form = new FormData();
    form.append('file', new Blob([bytes], { type }), name);
    const res = await fetch(`${base}/api/v1/leave-attachments`, {
      method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
    });
    return { status: res.status, body: await res.json(), headers: res.headers };
  }
  // Menutup server HTTP (termasuk koneksi keep-alive) lalu basis data, agar berkas SQLite sementara bisa dihapus di Windows.
  let closing = null;
  const close = () => {
    if (!closing) {
      closing = new Promise((r) => {
        server.close(r);
        server.closeAllConnections();
      }).then(() => app.close());
    }
    return closing;
  };
  return { server, base, call, upload, close };
}

module.exports = { startServer, IDS, SAMPLE_PDF };
