import { describe, expect, it } from 'vitest'
import { initialsOf } from './initials'

describe('initialsOf', () => {
  it('mengambil huruf pertama dari dua kata pertama', () => {
    expect(initialsOf('Sandy Walsh')).toBe('SW')
    expect(initialsOf('Akun uji EMP-999')).toBe('AU')
  })

  it('satu kata menjadi satu huruf, spasi berlebih diabaikan', () => {
    expect(initialsOf('  bima ')).toBe('B')
  })
})
