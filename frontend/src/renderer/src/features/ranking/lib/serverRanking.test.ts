import { describe, expect, it } from 'vitest'
import type { ServerRankingEntry } from '../api/serverRanking'
import {
  SERVER_RANKING_PATH,
  rankedLevelOf,
  mineText,
  nextTab,
  podiumOrder,
  rankingTabFromSearch,
  serverEntryKey,
  splitServerRanking,
  tabSearch
} from './serverRanking'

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

describe('abas do rank', () => {
  it('lê a aba da URL', () => {
    expect(rankingTabFromSearch('?aba=servidores')).toBe('servidores')
    expect(rankingTabFromSearch('')).toBe('pessoas')
    expect(rankingTabFromSearch('?aba=x')).toBe('pessoas')
  })

  it('escreve a aba na URL (pessoas é o padrão, sem parâmetro)', () => {
    expect(tabSearch('servidores')).toBe('?aba=servidores')
    expect(tabSearch('pessoas')).toBe('')
    expect(SERVER_RANKING_PATH).toBe('/ranking?aba=servidores')
  })

  it('setas, Home e End trocam a aba; outras teclas não', () => {
    expect(nextTab('pessoas', 'ArrowRight')).toBe('servidores')
    expect(nextTab('servidores', 'ArrowRight')).toBe('pessoas')
    expect(nextTab('pessoas', 'ArrowLeft')).toBe('servidores')
    expect(nextTab('servidores', 'Home')).toBe('pessoas')
    expect(nextTab('pessoas', 'End')).toBe('servidores')
    expect(nextTab('pessoas', 'a')).toBeNull()
  })
})

describe('linhas de servidor', () => {
  it('chave estável mesmo para dois ocultos (sem server_id)', () => {
    const a = entry(3, { hidden: true, server_id: '' })
    const b = entry(6, { hidden: true, server_id: '' })
    expect(serverEntryKey(a)).toBe('oculto-3')
    expect(serverEntryKey(b)).toBe('oculto-6')
    expect(serverEntryKey(entry(1))).toBe('s1')
  })

  it('separa pódio e resto e ordena o pódio 2º, 1º, 3º', () => {
    const { podium, rest } = splitServerRanking([1, 2, 3, 4, 5].map((p) => entry(p)))
    expect(podium.map((e) => e.position)).toEqual([1, 2, 3])
    expect(rest.map((e) => e.position)).toEqual([4, 5])
    expect(podiumOrder(podium).map((s) => [s.entry.position, s.place])).toEqual([
      [2, 2],
      [1, 1],
      [3, 3]
    ])
    expect(podiumOrder([entry(1)]).map((s) => s.place)).toEqual([1])
  })

  it('texto dos meus servidores', () => {
    expect(mineText({ server_id: 'a', name: 'Salinha', icon_url: null, position: 2, level: 9, xp: 5 })).toBe('Salinha · 2º')
  })
})

describe('rankedLevelOf', () => {
  const base = { position: 1, server_id: 's1', name: 'BH RX', icon_url: 'a.gif', hidden: false, is_member: false, member_count: 3, level: 10, xp: 9 }
  it('visível: o que a animação precisa', () => {
    expect(rankedLevelOf(base)).toEqual({ serverId: 's1', level: 10, name: 'BH RX', iconUrl: 'a.gif' })
  })
  it('oculto (sem id): nada', () => {
    expect(rankedLevelOf({ ...base, hidden: true, server_id: '', name: '', icon_url: null })).toBeNull()
  })
})
