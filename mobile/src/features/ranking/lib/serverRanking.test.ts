import type { ServerRankingEntry } from '../api/serverRanking'
import { mineText, membersText, podiumOrder, rankingTabFromParam, serverEntryKey, splitServerRanking , canAskToJoin } from './serverRanking'

const entry = (position: number, over: Partial<ServerRankingEntry> = {}): ServerRankingEntry => ({
  position,
  server_id: `s${position}`,
  name: `Servidor ${position}`,
  icon_url: null,
  hidden: false,
  is_member: false,
  member_count: 10,
  level: 5,
  xp: 1000 - position,
  ...over
})

describe('rank de servidores (lógica)', () => {
  it('aba vinda da rota', () => {
    expect(rankingTabFromParam('servidores')).toBe('servidores')
    expect(rankingTabFromParam(undefined)).toBe('pessoas')
    expect(rankingTabFromParam(['servidores'])).toBe('servidores')
    expect(rankingTabFromParam('x')).toBe('pessoas')
  })

  it('chave estável para dois ocultos', () => {
    expect(serverEntryKey(entry(3, { hidden: true, server_id: '' }))).toBe('oculto-3')
    expect(serverEntryKey(entry(6, { hidden: true, server_id: '' }))).toBe('oculto-6')
    expect(serverEntryKey(entry(1))).toBe('s1')
  })

  it('pódio 2º, 1º, 3º e o resto', () => {
    const { podium, rest } = splitServerRanking([1, 2, 3, 4].map((p) => entry(p)))
    expect(podiumOrder(podium).map((s) => [s.entry.position, s.place])).toEqual([
      [2, 2],
      [1, 1],
      [3, 3]
    ])
    expect(rest.map((e) => e.position)).toEqual([4])
  })

  it('textos', () => {
    expect(mineText({ server_id: 'a', name: 'Salinha', icon_url: null, position: 2, level: 9, xp: 5 })).toBe('Salinha · 2º')
    expect(membersText(1)).toBe('1 membro')
    expect(membersText(1200)).toBe('1.200 membros')
  })
})

describe('canAskToJoin', () => {
  const base = { position: 4, server_id: 's4', name: 'Clube', icon_url: null, hidden: false, is_member: false, member_count: 3, level: 2, xp: 10 }
  it('só servidor visível de que não sou membro', () => {
    expect(canAskToJoin(base)).toBe(true)
    expect(canAskToJoin({ ...base, hidden: true, server_id: '' })).toBe(false)
    expect(canAskToJoin({ ...base, is_member: true })).toBe(false)
  })
})
