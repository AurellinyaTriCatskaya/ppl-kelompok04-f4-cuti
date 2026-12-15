import { useEffect, type MouseEvent } from 'react'
import { IconClose } from '../components/atoms/icons'
import { NavMenu } from '../components/navigation/nav-menu'
import { AccountSwitcher } from './account-switcher'

type AppNavProps = {
  open: boolean
  onClose: () => void
}

function Brand() {
  return (
    <>
      <p className="text-[17px] leading-snug font-bold tracking-[-0.025em] text-ink">ERP Anaheim Nimbus</p>
      <p className="mt-1 text-xs text-ink-faint">PT Anaheim Nimbus Universal</p>
    </>
  )
}

/**
 * Sidebar 256px di layar lebar. Di layar sempit (ponsel) menjadi laci yang dibuka tombol menu di bilah atas;
 * laci juga memuat pilihan akun uji karena bilah atas ponsel tidak cukup lebar.
 */
export function AppNav({ open, onClose }: AppNavProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Memilih menu di laci langsung menutup laci.
  const closeOnLink = (e: MouseEvent) => (e.target as HTMLElement).closest('a') && onClose()

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-line bg-white md:block">
        <div className="border-b border-line-faint px-6 pt-5 pb-5">
          <Brand />
        </div>
        <NavMenu />
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 md:hidden">
          <button type="button" aria-label="Tutup menu" onClick={onClose} className="absolute inset-0 bg-slate-500/60" />
          <aside
            id="menu-ponsel"
            aria-label="Menu"
            onClick={closeOnLink}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col overflow-y-auto bg-white shadow-popover"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line-faint px-6 pt-5 pb-5">
              <div>
                <Brand />
              </div>
              <button type="button" aria-label="Tutup menu" onClick={onClose} className="-mr-2 rounded-lg p-2 text-ink-muted hover:bg-field">
                <IconClose size={18} />
              </button>
            </div>
            <NavMenu />
            <div className="mt-auto border-t border-line-faint px-6 py-5">
              <p className="mb-2 text-xs text-ink-faint">Masuk sebagai (akun uji)</p>
              <AccountSwitcher />
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
