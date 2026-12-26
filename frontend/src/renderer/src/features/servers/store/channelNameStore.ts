import { create } from 'zustand'
import { LIST_MAX_AGE_MS } from '../../../shared/lib/listLoader'

// Nomes dos canais por servidor para o painel "Voz conectada". O serverStore
// só tem os canais do servidor aberto; a chamada continua quando você vai para
// outro servidor ou para as DMs, e o painel ainda precisa do nome.

/** Validade da lista quando algum aviso de canal renomeado pode ter se perdido. */
export const CHANNEL_NAMES_TTL_MS = 60_000

/**
 * Hora de buscar de novo? `liveSince` = desde quando o WebSocket está aberto. Se
 * já estava quando a lista chegou, channel:update e companhia avisam e invalidam:
 * resta a rede de segurança.
 */
export function channelNamesStale(
  fetchedAt: number | undefined,
  now: number,
  liveSince: number | null
): boolean {
  if (fetchedAt === undefined) return true
  const covered = liveSince !== null && fetchedAt >= liveSince
  return now - fetchedAt >= (covered ? LIST_MAX_AGE_MS : CHANNEL_NAMES_TTL_MS)
}

interface ChannelNameState {
  /** servidor → canal → nome. */
  byServer: Record<string, Record<string, string>>
  /** Quando a lista de cada servidor chegou (sem entrada = buscar). */
  fetchedAt: Record<string, number>
  /** Quantas vezes cada servidor foi invalidado: mudou no meio da busca, a resposta é velha. */
  revision: Record<string, number>
  nameOf: (serverId: string, channelId: string) => string | null
  /** Lista completa do servidor: substitui a antiga (apagados somem). */
  learn: (serverId: string, channels: { id: string; name: string }[], now?: number) => void
  /** Um canal do servidor mudou (channel:create/update/delete): buscar de novo. */
  invalidate: (serverId: string) => void
  reset: () => void
}

export const useChannelNameStore = create<ChannelNameState>()((set, get) => ({
  byServer: {},
  fetchedAt: {},
  revision: {},
  nameOf: (serverId, channelId) => get().byServer[serverId]?.[channelId] ?? null,
  learn: (serverId, channels, now = Date.now()) =>
    set((s) => ({
      byServer: {
        ...s.byServer,
        [serverId]: Object.fromEntries(channels.map((c) => [c.id, c.name]))
      },
      fetchedAt: { ...s.fetchedAt, [serverId]: now }
    })),
  invalidate: (serverId) =>
    set((s) => {
      const revision = { ...s.revision, [serverId]: (s.revision[serverId] ?? 0) + 1 }
      if (!(serverId in s.fetchedAt)) return { revision }
      const fetchedAt = { ...s.fetchedAt }
      delete fetchedAt[serverId]
      return { revision, fetchedAt }
    }),
  reset: () => set({ byServer: {}, fetchedAt: {} })
}))
