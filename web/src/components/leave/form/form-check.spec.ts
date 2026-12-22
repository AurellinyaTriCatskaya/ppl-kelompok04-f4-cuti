import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../lib/api'
import { checkForm, errorsForApiError, liveCheck } from './form-check'
import { EMPTY_VALUES, type FormValues } from './form-values'

const valid: FormValues = { ...EMPTY_VALUES, startDate: '2026-11-09', endDate: '2026-11-11', reason: 'Acara keluarga' }

describe('checkForm', () => {
  it('meloloskan isian lengkap', () => {
    expect(checkForm(valid)).toBeNull()
  })

  it('menaruh pesan VAL-02 di kolom tanggal akhir (kalimat board Figma)', () => {
    expect(checkForm({ ...valid, endDate: '2026-11-06' })).toEqual({
      endDate: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.',
    })
  })

  it('meminta lampiran untuk cuti melahirkan', () => {
    expect(checkForm({ ...valid, leaveType: 'MATERNITY' })).toEqual({
      attachment: 'Surat keterangan dokter/bidan wajib dilampirkan.',
    })
  })

  it('memberi pesan untuk setiap kolom kosong', () => {
    expect(checkForm(EMPTY_VALUES)).toEqual({
      startDate: 'Tanggal mulai wajib diisi.',
      endDate: 'Tanggal akhir wajib diisi.',
      reason: 'Alasan cuti wajib diisi.',
    })
  })
})

// Senin 9 Nov 2026: H-7 hari kerja jatuh pada Rabu 18 Nov 2026.
const ctx = { today: '2026-11-09', availableDays: 2 }
const annual = (startDate: string, endDate: string): FormValues => ({ ...valid, startDate, endDate })

describe('liveCheck', () => {
  it('menandai tanggal mulai yang kurang dari H-7 hari kerja', () => {
    expect(liveCheck(annual('2026-11-17', '2026-11-17'), ctx)).toEqual({
      startDate: 'Cuti tahunan diajukan paling lambat 7 hari kerja sebelum tanggal mulai.',
    })
    expect(liveCheck(annual('2026-11-18', '2026-11-18'), ctx)).toEqual({})
  })

  it('menandai tanggal akhir yang lebih awal dari tanggal mulai', () => {
    expect(liveCheck(annual('2026-11-24', '2026-11-23'), ctx)).toEqual({
      endDate: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.',
    })
  })

  it('menandai saldo yang tidak mencukupi dengan sisa dan jumlah pengajuan', () => {
    expect(liveCheck(annual('2026-11-23', '2026-11-25'), ctx)).toEqual({
      balance: 'Saldo cuti tidak mencukupi (sisa saldo: 2 hari, pengajuan: 3 hari).',
    })
    expect(liveCheck(annual('2026-11-23', '2026-11-24'), ctx)).toEqual({})
  })

  it('tidak memeriksa H-7 dan saldo untuk jenis selain tahunan, atau saldo yang belum diketahui', () => {
    expect(liveCheck({ ...annual('2026-11-10', '2026-11-13'), leaveType: 'SICK' }, ctx)).toEqual({})
    expect(liveCheck(annual('2026-11-23', '2026-11-27'), { ...ctx, availableDays: null })).toEqual({})
  })

  it('ikut mencegah Simpan draf/Kirim lewat checkForm', () => {
    expect(checkForm(annual('2026-11-12', '2026-11-12'), ctx)).toEqual({
      startDate: 'Cuti tahunan diajukan paling lambat 7 hari kerja sebelum tanggal mulai.',
    })
  })
})

describe('errorsForApiError', () => {
  it('menaruh pesan layanan di kolom pertama dan menandai kolom pasangannya', () => {
    expect(errorsForApiError(new ApiError(409, 'DATE_OVERLAP', 'Bertumpuk.'))).toEqual({ startDate: 'Bertumpuk.', endDate: '' })
    expect(errorsForApiError(new ApiError(422, 'DEADLINE_H7', 'H-7.'))).toEqual({ startDate: 'H-7.' })
    expect(errorsForApiError(new ApiError(422, 'INSUFFICIENT_BALANCE', 'Saldo.'))).toEqual({ balance: 'Saldo.' })
  })

  it('membaca kolom VALIDATION_ERROR dari pesannya', () => {
    const err = new ApiError(400, 'VALIDATION_ERROR', 'Tanggal akhir tidak boleh sebelum tanggal mulai.')
    expect(errorsForApiError(err)).toEqual({ endDate: err.message })
  })

  it('mengembalikan null untuk galat yang bukan soal kolom', () => {
    expect(errorsForApiError(new ApiError(404, 'EMPLOYEE_NOT_FOUND', 'x'))).toBeNull()
  })
})
