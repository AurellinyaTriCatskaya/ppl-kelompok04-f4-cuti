import { useCallback, useState } from 'react'
import { Outlet } from 'react-router'
import { SessionExpired } from '../components/session/session-expired'
import { useSession } from '../lib/session'
import { AppHeader } from './app-header'
import { AppNav } from './app-nav'
import { NoticeSlot } from './notice-slot'

/** Cangkang halaman: sidebar (laci di ponsel), bilah atas, pesan halaman, lalu isi halaman (atau layar sesi berakhir). */
export function AppLayout() {
  const { account, expired } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  return (
    <div className="flex min-h-screen">
      <AppNav open={menuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader menuOpen={menuOpen} onMenu={() => setMenuOpen(true)} />
        <main className="w-full max-w-[1280px] p-4 md:p-8">
          <NoticeSlot />
          {/* key: seluruh halaman dimuat ulang saat akun uji diganti. */}
          {expired ? <SessionExpired /> : <Outlet key={account.token} />}
        </main>
      </div>
    </div>
  )
}
