# Riwayat perubahan kontrak API F-4

Kontrak: `openapi/openapi.yaml`. Versi 1.0.0 dibekukan untuk asesmen tengah semester; setiap perubahan
setelah versi ini dicatat di berkas ini beserta alasan dan pihak yang menyetujui.

## Belum dirilis, demo tanpa akun uji: login Kelompok 1 di web (minggu 13)

Tanpa perubahan kontrak API F-4. Layanan sudah mendukung `AUTH_SOURCE=f1` sejak minggu 9; minggu ini antarmuka dan data
awal disiapkan agar demo end-to-end tidak memakai token uji:

- Web: bila layanan F-4 berjalan dengan `AUTH_SOURCE=f1` (dibaca dari `/health`), antarmuka menampilkan halaman masuk
  (username atau email dan password) ke layanan identitas F-1, bukan daftar akun uji. Profil (nama, peran, employeeId)
  dibaca dari `GET /identity/accounts/{accountId}` F-1; Keluar menghapus token dan kembali ke halaman masuk. Vite
  meneruskan `/f1/...` ke F-1 (`F1_URL`, bawaan `http://localhost:4100`). Mode seed tidak berubah.
- Seed: tanggal masuk kerja dan saldo 2026 untuk Dwi Saputra (`dwi.saputra`, karyawan) dan CEO Uji (`ceo.uji`), yang
  memiliki akun di F-1 dan profil Karyawan di F-2. Tanggal masuk kerja tetap data F-4 karena belum disediakan F-2.
- Skrip `npm run uji:p13`: alur 1 (pengajuan, COO, CEO, status ke F-5) dengan akun F-1 asli dan F-2 asli; hasil di
  `bukti/p13-tanpa-mock-log.txt`. Uji: `web/src/lib/session/f1-login.spec.tsx` (vitest 42/42).
- Masih terhambat: akun Sandy dan Rina di F-1, peran HR di F-1, tanggal masuk kerja dari F-2, kalender libur F-3, dan
  token antarlayanan F-5 dari F-1.

## Belum dirilis, lampiran API-K04-06 (TP12-04, minggu 13)

API-K04-06 yang sudah ada di kontrak kini diimplementasikan, sehingga surat dokter atau surat bidan benar-benar
tersimpan dan bukan lagi ID fiktif:

- `POST /api/v1/leave-attachments` (multipart/form-data, field `file`): PDF, JPG, atau PNG maksimal 2 MB. Jenis berkas
  dicek dari isi awal berkas; berkas lain ditolak `422 ATTACHMENT_TYPE_NOT_ALLOWED`, lebih dari 2 MB
  `422 ATTACHMENT_TOO_LARGE`, berkas kosong atau bukan multipart `400`, akun layanan `403`.
- `GET /api/v1/leave-attachments/{attachmentId}`: mengirim isi berkas. Pemilik dan HR selalu boleh; COO/CEO hanya untuk
  pengajuan yang boleh mereka lihat; peran lain `403`; ID tidak dikenal `404 ATTACHMENT_NOT_FOUND`.
- Perubahan perilaku: `attachmentIds` pada API-K04-03/11/12 harus lampiran yang diunggah karyawan yang sama dan belum
  dipakai pengajuan lain, selain itu `400 VALIDATION_ERROR`. ID lampiran fiktif tidak lagi diterima.
- Berkas disimpan di SQLite (tabel `leave_attachment_files`) dalam transaksi yang sama dengan audit
  (`LEAVE_ATTACHMENT_UPLOADED`, `LEAVE_ATTACHMENT_OPENED`, objectType baru `LEAVE_ATTACHMENT`). Seed memuat satu surat
  dokter contoh (fiktif) untuk cuti sakit Sinta.
- Web: formulir mengunggah berkas ke API-K04-06 dan memakai attachmentId dari layanan; nama lampiran di detail pengajuan
  dan panel persetujuan dapat diklik untuk membuka berkas.
