// Regras da mesa de sons no app (paridade com frontend/.../call/store/soundboardStore.ts e lib/soundboardSections.ts).
import type { CallKind, CallPhase } from '../../call/lib/callTypes'

export interface NamedSound {
  id: string
  name: string
}

export interface SoundGroup<S> {
  server_id: string
  server_name: string
  sounds: S[]
}

export interface SoundSection<S> {
  serverId: string
  serverName: string
  sounds: S[]
}

/** Toca o som que alguém tocou? Ensurdecido, pessoa silenciada para mim ou volume 0: não. */
export function shouldPlay({ deafened, localMuted, volume }: { deafened: boolean; localMuted: boolean; volume: number }): boolean {
  return !deafened && !localMuted && volume > 0
}

/** Quanto tempo o selo fica no quadro de quem tocou (igual ao desktop). */
export function badgeDurationMs(durationMs: number): number {
  return Math.min(Math.max(durationMs || 3000, 500), 16_000) + 350
}

export type TriggerCheck = 'ok' | 'no-call' | 'muted'

/** Dá para tocar? Só em chamada de canal ativa; com o microfone no mudo ou ensurdecido, não. */
export function canTrigger(s: { phase: CallPhase; kind: CallKind | null; callId: string | null; muted: boolean; deafened: boolean }): TriggerCheck {
  if (s.phase !== 'active' || s.kind !== 'channel' || !s.callId) return 'no-call'
  return s.muted || s.deafened ? 'muted' : 'ok'
}

export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

const matching = <S extends NamedSound>(items: S[], query: string): S[] => (query ? items.filter((s) => normalizeSearch(s.name).includes(query)) : items)

/** Favoritos e uma seção por servidor (o da chamada primeiro), sem repetir o que já é favorito. */
export function soundboardLayout<S extends NamedSound, F extends NamedSound>({
  groups,
  favorites,
  callServerId,
  search
}: {
  groups: SoundGroup<S>[]
  favorites: F[]
  callServerId: string | null
  search: string
}): { favorites: F[]; sections: SoundSection<S>[] } {
  const query = normalizeSearch(search.trim())
  const favoriteIds = new Set(favorites.map((f) => f.id))
  const ordered = [...groups.filter((g) => g.server_id === callServerId), ...groups.filter((g) => g.server_id !== callServerId)]
  const sections = ordered
    .map((g) => ({ serverId: g.server_id, serverName: g.server_name, sounds: matching(g.sounds.filter((s) => !favoriteIds.has(s.id)), query) }))
    .filter((section) => section.sounds.length > 0)
  return { favorites: matching(favorites, query), sections }
}
