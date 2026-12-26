import { createContext } from 'react'
import type { Account, EmployeeSource } from './accounts'

// seed: token uji pilihan (pengganti login); f1: login ke layanan identitas Kelompok 1.
export type AuthSource = 'seed' | 'f1'

export type Session = {
  account: Account
  // Akun uji yang dapat dipilih pada sumber referensi karyawan yang aktif.
  accounts: Account[]
  // Tanggal "hari ini" milik layanan (DEMO_TODAY), agar aturan H-7 di layar sama dengan di layanan.
  today: string
  employeeSource: EmployeeSource
  authSource: AuthSource
  // true setelah layanan membalas 401: halaman diganti layar "Sesi berakhir".
  expired: boolean
  switchAccount: (token: string) => void
  // Menu "Keluar". Mode seed: layar sesi berakhir. Mode f1: token dihapus dan kembali ke halaman login.
  signOut: () => void
}

export const SessionContext = createContext<Session | null>(null)
