import { listeningPayload, type DetectedTrack } from './listeningActivity'

// Configurações → Atividade: o que cada pessoa escolhe mostrar (jogo a jogo,
// app a app, como cada site no PreMiD). O filtro roda aqui, antes de enviar:
// o que está escondido nem sai do computador. Puro.

export type ActivityItemKind = 'jogo' | 'app' | 'musica'

export interface ActivityItemPrefs {
  kind: ActivityItemKind
  /** Nome exibido: o do jogo (catálogo ou Steam) ou o do player. */
  name: string
  /** Unix em ms da última vez que foi detectado neste computador. */
  lastSeen: number
  on: boolean
  showTime: boolean
  /** Música: faixa, artista e álbum; false = modo discreto ("Ouvindo Spotify"). */
  showDetails: boolean
}

export interface ActivityPrefs {
  items: Record<string, ActivityItemPrefs>
  /** Interruptor geral ("Compartilhar minha atividade"). */
  sharing: boolean
  /** Unix em ms do fim da pausa; null = sem pausa. */
  pausedUntil: number | null
  /** Item reconhecido pela primeira vez começa ligado. */
  newItemsShown: boolean
  /** Jogos da Steam fora do catálogo. */
  steamOthers: boolean
  /** Tipos desligados nas opções antigas: começam escondidos na lista nova. */
  legacyHidden: Partial<Record<ActivityItemKind, true>>
}

export const DEFAULT_PREFS: ActivityPrefs = {
  items: {},
  sharing: true,
  pausedUntil: null,
  newItemsShown: true,
  steamOthers: true,
  legacyHidden: {}
}

export const PAUSE_MS = 3_600_000
const DAY_MS = 86_400_000

/** O jogo ou app como o main detecta (window.api.games). */
export interface DetectedGame {
  name: string
  /** Ausente = 'game'. */
  kind?: 'game' | 'app'
  startedAt: number
  /** Só em jogos da Steam fora do catálogo. */
  appId?: number
  iconHash?: string
}

export function itemKey(kind: ActivityItemKind, name: string): string {
  return `${kind}:${name}`
}

function newItem(
  prefs: ActivityPrefs,
  kind: ActivityItemKind,
  name: string,
  now: number
): ActivityItemPrefs {
  const on = prefs.newItemsShown && !prefs.legacyHidden[kind]
  return { kind, name, lastSeen: now, on, showTime: true, showDetails: true }
}

/** Registra que o item rodou agora (novo entra pela regra de itens novos). */
export function noteSeen(
  prefs: ActivityPrefs,
  kind: ActivityItemKind,
  name: string,
  now: number
): ActivityPrefs {
  const key = itemKey(kind, name)
  const current = prefs.items[key]
  const item = current ? { ...current, lastSeen: now } : newItem(prefs, kind, name, now)
  return { ...prefs, items: { ...prefs.items, [key]: item } }
}

export function isSharing(prefs: ActivityPrefs, now: number): boolean {
  return prefs.sharing && !(prefs.pausedUntil !== null && prefs.pausedUntil > now)
}

/** As escolhas do item, se ele aparece; null = escondido. */
export function shownItem(
  prefs: ActivityPrefs,
  kind: ActivityItemKind,
  name: string
): ActivityItemPrefs | null {
  const item = prefs.items[itemKey(kind, name)] ?? newItem(prefs, kind, name, 0)
  return item.on ? item : null
}

/** activity:set do jogo ou app, já filtrado; null = mandar o limpar. */
export function gamePayloadFor(
  game: DetectedGame | null,
  prefs: ActivityPrefs,
  now: number
): Record<string, unknown> | null {
  if (!game || !isSharing(prefs, now)) return null
  const isApp = game.kind === 'app'
  if (!isApp && game.appId !== undefined && !prefs.steamOthers) return null
  const item = shownItem(prefs, isApp ? 'app' : 'jogo', game.name)
  if (!item) return null
  return {
    name: game.name,
    kind: isApp ? 'app' : 'game',
    started_at: game.startedAt,
    ...(!isApp && game.appId && game.iconHash
      ? { app_id: game.appId, icon_hash: game.iconHash }
      : {}),
    ...(item.showTime ? {} : { hide_time: true })
  }
}

/** activity:set da música, já filtrado; null = mandar o limpar. */
export function listeningPayloadFor(
  track: DetectedTrack | null,
  prefs: ActivityPrefs,
  now: number
): Record<string, unknown> | null {
  if (!track || !isSharing(prefs, now)) return null
  const item = shownItem(prefs, 'musica', track.app)
  if (!item) return null
  const full = listeningPayload(track, now)
  const details = item.showDetails
    ? { title: full.title, artist: full.artist, album: full.album }
    : { details_hidden: true }
  return {
    kind: full.kind,
    app: full.app,
    ...details,
    position_ms: full.position_ms,
    duration_ms: full.duration_ms,
    ...(item.showTime ? {} : { hide_time: true })
  }
}

/** "Visto hoje", "Visto ontem", "Visto há 3 dias". */
export function seenLabel(lastSeen: number, now: number): string {
  const days = Math.floor((now - lastSeen) / DAY_MS)
  if (days < 1) return 'Visto hoje'
  if (days === 1) return 'Visto ontem'
  return `Visto há ${days} dias`
}

/** As opções antigas (jogo e música, liga/desliga) nas novas. */
export function legacyPrefs(gameEnabled: boolean, musicEnabled: boolean): Partial<ActivityPrefs> {
  if (!gameEnabled && !musicEnabled) return { sharing: false }
  if (!gameEnabled) return { legacyHidden: { jogo: true } }
  if (!musicEnabled) return { legacyHidden: { musica: true } }
  return {}
}
