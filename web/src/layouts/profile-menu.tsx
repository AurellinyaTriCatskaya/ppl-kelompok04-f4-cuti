import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import iconKeluar from '../assets/icons/keluar.svg'
import iconPengaturan from '../assets/icons/pengaturan-akun.svg'
import iconProfil from '../assets/icons/profil-saya.svg'
import { initialsOf } from '../lib/initials'
import { useSession, type Account } from '../lib/session'
import { useAccountSwitch } from './use-account-switch'

const COMPANY = 'PT Anaheim Nimbus Universal'

function Avatar({ name, size, className = '' }: { name: string; size: 32 | 36; className?: string }) {
  const box = size === 36 ? 'size-9 text-xs' : 'size-8 text-[11px] tracking-[0.025em]'
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${box} ${className}`}>
      {initialsOf(name)}
    </span>
  )
}

function AccountOption({ account, active, onPick }: { account: Account; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={active}
      onClick={onPick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left ${active ? 'bg-nav-active' : 'hover:bg-field'}`}
    >
      <Avatar name={account.name} size={32} className="bg-ink-strong" />
      <span className="min-w-0">
        <span className={`block truncate text-[13px] leading-[19.5px] ${active ? 'font-semibold text-navy' : 'font-medium text-ink-strong'}`}>
          {account.name}
        </span>
        <span className="block truncate text-[11px] leading-[16.5px] text-ink-muted">{account.roleLabel}</span>
      </span>
    </button>
  )
}

const MENU_LINK = 'flex h-[35.5px] items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-soft hover:bg-field'

/**
 * Bilah atas kanan (board Figma "Profile account" dan "Dropdown Switch Account Demo"): avatar, nama dan peran;
 * di ponsel hanya avatar. Menu berisi profil aktif, Profil Saya, Pengaturan Akun, daftar Ganti akun (akun uji
 * pengganti login Kelompok 1) dan Keluar.
 */
export function ProfileMenu() {
  const { account, accounts, signOut } = useSession()
  const switchTo = useAccountSwitch()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function pick(token: string) {
    setOpen(false)
    if (token !== account.token) switchTo(token)
  }

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-label={`Menu akun ${account.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-field md:px-1.5"
      >
        <Avatar name={account.name} size={32} className="bg-[#17233b] max-md:ring-[3px] max-md:ring-line" />
        <span className="hidden min-w-0 text-left md:block">
          <span className="block truncate text-[13px] leading-[16.25px] font-semibold text-ink-strong">{account.name}</span>
          <span className="block truncate text-[11px] leading-[13.75px] text-ink-muted">{account.roleLabel}</span>
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menu akun"
          className="absolute top-full right-0 z-40 mt-2 max-h-[calc(100vh-5rem)] w-72 overflow-y-auto rounded-xl border border-line bg-white py-2 shadow-popover"
        >
          <div className="flex items-center gap-2.5 border-b border-line-faint px-3.5 pt-2.5 pb-[11px]">
            <Avatar name={account.name} size={36} className="bg-[#17233b]" />
            <div className="min-w-0">
              <p className="truncate text-[13px] leading-[19.5px] font-semibold text-ink-strong">{account.name}</p>
              <p className="truncate text-[11px] leading-[16.5px] text-ink-muted">
                {account.roleLabel} · {COMPANY}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-0.5 px-1.5 pt-1.5 pb-2.5">
            <Link role="menuitem" to="/profil" onClick={() => setOpen(false)} className={MENU_LINK}>
              <img src={iconProfil} alt="" width={16} height={16} />
              Profil Saya
            </Link>
            <Link role="menuitem" to="/pengaturan" onClick={() => setOpen(false)} className={MENU_LINK}>
              <img src={iconPengaturan} alt="" width={16} height={16} />
              Pengaturan Akun
            </Link>
          </div>

          {/* Ganti akun hanya untuk akun uji (mode seed). Dengan login Kelompok 1 daftar ini kosong: pakai Keluar lalu masuk lagi. */}
          {accounts.length > 0 && (
            <>
              <div className="border-t border-line-faint" />
              <p className="px-3.5 pt-2.5 pb-1.5 text-[11px] leading-[16.5px] font-semibold tracking-[0.05em] text-ink-faint uppercase">
                Ganti akun
              </p>
              <div role="group" aria-label="Ganti akun" className="flex flex-col gap-0.5 px-1.5 pt-0.5 pb-1.5">
                {accounts.map((a) => (
                  <AccountOption key={a.token} account={a} active={a.token === account.token} onPick={() => pick(a.token)} />
                ))}
              </div>
            </>
          )}

          <div className="border-t border-line-faint" />
          <div className="px-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                signOut()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 pt-3 pb-1.5 text-xs leading-[18px] font-medium text-red-600 hover:bg-danger-soft"
            >
              <img src={iconKeluar} alt="" width={14} height={14} />
              Keluar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
