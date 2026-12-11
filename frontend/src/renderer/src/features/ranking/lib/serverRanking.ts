import type { RankedServerLevel } from '../../serverlevel/lib/serverLevelUpStart'
import type { MyServerRank, ServerRankingEntry } from '../api/serverRanking'

export type RankingTab = 'pessoas' | 'servidores'

const TABS: readonly RankingTab[] = ['pessoas', 'servidores']

/** Endereço da aba Servidores (o anúncio do rank abre direto nela). */
export const SERVER_RANKING_PATH = '/ranking?aba=servidores'

export function rankingTabFromSearch(search: string): RankingTab {
  return new URLSearchParams(search).get('aba') === 'servidores' ? 'servidores' : 'pessoas'
}

/** Pessoas é o padrão: fica sem parâmetro na URL. */
export const tabSearch = (tab: RankingTab): string => (tab === 'servidores' ? '?aba=servidores' : '')

/** Teclado do tablist: setas andam em círculo, Home e End vão às pontas. */
export function nextTab(tab: RankingTab, key: string): RankingTab | null {
  const i = TABS.indexOf(tab)
  if (key === 'ArrowRight') return TABS[(i + 1) % TABS.length]
  if (key === 'ArrowLeft') return TABS[(i - 1 + TABS.length) % TABS.length]
  if (key === 'Home') return TABS[0]
  if (key === 'End') return TABS[TABS.length - 1]
  return null
}

/** Oculto vem sem server_id: a posição desempata a chave da lista. */
export const serverEntryKey = (e: ServerRankingEntry): string => e.server_id || `oculto-${e.position}`

const PODIUM_SIZE = 3

export function splitServerRanking(entries: ServerRankingEntry[]): {
  podium: ServerRankingEntry[]
  rest: ServerRankingEntry[]
} {
  return { podium: entries.slice(0, PODIUM_SIZE), rest: entries.slice(PODIUM_SIZE) }
}

export interface ServerPodiumSlot {
  entry: ServerRankingEntry
  place: 1 | 2 | 3
}

/** Ordem de tela do pódio: 2º, 1º, 3º (o campeão no meio). */
export function podiumOrder(podium: ServerRankingEntry[]): ServerPodiumSlot[] {
  const slot = (i: number): ServerPodiumSlot[] =>
    podium[i] ? [{ entry: podium[i], place: (i + 1) as 1 | 2 | 3 }] : []
  return [...slot(1), ...slot(0), ...slot(2)]
}

export const mineText = (m: MyServerRank): string => `${m.name} · ${m.position}º`

export const membersText = (n: number): string => (n === 1 ? '1 membro' : `${n.toLocaleString('pt-BR')} membros`)

export const HIDDEN_SERVER_NAME = 'Servidor oculto'

/** O que a animação do nível precisa; oculto (sem id) não abre nada. */
export function rankedLevelOf(e: ServerRankingEntry): RankedServerLevel | null {
  if (e.hidden || !e.server_id) return null
  return { serverId: e.server_id, level: e.level, name: e.name, iconUrl: e.icon_url }
}
