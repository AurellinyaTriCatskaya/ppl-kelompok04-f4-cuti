import { yearOf } from '../../../lib/format-date'
import { getLeaveBalance } from '../../../lib/leave-api'
import { useSession } from '../../../lib/session'
import { useAsync } from '../../../lib/use-async'
import type { LeaveBalance } from '../../../types/leave'

/** Saldo cuti tahunan pada tahun tanggal mulai (atau tahun ini), dipakai kolom Saldo dan pemeriksaan langsung. */
export function useAnnualBalance(startDate: string) {
  const { account, today } = useSession()
  const year = yearOf(startDate || today)
  return useAsync(() => getLeaveBalance(account.employeeId, year), [account.employeeId, year])
}

export type AnnualBalance = ReturnType<typeof useAnnualBalance>

/** Hari yang masih dapat diajukan; null bila saldo belum termuat atau karyawan belum berhak (ditangani layanan). */
export const availableOf = (b: LeaveBalance | null) => (b && b.eligible ? b.availableDays : null)
