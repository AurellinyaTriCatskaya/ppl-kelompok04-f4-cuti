import { useNavigate } from 'react-router'
import { Button } from '../atoms/button'
import { StatePanel } from '../organisms/state-panel'
import { useSession } from '../../lib/session'

/** Keadaan 401. "Login kembali": mode seed memasang ulang akun uji; mode f1 kembali ke halaman login Kelompok 1. */
export function SessionExpired() {
  const { account, authSource, switchAccount, signOut } = useSession()
  const navigate = useNavigate()

  function login() {
    if (authSource === 'f1') return signOut()
    switchAccount(account.token)
    navigate('/cuti', { replace: true })
  }

  return (
    <StatePanel
      title="Sesi berakhir, silakan login kembali."
      description="Isian yang belum terkirim tidak disimpan."
      action={
        <Button variant="primary" onClick={login}>
          Login kembali
        </Button>
      }
    />
  )
}
