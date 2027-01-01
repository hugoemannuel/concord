import type { PhoneGame } from './phoneGames'
import type { PhoneTrack } from './phoneMusic'

// Configurações → Atividade → Neste celular (ADR 0164): o que a pessoa escolhe mostrar. O filtro roda aqui, antes de
// enviar: o que está escondido nem sai do celular (a mesma ideia do activityPrefs.ts do desktop). Puro.

export type PhoneItemKind = 'jogo' | 'musica'

export interface PhoneItem {
  kind: PhoneItemKind
  /** O nome do jogo ou do player. */
  name: string
  on: boolean
  /** Unix em ms da última vez que apareceu neste celular. */
  lastSeen: number
}

export interface PhoneActivityPrefs {
  games: boolean
  music: boolean
  /** Há quanto tempo joga e a barra de tempo da música. */
  showTime: boolean
  /** Música e artista; false = só "Ouvindo Spotify". */
  showTrack: boolean
  /** O que for reconhecido pela primeira vez já aparece. */
  newItemsShown: boolean
  /** A pessoa respondeu ao convite desta conta. Antes disso nada é lido nem mostrado, mesmo com o acesso já liberado. */
  told: boolean
  items: PhoneItem[]
}

/** Como toda conta começa (decisão do dono, ADR 0164). As travas são o convite respondido e o acesso do Android. */
export const PHONE_ACTIVITY_DEFAULT: PhoneActivityPrefs = { games: true, music: true, showTime: true, showTrack: true, newItemsShown: true, told: false, items: [] }

/** Sem ninguém na conta: nada. */
export const PHONE_ACTIVITY_OFF: PhoneActivityPrefs = { ...PHONE_ACTIVITY_DEFAULT, games: false, music: false }

/** Quantos itens guardar. Os escondidos nunca saem da lista: esquecer um seria voltar a mostrá-lo. */
export const MAX_ITEMS = 20

const isSame = (item: PhoneItem, kind: PhoneItemKind, name: string): boolean => item.kind === kind && item.name === name

function trimmed(items: PhoneItem[]): PhoneItem[] {
  const shown = items.filter((i) => i.on)
  const room = Math.max(0, MAX_ITEMS - (items.length - shown.length))
  const kept = new Set(shown.slice(0, room))
  return items.filter((i) => !i.on || kept.has(i))
}

/** Registra que o item apareceu agora; o mais recente vem primeiro. */
export function noteItem(prefs: PhoneActivityPrefs, kind: PhoneItemKind, name: string, now: number): PhoneActivityPrefs {
  const known = prefs.items.find((i) => isSame(i, kind, name))
  const item: PhoneItem = { kind, name, on: known?.on ?? prefs.newItemsShown, lastSeen: now }
  return { ...prefs, items: trimmed([item, ...prefs.items.filter((i) => i !== known)]) }
}

export function switchItem(prefs: PhoneActivityPrefs, kind: PhoneItemKind, name: string, on: boolean): PhoneActivityPrefs {
  return { ...prefs, items: prefs.items.map((i) => (isSame(i, kind, name) ? { ...i, on } : i)) }
}

function itemShown(prefs: PhoneActivityPrefs, kind: PhoneItemKind, name: string): boolean {
  return prefs.items.find((i) => isSame(i, kind, name))?.on ?? prefs.newItemsShown
}

type Payload = Record<string, unknown>
const hideTime = (prefs: PhoneActivityPrefs): Payload => (prefs.showTime ? {} : { hide_time: true })

/** activity:set do jogo, já filtrado; null = não mostrar nada. */
export function gamePayload(game: PhoneGame | null, prefs: PhoneActivityPrefs): Payload | null {
  if (!game || !prefs.games || !itemShown(prefs, 'jogo', game.name)) return null
  return { kind: 'game', name: game.name, started_at: game.startedAt, ...hideTime(prefs) }
}

/** activity:set da música, já filtrado; null = não mostrar nada. */
export function musicPayload(track: PhoneTrack | null, prefs: PhoneActivityPrefs, now: number): Payload | null {
  if (!track || !prefs.music || !itemShown(prefs, 'musica', track.app)) return null
  const details = prefs.showTrack ? { title: track.title, artist: track.artist, album: track.album } : { details_hidden: true }
  return { kind: 'listening', app: track.app, ...details, position_ms: Math.max(0, now - track.startedAt), duration_ms: track.durationMs, ...hideTime(prefs) }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function savedItem(raw: unknown): PhoneItem[] {
  if (!isRecord(raw) || (raw.kind !== 'jogo' && raw.kind !== 'musica') || typeof raw.name !== 'string' || !raw.name) return []
  return [{ kind: raw.kind, name: raw.name, on: raw.on === true, lastSeen: typeof raw.lastSeen === 'number' ? raw.lastSeen : 0 }]
}

/** O que a conta tinha guardado: o que ela desligou continua desligado; o resto segue o padrão. */
export function savedPhonePrefs(raw: unknown): PhoneActivityPrefs {
  if (!isRecord(raw)) return PHONE_ACTIVITY_DEFAULT
  return {
    games: raw.games !== false,
    music: raw.music !== false,
    showTime: raw.showTime !== false,
    showTrack: raw.showTrack !== false,
    newItemsShown: raw.newItemsShown !== false,
    told: raw.told === true,
    items: Array.isArray(raw.items) ? raw.items.flatMap(savedItem) : []
  }
}
