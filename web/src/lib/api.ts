// Inti HTTP ke layanan F-4. Semua panggilan lewat callApi; path selalu relatif agar UI dan API satu origin.

let bearerToken: string | null = null

// Mock login Kelompok 1: token uji dipasang sesi. Diganti token dari layanan Kelompok 1 setelah tersedia.
export function setBearerToken(token: string | null) {
  bearerToken = token
}

let onUnauthorized: (() => void) | null = null

// Sesi memasang penangan ini agar balasan 401 di mana pun menampilkan layar "Sesi berakhir".
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type CallOptions = {
  method?: 'GET' | 'POST' | 'PATCH'
  body?: unknown
  headers?: Record<string, string>
}

const NETWORK_MESSAGE = 'Permintaan gagal dikirim. Periksa koneksi lalu coba lagi.'
const UNAVAILABLE_MESSAGE = 'Layanan cuti sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.'

export async function callApi<T>(path: string, { method = 'GET', body, headers }: CallOptions = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: {
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_MESSAGE)
  }
  // Galat layanan F-4 berbentuk { code, message }; balasan proxy saat layanan mati tidak berbadan JSON.
  const data: unknown = await res.json().catch(() => null)
  if (res.ok) return data as T
  const err = (data ?? {}) as { code?: string; message?: string }
  if (res.status === 401) onUnauthorized?.()
  if (!err.code) throw new ApiError(res.status, 'API_UNAVAILABLE', UNAVAILABLE_MESSAGE)
  throw new ApiError(res.status, err.code, err.message ?? UNAVAILABLE_MESSAGE)
}

export function errorMessage(err: unknown, fallback = 'Terjadi kesalahan. Coba lagi.') {
  return err instanceof ApiError ? err.message : fallback
}

// Gagal karena jaringan atau layanan tidak terjangkau, termasuk layanan referensi karyawan Kelompok 2 (503
// REFERENCE_UNAVAILABLE): pengguna bisa mencoba lagi dengan isian yang sama.
const RETRYABLE = ['NETWORK_ERROR', 'API_UNAVAILABLE', 'REFERENCE_UNAVAILABLE']

export function isConnectionError(err: unknown) {
  return err instanceof ApiError && RETRYABLE.includes(err.code)
}

export const errorCode = (err: unknown) => (err instanceof ApiError ? err.code : undefined)

// Respons gagal (bukan 2xx) diubah menjadi ApiError dengan aturan yang sama seperti callApi.
async function failFrom(res: Response): Promise<never> {
  const data: unknown = await res.json().catch(() => null)
  const err = (data ?? {}) as { code?: string; message?: string }
  if (res.status === 401) onUnauthorized?.()
  if (!err.code) throw new ApiError(res.status, 'API_UNAVAILABLE', UNAVAILABLE_MESSAGE)
  throw new ApiError(res.status, err.code, err.message ?? UNAVAILABLE_MESSAGE)
}

const authHeader = (): Record<string, string> => (bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {})

// Unggah satu berkas sebagai multipart/form-data dengan field "file" (API-K04-06).
// Content-Type tidak diisi manual agar peramban menambahkan boundary multipart.
export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const form = new FormData()
  form.append('file', file, file.name)
  let res: Response
  try {
    res = await fetch(path, { method: 'POST', headers: authHeader(), body: form })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_MESSAGE)
  }
  if (res.ok) return (await res.json()) as T
  return failFrom(res)
}

// Mengambil berkas biner yang butuh token (lampiran), karena tautan biasa tidak membawa header Authorization.
export async function fetchBlob(path: string): Promise<Blob> {
  let res: Response
  try {
    res = await fetch(path, { headers: authHeader() })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_MESSAGE)
  }
  if (res.ok) return res.blob()
  return failFrom(res)
}
