import {
  gamePayloadFor,
  itemKey,
  listeningPayloadFor,
  seenLabel,
  shownItem,
  type ActivityItemKind,
  type ActivityItemPrefs,
  type ActivityPrefs,
  type DetectedGame
} from './activityPrefs'
import type { DetectedTrack, ListeningActivity } from './listeningActivity'
import { sanitizeListening } from './listeningActivity'
import { activityElapsed, sanitizeActivity, type PresenceActivity } from './presenceActivity'

// Configurações → Atividade: as linhas da lista e a prévia "Como os outros te
// veem", a partir das escolhas e do que roda agora. Puro.

export type ActivityFilter = 'todos' | ActivityItemKind

export interface LiveActivity {
  game: DetectedGame | null
  track: DetectedTrack | null
}

export interface ActivityRow {
  key: string
  kind: ActivityItemKind
  name: string
  live: boolean
  status: string
  item: ActivityItemPrefs
}

const LIVE_STATUS: Record<ActivityItemKind, string> = {
  jogo: 'Jogando agora',
  app: 'Usando agora',
  musica: 'Tocando agora'
}

function isLive(item: ActivityItemPrefs, live: LiveActivity): boolean {
  if (item.kind === 'jogo') return live.game?.name === item.name && (live.game.kind ?? 'game') === 'game'
  if (item.kind === 'app') return live.game?.name === item.name && live.game.kind === 'app'
  return live.track?.app === item.name
}

function statusOf(item: ActivityItemPrefs, live: boolean, now: number): string {
  const base = live ? LIVE_STATUS[item.kind] : seenLabel(item.lastSeen, now)
  if (item.on) return base
  return `Escondido · ${base.charAt(0).toLowerCase()}${base.slice(1)}`
}

/** Itens já vistos neste computador: rodando agora primeiro, depois o mais recente. */
export function activityRows(
  prefs: ActivityPrefs,
  live: LiveActivity,
  filter: ActivityFilter,
  query: string,
  now: number
): ActivityRow[] {
  const q = query.trim().toLowerCase()
  return Object.entries(prefs.items)
    .filter(([, item]) => filter === 'todos' || item.kind === filter)
    .filter(([, item]) => !q || item.name.toLowerCase().includes(q))
    .map(([key, item]) => {
      const running = isLive(item, live)
      return {
        key,
        kind: item.kind,
        name: item.name,
        live: running,
        status: statusOf(item, running, now),
        item
      }
    })
    .sort((a, b) => Number(b.live) - Number(a.live) || b.item.lastSeen - a.item.lastSeen)
}

export function filterCounts(prefs: ActivityPrefs): Record<ActivityFilter, number> {
  const items = Object.values(prefs.items)
  return {
    todos: items.length,
    jogo: items.filter((i) => i.kind === 'jogo').length,
    app: items.filter((i) => i.kind === 'app').length,
    musica: items.filter((i) => i.kind === 'musica').length
  }
}

/** O que os outros veem agora: o mesmo que seria enviado ao servidor. */
export function previewOf(
  prefs: ActivityPrefs,
  live: LiveActivity,
  now: number
): { game: PresenceActivity | null; listening: ListeningActivity | null } {
  const game = sanitizeActivity(gamePayloadFor(live.game, prefs, now))
  const sent = listeningPayloadFor(live.track, prefs, now)
  const position = typeof sent?.position_ms === 'number' ? sent.position_ms : 0
  const listening = sent ? sanitizeListening({ ...sent, started_at: now - position }) : null
  return { game, listening }
}

export interface QuickItem {
  key: string
  kind: ActivityItemKind
  name: string
  /** "há 23 min", a música ou "Escondido". */
  detail: string
  hidden: boolean
}

/** O atalho da barra do usuário: o jogo e a música rodando agora. */
export function quickItems(prefs: ActivityPrefs, live: LiveActivity, now: number): QuickItem[] {
  const list: QuickItem[] = []
  if (live.game) {
    const kind: ActivityItemKind = live.game.kind === 'app' ? 'app' : 'jogo'
    const hidden = !shownItem(prefs, kind, live.game.name)
    const detail = hidden ? 'Escondido' : activityElapsed(live.game.startedAt, now)
    list.push({
      key: itemKey(kind, live.game.name),
      kind,
      name: live.game.name,
      detail,
      hidden
    })
  }
  if (live.track) {
    const hidden = !shownItem(prefs, 'musica', live.track.app)
    const detail = hidden ? 'Escondido' : live.track.title
    list.push({
      key: itemKey('musica', live.track.app),
      kind: 'musica',
      name: live.track.app,
      detail,
      hidden
    })
  }
  return list
}
