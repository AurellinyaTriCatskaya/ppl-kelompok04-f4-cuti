import type { Account, Role } from './accounts'

// Login lewat layanan identitas Kelompok 1 (AUTH_SOURCE=f1). Panggilan memakai alamat /f1/... yang diteruskan
// Vite ke layanan F-1, sehingga tetap satu origin dengan antarmuka. Token yang didapat dipakai untuk API F-4;
// layanan F-4 memverifikasi token itu sendiri dan membaca peran serta employeeId dari F-1.

export class LoginError extends Error {}

const UNREACHABLE = 'Layanan login Kelompok 1 tidak dapat dihubungi. Coba lagi beberapa saat lagi.'

// Pemetaan roleCode F-1 ke peran di antarmuka, sama dengan ROLE_MAP layanan F-4 (src/auth.js).
const ROLE: Record<string, Role> = { COO: 'COO', CEO: 'CEO' }
const ROLE_LABEL: Record<Role, string> = {
  EMPLOYEE: 'Karyawan',
  COO: 'COO · Persetujuan tahap 1',
  CEO: 'CEO · Persetujuan tahap 2',
}

type F1Account = { accountId: string; employeeId?: string | null; name?: string | null; roleCode: string; status: string }

async function readJson(res: Response) {
  return (await res.json().catch(() => null)) as Record<string, unknown> | null
}

// accountId dari isi JWT (bagian tengah, base64url). Tanda tangan diperiksa layanan F-4, bukan di sini.
function accountIdOf(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))) as { accountId?: unknown }
    return typeof claims.accountId === 'string' ? claims.accountId : null
  } catch {
    return null
  }
}

/** Profil akun dari F-1 (GET /identity/accounts/{accountId}) untuk token yang sudah ada. null bila token tidak berlaku. */
export async function accountFromToken(token: string): Promise<Account | null> {
  const accountId = accountIdOf(token)
  if (!accountId) return null
  let res: Response
  try {
    res = await fetch(`/f1/identity/accounts/${encodeURIComponent(accountId)}`, { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new LoginError(UNREACHABLE)
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) return null
  if (!res.ok) throw new LoginError(UNREACHABLE)
  const acc = (await readJson(res)) as F1Account | null
  if (!acc) throw new LoginError(UNREACHABLE)
  if (acc.status !== 'active') throw new LoginError('Akun tidak aktif atau terkunci di layanan identitas.')
  if (!acc.employeeId) throw new LoginError('Akun ini belum terhubung ke data karyawan, jadi tidak dapat memakai modul cuti.')
  const role = ROLE[acc.roleCode] ?? 'EMPLOYEE'
  return { token, name: acc.name || acc.accountId, employeeId: acc.employeeId, role, roleLabel: ROLE_LABEL[role], source: 'f1' }
}

/** POST /auth/login di F-1, lalu ambil profilnya. Galat dari F-1 (password salah, akun terkunci) diteruskan apa adanya. */
export async function loginF1(username: string, password: string): Promise<Account> {
  let res: Response
  try {
    res = await fetch('/f1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrUsername: username, password }),
    })
  } catch {
    throw new LoginError(UNREACHABLE)
  }
  const body = await readJson(res)
  if (!res.ok) {
    const message = typeof body?.message === 'string' ? body.message : null
    throw new LoginError(res.status === 401 || res.status === 403 ? (message ?? 'Username atau password salah.') : UNREACHABLE)
  }
  const token = typeof body?.accessToken === 'string' ? body.accessToken : null
  if (!token) throw new LoginError(UNREACHABLE)
  const account = await accountFromToken(token)
  if (!account) throw new LoginError(UNREACHABLE)
  return account
}