- Skrip uji `uji:p9`, `uji-qa-p9.js`, dan `uji-p12-penerimaan.js` kini mengunggah lampiran lebih dulu.
- Uji: `test/attachment.test.js` (npm test 60/60) dan dua uji formulir web (vitest 36/36).

## Belum dirilis, saldo hangus API-K04-08 (TP12-02, minggu 13)

API-K04-08 `POST /api/v1/leave-balance-expiry-runs` yang sudah ada di kontrak kini diimplementasikan:

- Sisa saldo cuti tahunan tahun tersebut dihanguskan (entri `EXPIRE`, `remainingDays` menjadi 0) dan karyawan yang
  memiliki saldo tahun itu diberi saldo tahun berikutnya 12 hari (entri `GRANT`) bila belum ada.
- Hanya HR yang boleh memicu (pengganti penjadwal sampai peran F-1 ditetapkan); peran lain 403. Tanggal proses
  (`simulatedDate` atau tanggal berjalan) harus pada atau setelah 31 Desember, selain itu 400.
- Proses kedua untuk tahun yang sama dibalas `alreadyProcessed: true` tanpa mengubah saldo, juga setelah layanan
  dijalankan ulang.
- Penambahan kontrak (tidak memecah konsumen): audit mencatat aksi `LEAVE_BALANCE_EXPIRED` dengan objectType baru
  `LEAVE_BALANCE_EXPIRY_RUN`; `AuditState` menambah field ringkasan proses (year, processedEmployees,
  remainingDaysTotal, expiredDaysTotal, grantedYear, grantedEmployees). Nomor versi kontrak dinaikkan saat rilis.
- Uji: `test/expiry.test.js` (npm test 53/53).

## Belum dirilis, perbaikan TP12-01 (minggu 12)

Tanpa perubahan kontrak API. Sejak F-2 5930c61, ID yang bukan UUID (misalnya akun uji `EMP-005`) dibalas F-2 dengan 400.
F-4 sebelumnya menganggap 400 sebagai gangguan sehingga membalas 503 "sedang bermasalah" (temuan J-01). Kini 400 dari
F-2 diperlakukan sama dengan 404 dan F-4 membalas 404 `EMPLOYEE_NOT_FOUND`. Uji: `test/f2-p10.test.js` (TP12-01).

## Belum dirilis, data uji bersama F-2 253fd46

Tanpa perubahan kontrak API. F-2 253fd46 memindahkan Sandy Walsh ke employeeId `...7a01`; `...7a90` kini milik
Yuril Salsabila (COO di F-1). Ditambahkan token uji `token-uji-karyawan-f2-sandy` (Sandy `...7a01`) beserta tanggal masuk
dan saldo 2026, serta akun Sandy baru di pilihan akun UI. Token dan data `...7a90` tetap ada untuk F-2 c8cac72.

## 1.3.1 (2026-12-06), perbaikan integrasi F-2 terbaru

Perbaikan minggu 10 tanpa perubahan kontrak API (OpenAPI tetap 1.3.0):

- BUG-INT-01: statusKerja dari F-2 dicocokkan tanpa membedakan huruf besar/kecil, spasi, garis bawah, atau tanda hubung
  ("Karyawan" = "karyawan", "Tenaga Ahli" = "tenaga_ahli"). Profil F-2 dengan `isArsip: true` dianggap tidak aktif (403).
- BUG-INT-02: `F2_AUTH=f1` membuat F-4 masuk ke F-2 dengan JWT layanan identitas Kelompok 1: JWT pengguna diteruskan
  bila pengguna login lewat F-1, selain itu JWT akun layanan F-4 (login `F1_SERVICE_USERNAME`, disimpan sampai mendekati
  exp, diperbarui sekali bila ditolak). Bawaan tetap `static` (`F2_TOKEN`) untuk F-2 versi lama.
