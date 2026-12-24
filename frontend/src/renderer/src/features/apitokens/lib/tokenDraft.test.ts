import { describe, expect, it } from 'vitest'
import {
  EMPTY_DRAFT,
  EXPIRY_OPTIONS,
  hasTokenErrors,
  tokenDraftErrors,
  usedLabel
} from './tokenDraft'

describe('rascunho do token', () => {
  it('começa sem permissão nenhuma e vencendo em 90 dias', () => {
    expect(EMPTY_DRAFT).toEqual({ name: '', scopes: [], expiresInDays: 90 })
    expect(EXPIRY_OPTIONS.map((o) => o.value)).toEqual([7, 30, 90, 365, 0])
  })

  it('pede nome (até 64 letras) e pelo menos uma permissão', () => {
    expect(tokenDraftErrors({ ...EMPTY_DRAFT, name: '  ' })).toEqual({
      name: 'Dê um nome ao token.',
      scopes: 'Marque pelo menos uma permissão.'
    })
    const ok = { ...EMPTY_DRAFT, name: 'Backup', scopes: ['perfil.ler'] }
    expect(tokenDraftErrors(ok)).toEqual({ name: null, scopes: null })
    expect(hasTokenErrors(tokenDraftErrors(ok))).toBe(false)
    expect(hasTokenErrors(tokenDraftErrors({ ...ok, scopes: [] }))).toBe(true)
    expect(tokenDraftErrors({ ...ok, name: 'a'.repeat(65) }).name).toBe('Use até 64 letras.')
    // Conta como o servidor: por caractere, não por unidade UTF-16.
    expect(tokenDraftErrors({ ...ok, name: '😀'.repeat(64) }).name).toBeNull()
  })
})

describe('usedLabel', () => {
  const now = Date.parse('2026-12-23T13:00:00Z')
  it('último uso ou nunca usado', () => {
    expect(usedLabel(undefined, now)).toBe('Nunca usado')
    expect(usedLabel('2026-12-23T10:00:00Z', now)).toBe('Usado há 3 h')
  })
})
