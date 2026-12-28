import type { PresenceStatus } from '../../friends/lib/presenceStatus'

export interface PresenceMaps {
  /** Está online (de qualquer jeito): é o que separa a lista de membros em grupos. */
  presence: Record<string, boolean>
  statuses: Record<string, PresenceStatus>
}

/** Junta o que mudou; se nada mudou, devolve o mesmo objeto. */
function merged<T>(map: Record<string, T>, news: [string, T][]): Record<string, T> {
  const changed = news.filter(([id, value]) => map[id] !== value)
  return changed.length === 0 ? map : { ...map, ...Object.fromEntries(changed) }
}

/**
 * Presença com os status novos. Quem só ficou ausente continua online: o mapa `presence`
 * não muda, e a lista de membros (que o assina inteiro) não é remontada por isso.
 */
export function withPresence(maps: PresenceMaps, news: Record<string, PresenceStatus>): PresenceMaps {
  const entries = Object.entries(news)
  return {
    presence: merged(maps.presence, entries.map(([id, status]) => [id, status !== 'offline'])),
    statuses: merged(maps.statuses, entries)
  }
}