- `GET /health` menambah field `employeeAuth`.
- Uji: `test/f2-p10.test.js` (F-2 dan F-1 tiruan seperti 6bed45c) dan `npm run integrasi:p10` (F-2 dan F-1 asli).
- Uji AU-04 dan AU-05 kini lolos di Windows: server uji menutup basis data SQLite sebelum folder sementara dihapus
  (sebelumnya `rmSync` gagal EPERM karena berkas masih terbuka, lalu `npm test` tertahan sampai batas waktu).

## 1.3.0 (2026-12-02), jejak audit dan penyimpanan permanen

Perubahan untuk pertemuan 9 (aturan bisnis dan audit), menindaklanjuti BUG-01, BUG-02, dan T-08:

- Penyimpanan permanen SQLite (`node:sqlite`, tanpa paket tambahan) dengan tabel mengikuti rancangan drawSQL:
  `leave_requests`, `leave_attachments`, `leave_approvals`, `leave_balances`, `balance_ledgers`,
  `leave_notifications`, ditambah `audit_events`. Data tetap ada setelah layanan dijalankan ulang (BUG-01, AU-04).
- Header `X-Request-Id` pada setiap respons; nilai dari klien dipakai bila valid, selain itu dibuat UUID v7.
- API-K04-13 `GET /api/v1/audit-events` (HR, COO, CEO) dengan filter `objectId`, `action`, `actorUserId`,
  `requestId`, `from`, `to`, dan `limit`. Catatan audit tidak dapat diubah atau dihapus lewat API (BUG-02).
- API-K04-09 riwayat saldo menambah field `actorUserId`. USAGE kini mencatat CEO yang menyetujui (sebelumnya null).
- Perubahan data dan audit ditulis dalam satu transaksi; bila audit gagal, keduanya dibatalkan dan layanan membalas
  `500 AUDIT_WRITE_FAILED` (AU-05). Saklar simulasi: `npm run start:audit-gagal` atau `SIMULATE_AUDIT_FAILURE=true`.
- Cuti hamil/melahirkan dibatasi 3 bulan kalender dari tanggal mulai, dapat dikonfigurasi lewat
  `policy.MATERNITY_MAX_MONTHS` (Q-09, T-08): `422 MATERNITY_LIMIT`.
- Mode autentikasi `AUTH_SOURCE=f1` (INT-03): JWT HS256 dari login Kelompok 1 diverifikasi F-4, lalu employeeId dan
  status akun diambil dari `GET /identity/accounts/{accountId}` F-1. F-1 tidak terjangkau → `503 IDENTITY_UNAVAILABLE`.
  Mode bawaan tetap token uji seed.
- Tanggal di luar tahun 2000 sampai 2100 atau rentang lebih dari 366 hari ditolak `400 VALIDATION_ERROR`
  (sebelumnya tahun 9999 membuat layanan macet).

Dampak bagi konsumen: semua field dan endpoint baru bersifat tambahan; konsumen versi 1.2.0 (F-3, F-5, UI) tetap
berjalan tanpa perubahan.

## 1.2.0 (2026-11-03), integrasi API referensi karyawan Kelompok 2

Perubahan untuk pertemuan 6 (integrasi API awal):

- Layanan F-4 dapat memakai API-K02-17 Kelompok 2 (`GET /api/v1/referensi/sdm/{employeeId}`, OpenAPI F-2 1.1.0)
  sebagai sumber referensi karyawan dengan `EMPLOYEE_SOURCE=f2`, `F2_BASE_URL`, dan `F2_TOKEN`. Mode bawaan tetap
  mock dari seed. Pemetaan: `namaLengkap` → nama pemohon; `statusKerja` `karyawan` → karyawan, `tenaga_ahli` →
  tenaga ahli; status kerja lain ditolak 403 sampai diputuskan.
- Respons baru `503 REFERENCE_UNAVAILABLE` pada API-K04-01, 03, 07, 09, 11, dan 12 bila API Kelompok 2 tidak
  terjangkau, menolak token layanan F-4, atau membalas kesalahan. Operasi tidak diteruskan dan tidak ada data tersimpan.
