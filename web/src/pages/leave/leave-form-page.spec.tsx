import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NoticeSlot } from '../../layouts/notice-slot'
import { NoticeProvider } from '../../lib/notice'
import { SessionProvider } from '../../lib/session'
import LeaveFormPage from './leave-form-page'

type Reply = { status: number; body: unknown } | 'offline'

// Tiruan layanan F-4: jawaban per "METHOD path" (path tanpa query).
function serve(routes: Record<string, Reply>) {
  const calls: { key: string; body: unknown }[] = []
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${input.split('?')[0]}`
    // Unggah lampiran dikirim sebagai FormData (multipart), selain itu JSON.
    const body = init?.body instanceof FormData ? init.body : init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ key, body })
    const reply = routes[key] ?? { status: 404, body: { code: 'NOT_FOUND', message: 'Tidak ada.' } }
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(reply.body), { status: reply.status })
  })
  return calls
}

const BASE: Record<string, Reply> = {
  'GET /health': { status: 200, body: { today: '2026-10-27' } },
  'GET /api/v1/leave-balances/EMP-001': {
    status: 200,
    body: { eligible: true, eligibleFrom: '2025-03-01', availableDays: 6, remainingDays: 9, pendingDays: 3, entitlementDays: 12, usedDays: 3, year: 2026, employeeId: 'EMP-001', expiresOn: '2026-12-31' },
  },
  'GET /api/v1/leave-requests': { status: 200, body: { items: [] } },
}

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/cuti/ajukan']}>
      <SessionProvider>
        <NoticeProvider>
          <NoticeSlot />
          <Routes>
            <Route path="/cuti/ajukan" element={<LeaveFormPage />} />
          </Routes>
        </NoticeProvider>
      </SessionProvider>
    </MemoryRouter>,
  )
}

async function fillValid() {
  await userEvent.type(await screen.findByLabelText(/Tanggal mulai/), '2026-11-09')
  await userEvent.type(screen.getByLabelText(/Tanggal akhir/), '2026-11-11')
  await userEvent.type(screen.getByLabelText(/Alasan/), 'Menghadiri pernikahan saudara')
}

describe('LeaveFormPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('menandai kolom kosong dengan tepi merah dan pesan di bawah kolom (board "Input salah")', async () => {
    serve(BASE)
    renderForm()
    await userEvent.click(await screen.findByRole('button', { name: 'Simpan draf' }))

    expect(screen.getByLabelText(/Tanggal mulai/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Tanggal mulai wajib diisi.')).toBeInTheDocument()
    expect(screen.getByText('Alasan cuti wajib diisi.')).toBeInTheDocument()
  })

  it('menampilkan penolakan DATE_OVERLAP dari layanan di bawah kolom tanggal', async () => {
    const message = 'Tanggal cuti bertumpuk dengan pengajuan lain milik Anda (termasuk draf).'
    const calls = serve({ ...BASE, 'POST /api/v1/leave-requests': { status: 409, body: { code: 'DATE_OVERLAP', message } } })
    renderForm()
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Simpan draf' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText(/Tanggal mulai/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/Tanggal akhir/)).toHaveAttribute('aria-invalid', 'true')
    const post = calls.find((c) => c.key === 'POST /api/v1/leave-requests')
    expect(post?.body).toMatchObject({ leaveType: 'ANNUAL', startDate: '2026-11-09', submit: false })
  })

  it('menawarkan Coba lagi saat jaringan gagal dan mempertahankan isian (board "Gagal (jaringan)")', async () => {
    serve({ ...BASE, 'POST /api/v1/leave-requests': 'offline' })
    renderForm()
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Simpan draf' }))

    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent('Pengajuan gagal dikirim. Periksa koneksi lalu coba lagi.')
    expect(banner).toHaveAttribute('data-error-code', 'NETWORK_ERROR')
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Alasan/)).toHaveValue('Menghadiri pernikahan saudara')
  })

  it('menawarkan Coba lagi saat layanan referensi karyawan Kelompok 2 tidak terjangkau (503, T-06)', async () => {
    const message = 'Layanan referensi karyawan (Kelompok 2) tidak dapat dihubungi. Coba lagi beberapa saat.'
    const calls = serve({ ...BASE, 'POST /api/v1/leave-requests': { status: 503, body: { code: 'REFERENCE_UNAVAILABLE', message } } })
    renderForm()
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Simpan draf' }))

    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent(message)
    expect(banner).toHaveAttribute('data-error-code', 'REFERENCE_UNAVAILABLE')
    await userEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    const posts = calls.filter((c) => c.key === 'POST /api/v1/leave-requests')
    expect(posts).toHaveLength(2)
    expect(screen.getByLabelText(/Alasan/)).toHaveValue('Menghadiri pernikahan saudara')
  })

  it('mengunggah surat dokter ke layanan (API-K04-06) lalu mengirim attachmentId dari layanan, bukan ID buatan peramban (TP12-04)', async () => {
    const uploaded = { attachmentId: '0192f1e6-aaaa-7bbb-8ccc-1234567890ab', fileName: 'surat.pdf', fileType: 'application/pdf', sizeBytes: 9, uploadedAt: '2026-10-27T01:00:00Z' }
    const calls = serve({
      ...BASE,
      'POST /api/v1/leave-attachments': { status: 201, body: uploaded },
      'POST /api/v1/leave-requests': { status: 201, body: { leaveRequestId: '0192f1b0-0000-7000-8000-000000000001', status: 'DRAFT' } },
    })
    renderForm()
    await userEvent.click(await screen.findByRole('radio', { name: 'Sakit' }))
    await fillValid()
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['%PDF-1.4'], 'surat.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText('surat.pdf')).toBeInTheDocument()
    const up = calls.find((c) => c.key === 'POST /api/v1/leave-attachments')
    expect(up?.body).toBeInstanceOf(FormData)
    expect((up!.body as FormData).get('file')).toBeInstanceOf(File)

    await userEvent.click(screen.getByRole('button', { name: 'Simpan draf' }))
    await vi.waitFor(() => expect(calls.some((c) => c.key === 'POST /api/v1/leave-requests')).toBe(true))
    const post = calls.find((c) => c.key === 'POST /api/v1/leave-requests')
    expect(post?.body).toMatchObject({ leaveType: 'SICK', attachmentIds: [uploaded.attachmentId] })
  })

  it('menampilkan penolakan layanan saat berkas lolos pemeriksaan peramban tetapi isinya bukan PDF/JPG/PNG', async () => {
    const message = 'Format berkas harus PDF, JPG, atau PNG.'
    serve({ ...BASE, 'POST /api/v1/leave-attachments': { status: 422, body: { code: 'ATTACHMENT_TYPE_NOT_ALLOWED', message } } })
    renderForm()
    await userEvent.click(await screen.findByRole('radio', { name: 'Sakit' }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['MZ'], 'palsu.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.queryByText('palsu.pdf')).not.toBeInTheDocument()
  })
})
