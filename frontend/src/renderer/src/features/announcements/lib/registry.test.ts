import { describe, expect, it } from 'vitest'
import { nextAnnouncement } from './nextAnnouncement'
import { ANNOUNCEMENTS } from './registry'
import type { AnnouncementContext } from './types'

const TUDO_ABERTO: AnnouncementContext = { apoioOpen: true, natalOn: true, retrospectivaOpen: true }

/** Os ids na ordem em que abrem, fechando um atrás do outro. */
function fila(ctx: Partial<AnnouncementContext>): string[] {
  const seen: string[] = []
  for (;;) {
    const next = nextAnnouncement(ANNOUNCEMENTS, seen, { ...TUDO_ABERTO, ...ctx })
    if (!next) return seen
    seen.push(next.id)
  }
}

const TODOS = [
  'tema-natal-2026',
  'retrospectiva-2026',
  'rank-global-servidores',
  'campanha-apoio-coracao',
  'servidores-de-jogos',
  'cobbleverse-da-salinha',
  'salinhas-em-jogo-v2',
  'ia-cria-servidores'
]

describe('fila de anúncios por idade da conta', () => {
  it('conta nova vê só os quatro que valem para todos, na ordem', () => {
    expect(fila({ accountCreatedAt: '2026-12-27T15:00:00Z' })).toEqual([
      'campanha-apoio-coracao',
      'servidores-de-jogos',
      'salinhas-em-jogo-v2',
      'ia-cria-servidores'
    ])
  })

  it('conta nova com a campanha de apoio fechada: só os outros três', () => {
    expect(fila({ accountCreatedAt: '2026-12-27T15:00:00Z', apoioOpen: false })).toEqual([
      'servidores-de-jogos',
      'salinhas-em-jogo-v2',
      'ia-cria-servidores'
    ])
  })

  it('conta antiga vê tudo, como antes', () => {
    expect(fila({ accountCreatedAt: '2026-11-01T12:00:00Z' })).toEqual(TODOS)
  })

  it('sem a data da conta, nada é escondido', () => {
    expect(fila({})).toEqual(TODOS)
    expect(fila({ accountCreatedAt: '' })).toEqual(TODOS)
  })

  it('conta da véspera desta mudança ainda recebe o convite da retrospectiva', () => {
    expect(fila({ accountCreatedAt: '2026-12-26T12:00:00Z' })).toContain('retrospectiva-2026')
  })

  // Uma data errada não esconderia o anúncio de ninguém, sem avisar.
  it('toda data de novidade é um dia que existe', () => {
    const dias = ANNOUNCEMENTS.flatMap((a) => a.news ?? [])
    expect(dias.map((d) => new Date(d).toISOString().slice(0, 10))).toEqual(dias)
  })
})
