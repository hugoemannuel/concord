import type { RankedServerLevel } from '../../serverlevel/lib/serverLevelUpStart'
import type { ServerArt } from '../../serverprofile/api/serverProfile'
import { resolveArt } from '../../serverprofile/lib/serverArt'
import type { MyServerRank, ServerRankingEntry } from '../api/serverRanking'

// Cópia adaptada de frontend/.../features/ranking/lib/serverRanking.ts (ADR 0021).

export type RankingTab = 'pessoas' | 'servidores'

/** Rota da aba Servidores (o anúncio do rank abre direto nela). */
export const SERVER_RANKING_ROUTE = '/ranking?aba=servidores'

/** A aba vinda do parâmetro `aba` da rota (o Expo Router pode mandar lista). */
export function rankingTabFromParam(aba: string | string[] | undefined): RankingTab {
  const value = Array.isArray(aba) ? aba[0] : aba
  return value === 'servidores' ? 'servidores' : 'pessoas'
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

/** O banner do servidor; oculto, sem banner ou servidor da Salinha antigo: null. */
export const bannerOf = (e: ServerRankingEntry): ServerArt | null => (e.hidden ? null : resolveArt(e.banner ?? undefined))

export const mineText = (m: MyServerRank): string => `${m.name} · ${m.position}º`

export const membersText = (n: number): string => (n === 1 ? '1 membro' : `${n.toLocaleString('pt-BR')} membros`)

export const HIDDEN_SERVER_NAME = 'Servidor oculto'

/** O que a animação do nível precisa; oculto (sem id) não abre nada. */
export function rankedLevelOf(e: ServerRankingEntry): RankedServerLevel | null {
  if (e.hidden || !e.server_id) return null
  return { serverId: e.server_id, level: e.level, name: e.name, iconUrl: e.icon_url }
}

/** Linha que abre o pedido de entrada (#783): servidor visível de que não sou membro. */
export const canAskToJoin = (e: ServerRankingEntry): boolean => !e.hidden && !e.is_member && e.server_id !== ''
