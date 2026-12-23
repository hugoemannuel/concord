import { describe, expect, it } from 'vitest'
import { nextFesta, parseFestas, type Festa } from './agenda'

const NATAL = Date.parse('2026-12-25T03:00:00Z')
const VIRADA = Date.parse('2027-01-01T03:00:00Z')
const DAY = 24 * 3_600_000
const natal: Festa = {
  id: 'natal-2026',
  kind: 'natal',
  startsAt: NATAL,
  endsAt: NATAL + DAY,
  seen: false
}
const ano: Festa = {
  id: 'ano-novo-2027',
  kind: 'ano_novo',
  startsAt: VIRADA,
  endsAt: VIRADA + DAY,
  seen: false
}

describe('a lista do servidor', () => {
  it('traz as festas e a diferença do relógio do aparelho', () => {
    const raw = {
      now: '2026-12-25T12:00:00Z',
      festas: [
        {
          id: 'natal-2026',
          kind: 'natal',
          starts_at: '2026-12-25T03:00:00Z',
          ends_at: '2026-12-26T03:00:00Z',
          seen: true
        }
      ]
    }
    // Aparelho 5 minutos adiantado.
    const list = parseFestas(raw, Date.parse('2026-12-25T12:05:00Z'))
    expect(list.offset).toBe(-300_000)
    expect(list.festas).toEqual([{ ...natal, seen: true }])
  })

  it('ignora tipo que este app não conhece e resposta estragada', () => {
    const odd = {
      id: 'pascoa',
      kind: 'pascoa',
      starts_at: '2027-03-28T03:00:00Z',
      ends_at: '2027-03-29T03:00:00Z'
    }
    const broken = { id: 'x', kind: 'natal', starts_at: 'ontem', ends_at: 'hoje' }
    expect(parseFestas({ now: 'x', festas: [odd, broken, null] }, 0)).toEqual({
      offset: 0,
      festas: []
    })
    expect(parseFestas(null, 0)).toEqual({ offset: 0, festas: [] })
  })
})

describe('qual festa e quando', () => {
  it('abre a qualquer hora do dia de Natal, uma vez só', () => {
    for (const at of [NATAL, NATAL + 9 * 3_600_000, NATAL + DAY - 1]) {
      expect(nextFesta([natal], at)).toEqual({ kind: 'now', festa: natal, countdown: 0 })
    }
    expect(nextFesta([{ ...natal, seen: true }], NATAL + 1000)).toBeNull()
    expect(nextFesta([natal], NATAL + DAY)).toBeNull()
  })

  it('na véspera espera a hora, conferindo de novo pelo menos a cada minuto', () => {
    expect(nextFesta([natal], NATAL - 3_600_000)).toEqual({ kind: 'wait', ms: 60_000 })
    expect(nextFesta([natal], NATAL - 1500)).toEqual({ kind: 'wait', ms: 1500 })
  })

  it('a virada abre 10 s antes, com o que falta para a meia-noite', () => {
    expect(nextFesta([ano], VIRADA - 12_000)).toEqual({ kind: 'wait', ms: 2000 })
    expect(nextFesta([ano], VIRADA - 10_000)).toEqual({ kind: 'now', festa: ano, countdown: 10 })
    expect(nextFesta([ano], VIRADA - 4500)).toEqual({ kind: 'now', festa: ano, countdown: 4.5 })
    expect(nextFesta([ano], VIRADA + 3_600_000)).toEqual({ kind: 'now', festa: ano, countdown: 0 })
  })

  it('com as duas na lista, vale a que vem primeiro', () => {
    expect(nextFesta([ano, natal], NATAL + 1)).toMatchObject({
      kind: 'now',
      festa: { id: 'natal-2026' }
    })
    expect(nextFesta([ano, { ...natal, seen: true }], NATAL + 1)).toEqual({
      kind: 'wait',
      ms: 60_000
    })
  })
})