- 404 dari API Kelompok 2 (`{"code": 404, "message": "EMPLOYEE_NOT_FOUND"}`) diterjemahkan menjadi
  `404 EMPLOYEE_NOT_FOUND` F-4. Pesan 404 karyawan disamakan di semua endpoint (INT-06).
- `employeeName` pada daftar dan detail pengajuan boleh `null` bila nama belum diperoleh dari referensi karyawan.
- API-K02-17 belum memuat tanggal masuk kerja dan status aktif; sementara diambil dari `seed/seed.json` bagian
  `employeeSupplements` (INT-02).

Dampak bagi konsumen F-3 dan F-5: API-K04-07 dapat membalas 503 bila referensi karyawan tidak tersedia; field
respons lain tidak berubah.

## 1.1.0 (2026-10-27), draf pengajuan dan format employeeId Kelompok 2

Perubahan untuk pertemuan 5 (operasi buat, lihat, dan ubah dengan validasi dasar):

- API-K04-03: field opsional `submit` (bawaan `true`); `false` menyimpan pengajuan sebagai `DRAFT`.
  Seluruh aturan validasi tetap dijalankan pada draf.
- API-K04-11 baru: `PATCH /api/v1/leave-requests/{leaveRequestId}` untuk mengubah draf (hanya pemilik,
  hanya status `DRAFT`; field leaveType, startDate, endDate, reason, attachmentIds).
- API-K04-12 baru: `POST /api/v1/leave-requests/{leaveRequestId}/submit` untuk mengirim draf.
- Bentrok tanggal (`409 DATE_OVERLAP`) kini juga memperhitungkan draf milik karyawan yang sama.
- API-K04-03: respons `404 EMPLOYEE_NOT_FOUND` bila employeeId dari token tidak ada di referensi karyawan.
- employeeId mengikuti seed bersama kelas dari Kelompok 2 (contoh `EMP-001`, materi pertemuan 5), bukan
  UUID v7. Skema baru `ExternalId`; ID yang diterbitkan F-4 tetap UUID v7. Menutup temuan T-01.
- Detail pengajuan (API-K04-02) kini memuat `updatedAt`.
- API-K04-05: draf dapat dibatalkan sebelum tanggal mulai.

Dampak bagi konsumen F-3 dan F-5: nilai employeeId pada API-K04-07 berubah menjadi format Kelompok 2
(contoh `EMP-001`); field dan status respons lain tidak berubah.

## 1.0.0 (2026-10-19), kontrak untuk asesmen tengah semester

Perubahan dari 0.1.0 berdasarkan review konsumen F-5 (18 Oktober 2026):

- API-K04-07: menambah field wajib `workingDaysInRange` (hari kerja cuti yang berada di dalam rentang
  `from` sampai `to`). `workingDays` tetap berisi total hari kerja seluruh pengajuan. Alasan: F-5
  membutuhkan jumlah hari per periode payroll untuk cuti lintas bulan.
- API-K04-07: rentang maksimal 31 hari termasuk tanggal awal dan akhir dikonfirmasi F-5; status
  "usulan" dihapus.
- API-K04-07: `leaveType` tetap dikirim untuk pencatatan; F-5 memakai `paid` untuk perhitungan dasar.
- API-K04-07: menambah contoh 400 untuk parameter kosong (`VALIDATION_ERROR`), employeeId bukan UUID v7
  (`INVALID_EMPLOYEE_ID`), dan rentang lebih dari 31 hari (`RANGE_TOO_LONG`), serta contoh cuti lintas bulan.
- API-K04-02 (detail) dan API-K04-05: menambah respons 400 bila leaveRequestId bukan UUID v7.
- `servers`: menambah layanan lokal `http://localhost:3000` di samping mock Prism.

Tidak ada field yang dihapus atau diganti namanya, sehingga konsumen versi 0.1.0 tetap dapat membaca respons.

## 0.1.0 (2026-10-11), versi awal

- Kontrak awal API-K04-01 sampai API-K04-10 untuk tugas OpenAPI versi awal (pertemuan 3).
