import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionProvider } from './session-provider'
import { useSession } from './use-session'

type Reply = { status: number; body: unknown } | 'offline'

// JWT tiruan berisi accountId (tanda tangan tidak diperiksa di antarmuka; layanan F-4 yang memeriksa).
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const YURIL = '01929b4a-5f10-7a22-9d44-3c8f1b2e7a90'
const TOKEN = `${b64({ alg: 'HS256' })}.${b64({ accountId: 'acc-yuril', roleCode: 'COO' })}.sig`

function serve(routes: Record<string, Reply>) {
  const calls: { key: string; body: unknown; auth: string | null }[] = []
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${input.split('?')[0]}`
    const headers = new Headers(init?.headers)
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined, auth: headers.get('Authorization') })
    const reply = routes[key] ?? { status: 404, body: { code: 'NOT_FOUND', message: 'Tidak ada.' } }
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(reply.body), { status: reply.status })
  })
  return calls
}

const F1_MODE: Record<string, Reply> = {
  'GET /health': { status: 200, body: { today: '2026-11-09', employeeSource: 'f2', authSource: 'f1' } },
  'POST /f1/auth/login': { status: 200, body: { accessToken: TOKEN, tokenType: 'Bearer', account: { accountId: 'acc-yuril', roleCode: 'COO' } } },
  'GET /f1/identity/accounts/acc-yuril': {
    status: 200,
    body: { accountId: 'acc-yuril', employeeId: YURIL, name: 'Yuril Salsabila', roleCode: 'COO', status: 'active' },
  },
}

function Who() {
  const { account, accounts, signOut } = useSession()
  return (
    <div>
      <p>
        {account.name} · {account.roleLabel} · {account.employeeId} · {accounts.length} akun uji
      </p>
      <button type="button" onClick={signOut}>
        Keluar
      </button>
    </div>
  )
}

const renderApp = () =>
  render(
    <MemoryRouter>
      <SessionProvider>
        <Who />
      </SessionProvider>
    </MemoryRouter>,
  )

describe('login Kelompok 1 (layanan F-4 dengan AUTH_SOURCE=f1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('menampilkan halaman login tanpa akun uji; peran COO dan employeeId diambil dari F-1, lalu Keluar kembali ke login', async () => {
    const calls = serve(F1_MODE)
    renderApp()
    await userEvent.type(await screen.findByLabelText(/Username atau email/), 'yuril.salsabila')
    await userEvent.type(screen.getByLabelText(/Password/), 'Password123!')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText(`Yuril Salsabila · COO · Persetujuan tahap 1 · ${YURIL} · 0 akun uji`)).toBeInTheDocument()
    expect(calls.find((c) => c.key === 'POST /f1/auth/login')?.body).toEqual({ emailOrUsername: 'yuril.salsabila', password: 'Password123!' })
    expect(calls.find((c) => c.key.startsWith('GET /f1/identity'))?.auth).toBe(`Bearer ${TOKEN}`)
    expect(localStorage.getItem('f4-cuti-f1-token')).toBe(TOKEN)

    await userEvent.click(screen.getByRole('button', { name: 'Keluar' }))
    expect(await screen.findByRole('button', { name: 'Masuk' })).toBeInTheDocument()
    expect(localStorage.getItem('f4-cuti-f1-token')).toBeNull()
  })

  it('memulihkan sesi dari token tersimpan tanpa login ulang', async () => {
    localStorage.setItem('f4-cuti-f1-token', TOKEN)
    serve(F1_MODE)
    renderApp()
    expect(await screen.findByText(/Yuril Salsabila · COO/)).toBeInTheDocument()
  })

  it('password salah: pesan dari F-1 tampil dan tetap di halaman login', async () => {
    serve({ ...F1_MODE, 'POST /f1/auth/login': { status: 401, body: { code: 'INVALID_CREDENTIALS', message: 'Email/username atau password salah.' } } })
    renderApp()
    await userEvent.type(await screen.findByLabelText(/Username atau email/), 'yuril.salsabila')
    await userEvent.type(screen.getByLabelText(/Password/), 'salah')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email/username atau password salah.')
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeInTheDocument()
  })

  it('F-1 mati: pesan layanan login tidak dapat dihubungi', async () => {
    serve({ ...F1_MODE, 'POST /f1/auth/login': 'offline' })
    renderApp()
    await userEvent.type(await screen.findByLabelText(/Username atau email/), 'yuril.salsabila')
    await userEvent.type(screen.getByLabelText(/Password/), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Layanan login Kelompok 1 tidak dapat dihubungi')
  })

  it('akun F-1 tanpa employeeId (misalnya super.admin) ditolak dengan pesan jelas', async () => {
    serve({
      ...F1_MODE,
      'GET /f1/identity/accounts/acc-yuril': { status: 200, body: { accountId: 'acc-yuril', employeeId: null, name: 'Super Admin', roleCode: 'ADMIN', status: 'active' } },
    })
    renderApp()
    await userEvent.type(await screen.findByLabelText(/Username atau email/), 'super.admin')
    await userEvent.type(screen.getByLabelText(/Password/), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('belum terhubung ke data karyawan')
  })

  it('mode seed tetap memakai akun uji tanpa halaman login', async () => {
    serve({ 'GET /health': { status: 200, body: { today: '2026-10-27' } } })
    renderApp()
    expect(await screen.findByText(/Nadia Prameswari · Karyawan · EMP-001 · \d+ akun uji/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Masuk' })).not.toBeInTheDocument()
  })
})
