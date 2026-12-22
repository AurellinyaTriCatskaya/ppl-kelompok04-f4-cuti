import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { AlertBanner } from '../components/molecules/alert-banner'
import { useNoticeSlot } from '../lib/notice'
import { useSession } from '../lib/session'

const SUCCESS_MS = 6000

/** Tempat pesan halaman di atas isi; pesan berhasil hilang sendiri, pesan gagal menunggu ditutup. */
export function NoticeSlot() {
  const { notice, dismiss, onNavigate } = useNoticeSlot()
  const { key } = useLocation()
  const { account } = useSession()
  const firstKey = useRef(key)
  const lastToken = useRef(account.token)

  useEffect(() => {
    if (key !== firstKey.current) onNavigate()
    firstKey.current = key
  }, [key, onNavigate])

  // Pesan milik akun sebelumnya (misalnya penolakan Rina) tidak boleh terbawa setelah ganti akun di halaman yang sama.
  useEffect(() => {
    if (account.token !== lastToken.current) dismiss()
    lastToken.current = account.token
  }, [account.token, dismiss])

  useEffect(() => {
    if (notice?.kind !== 'success') return
    const timer = window.setTimeout(dismiss, SUCCESS_MS)
    return () => window.clearTimeout(timer)
  }, [notice, dismiss])

  if (!notice) return null
  return <AlertBanner key={notice.id} notice={notice} onClose={dismiss} />
}
