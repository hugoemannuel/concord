import { nextAnnouncement } from './nextAnnouncement'
import type { AnnouncementContext } from './types'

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

describe('nextAnnouncement com data de novidade (news)', () => {
  const lancado = { id: 'lancado', news: '2027-03-01' }
  const next = (accountCreatedAt?: string) => nextAnnouncement([lancado, b], [], { natalOn: false, apoioOpen: false, retrospectivaOpen: false, accountCreatedAt })

  it('conta criada antes da data vê; no dia ou depois, pula para o seguinte', () => {
    expect(next('2026-12-28T15:00:00Z')).toBe(lancado)
    expect(next('2027-03-01T15:00:00Z')).toBe(b)
    expect(next('2027-08-10T15:00:00Z')).toBe(b)
  })

  it('o dia vira à meia-noite de Brasília, não na de Londres', () => {
    expect(next('2027-03-01T02:59:59.999999Z')).toBe(lancado)
    expect(next('2027-03-01T03:00:00Z')).toBe(b)
    expect(next('2027-02-28T23:59:59-03:00')).toBe(lancado)
  })

  it('sem a data da conta, ou com uma que não dá para ler, não esconde nada', () => {
    expect(next(undefined)).toBe(lancado)
    expect(next('')).toBe(lancado)
    expect(next('ontem')).toBe(lancado)
  })
})

it('com `ownSeen`, a lista do aparelho não esconde: quem decide é a condição', () => {
  const own = { id: 'p', ownSeen: true as const, available: (ctx: AnnouncementContext) => Boolean(ctx.phoneActivity) }
  const next = (phoneActivity: boolean) => nextAnnouncement([own, b], ['p'], { natalOn: false, apoioOpen: false, retrospectivaOpen: false, phoneActivity })
  expect(next(true)).toBe(own)
  expect(next(false)).toBe(b)
})
