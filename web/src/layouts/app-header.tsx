import { useLocation } from 'react-router'
import { IconMenu } from '../components/atoms/icons'
import { HEADER_TITLE } from '../components/navigation/menu-items'
import { useSession } from '../lib/session'
import { AccountSwitcher } from './account-switcher'

type AppHeaderProps = {
  menuOpen: boolean
  onMenu: () => void
}

/**
 * Bilah atas 64px: nama menu aktif di kiri, nama dan peran pengguna di kanan.
 * Di ponsel ada tombol menu dan nama aplikasi; pilihan akun uji pindah ke laci menu.
 */
export function AppHeader({ menuOpen, onMenu }: AppHeaderProps) {
  const { account } = useSession()
  const title = HEADER_TITLE[useLocation().pathname.split('/')[1]] ?? 'Cuti'

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Buka menu"
          aria-expanded={menuOpen}
          aria-controls="menu-ponsel"
          onClick={onMenu}
          className="-ml-2 rounded-lg p-2 text-ink hover:bg-field md:hidden"
        >
          <IconMenu size={20} />
        </button>
        <div className="min-w-0">
          <p className="truncate text-[11px] text-ink-faint md:hidden">ERP Anaheim Nimbus</p>
          <p className="truncate text-sm font-semibold text-ink md:font-normal md:text-ink-soft">{title}</p>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <p className="min-w-0 text-right text-sm md:text-left">
          <span className="block truncate font-bold text-ink md:inline">{account.name}</span>
          <span className="block truncate text-[11px] text-ink-dim md:inline md:text-sm">
            <span className="hidden md:inline"> · </span>
            {account.roleLabel}
          </span>
        </p>
        <div className="hidden md:block">
          <AccountSwitcher />
        </div>
      </div>
    </header>
  )
}
