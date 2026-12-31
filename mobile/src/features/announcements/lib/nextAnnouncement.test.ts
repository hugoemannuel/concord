import { nextAnnouncement, seenIdOf } from './nextAnnouncement'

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

describe('anúncio por conta', () => {
  const porConta = { id: 'p', perAccount: true as const }
  const next = (seen: string[], accountId?: string) => nextAnnouncement([porConta, b], seen, { natalOn: false, apoioOpen: false, retrospectivaOpen: false, accountId })

  it('visto por uma conta, ainda aparece uma vez para a outra', () => {
    expect(seenIdOf(porConta, 'u1')).toBe('p:u1')
    expect(seenIdOf(b, 'u1')).toBe('b')
    expect(next(['p:u1'], 'u1')).toBe(b)
    expect(next(['p:u1'], 'u2')).toBe(porConta)
  })
})
