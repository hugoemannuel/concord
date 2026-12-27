import { describe, expect, it } from 'vitest'
import { nextAnnouncement } from './nextAnnouncement'

const a = { id: 'a' }
const b = { id: 'b' }

describe('nextAnnouncement', () => {
  it('o primeiro da lista que ainda não foi visto', () => {
    expect(nextAnnouncement([a, b], [])).toBe(a)
    expect(nextAnnouncement([a, b], ['a'])).toBe(b)
  })

  it('nada pendente', () => {
    expect(nextAnnouncement([a], ['a'])).toBeNull()
    expect(nextAnnouncement([], [])).toBeNull()
  })
})

describe('nextAnnouncement com condição', () => {
  const ctx = { apoioOpen: false, natalOn: false }
  const soComApoio = { id: 'apoio', available: (c: { apoioOpen: boolean }) => c.apoioOpen }

  it('fora da condição fica de fora (e não trava os seguintes)', () => {
    expect(nextAnnouncement([soComApoio, b], [], ctx)).toBe(b)
  })

  it('dentro da condição aparece na ordem', () => {
    expect(nextAnnouncement([soComApoio, b], [], { apoioOpen: true, natalOn: false })).toBe(soComApoio)
  })
})

describe('nextAnnouncement com data de novidade', () => {
  const novidade = { id: 'novidade', news: '2026-12-10' }
  const next = (accountCreatedAt?: string): string | undefined =>
    nextAnnouncement([novidade, b], [], { apoioOpen: false, natalOn: false, accountCreatedAt })?.id

  it('o dia começa à meia-noite de Brasília', () => {
    expect(next('2026-12-10T02:59:59.999999Z')).toBe('novidade')
    expect(next('2026-12-10T03:00:00Z')).toBe('b')
    expect(next('2026-12-09T23:59:59-03:00')).toBe('novidade')
    expect(next('2026-12-10T00:00:00-03:00')).toBe('b')
  })

  it('anúncio lançado depois aparece para quem criou a conta antes dele', () => {
    const futuro = { id: 'futuro', news: '2027-02-01' }
    const ctx = { apoioOpen: false, natalOn: false, accountCreatedAt: '2026-12-27T15:00:00Z' }
    expect(nextAnnouncement([novidade, futuro], [], ctx)).toBe(futuro)
  })

  it('sem data da conta (ou ilegível) mostra', () => {
    for (const at of [undefined, '', 'ontem']) expect(next(at)).toBe('novidade')
  })
})
