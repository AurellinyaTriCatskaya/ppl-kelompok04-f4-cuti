import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setBearerToken, setUnauthorizedHandler } from '../api'
import { getServiceInfo } from '../leave-api'
import { accountsFor, findAccount, type Account, type EmployeeSource } from './accounts'
import { accountFromToken, loginF1 } from './f1-login'
import { LoginPage } from '../../components/session/login-page'
import { SessionContext, type AuthSource } from './session-context'

const STORAGE_KEY = 'f4-cuti-token'
// Token JWT dari Kelompok 1 disimpan terpisah dari token uji, agar berganti mode tidak memakai token yang salah.
const F1_STORAGE_KEY = 'f4-cuti-f1-token'

type Service = { today: string; source: EmployeeSource; auth: AuthSource }

const localToday = () => new Date().toISOString().slice(0, 10)

const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set: (key: string, value: string | null) => {
    try {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch {
      // Penyimpanan peramban tidak tersedia: sesi tetap berjalan sampai halaman dimuat ulang.
    }
  },
}

function pickAccount(token: string | null, list: Account[]) {
  const account = findAccount(token, list)
  setBearerToken(account.token)
  return account
}

/**
 * Sesi antarmuka. Mode seed: akun uji yang bisa dipilih. Mode f1 (layanan F-4 dengan AUTH_SOURCE=f1): login
 * username dan password ke Kelompok 1, tanpa akun uji. Anak dirender setelah layanan menjawab dan akun ada.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState<Service | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  const [expired, setExpired] = useState(false)
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    const start = async (next: Service) => {
      setService(next)
      if (next.auth === 'f1') {
        // Pulihkan sesi F-1 dari token yang tersimpan; token kedaluwarsa atau tidak berlaku → halaman login.
        const token = store.get(F1_STORAGE_KEY)
        const restored = token ? await accountFromToken(token).catch(() => null) : null
        if (restored) {
          setBearerToken(restored.token)
          setAccount(restored)
        } else {
          store.set(F1_STORAGE_KEY, null)
          setBearerToken(null)
        }
      } else {
        // Mode f2 hanya mengenal karyawan dari API Kelompok 2 (Sandy Walsh, Rina Maharani); mode seed hanya EMP-xxx.
        setAccount(pickAccount(store.get(STORAGE_KEY), accountsFor(next.source)))
      }
      setRestoring(false)
    }
    getServiceInfo().then(
      (info) => start({ today: info.today, source: info.employeeSource ?? 'seed', auth: info.authSource ?? 'seed' }),
      () => start({ today: localToday(), source: 'seed', auth: 'seed' }),
    )
    setUnauthorizedHandler(() => setExpired(true))
    return () => setUnauthorizedHandler(null)
  }, [])

  const auth = service?.auth ?? 'seed'
  const accounts = useMemo(() => (auth === 'f1' ? [] : accountsFor(service?.source ?? 'seed')), [service, auth])

  // Memilih akun uji (juga "Login kembali" di mode seed) memasang token baru dan menutup layar sesi berakhir.
  const switchAccount = useCallback(
    (token: string) => {
      const next = pickAccount(token, accounts)
      store.set(STORAGE_KEY, next.token)
      setAccount(next)
      setExpired(false)
    },
    [accounts],
  )

  const login = useCallback(async (username: string, password: string) => {
    const next = await loginF1(username, password)
    setBearerToken(next.token)
    store.set(F1_STORAGE_KEY, next.token)
    setAccount(next)
    setExpired(false)
  }, [])

  // Mode f1: keluar menghapus token dan kembali ke halaman login. Mode seed: layar sesi berakhir.
  const signOut = useCallback(() => {
    if (auth !== 'f1') return setExpired(true)
    store.set(F1_STORAGE_KEY, null)
    setBearerToken(null)
    setAccount(null)
    setExpired(false)
  }, [auth])

  const value = useMemo(
    () =>
      service && account
        ? { account, accounts, today: service.today, employeeSource: service.source, authSource: auth, expired, switchAccount, signOut }
        : null,
    [account, accounts, service, auth, expired, switchAccount, signOut],
  )
  if (!service || restoring) return null
  if (auth === 'f1' && !account) return <LoginPage onLogin={login} />
  if (!value) return null
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
