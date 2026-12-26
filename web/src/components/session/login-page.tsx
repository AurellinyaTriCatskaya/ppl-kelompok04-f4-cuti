import { useState, type FormEvent } from 'react'
import { Button } from '../atoms/button'
import { FieldLabel } from '../atoms/field-label'
import { inputClass } from '../../lib/input-style'

type LoginPageProps = {
  onLogin: (username: string, password: string) => Promise<void>
}

/** Halaman masuk saat layanan F-4 memakai login Kelompok 1 (AUTH_SOURCE=f1). */
export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Isi username dan password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onLogin(username.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-xl border border-line bg-white p-6 shadow-popover">
        <p className="text-lg font-semibold text-ink-strong">ERP Anaheim Nimbus</p>
        <p className="mb-6 text-sm text-ink-muted">Masuk dengan akun dari layanan identitas (Kelompok 1).</p>

        <div className="mb-4">
          <FieldLabel htmlFor="login-username" required>
            Username atau email
          </FieldLabel>
          <input
            id="login-username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={inputClass(Boolean(error))}
          />
        </div>
        <div className="mb-5">
          <FieldLabel htmlFor="login-password" required>
            Password
          </FieldLabel>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass(Boolean(error))}
          />
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" loading={busy} loadingLabel="Memeriksa...">
          Masuk
        </Button>
      </form>
    </main>
  )
}
