import { describe, expect, it } from 'vitest'
import { addWorkingDays, calendarDays, estimateWorkingDays } from './working-days'

describe('working-days', () => {
  it('menghitung Senin sampai Jumat saja', () => {
    expect(estimateWorkingDays('2026-11-09', '2026-11-11')).toBe(3)
    expect(estimateWorkingDays('2026-11-09', '2026-11-12')).toBe(4)
    expect(estimateWorkingDays('2026-11-14', '2026-11-15')).toBe(0)
  })

  it('menambah hari kerja dengan melewati akhir pekan (sama dengan layanan F-4)', () => {
    expect(addWorkingDays('2026-11-09', 7)).toBe('2026-11-18')
    expect(addWorkingDays('2026-11-13', 1)).toBe('2026-11-16')
  })

  it('menghitung hari kalender inklusif untuk cuti melahirkan', () => {
    expect(calendarDays('2026-12-01', '2027-02-28')).toBe(90)
  })
})
