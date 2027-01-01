import type { PhoneGame } from './phoneGames'

// Configurações → Atividade → Neste celular (ADR 0164): o que a pessoa escolhe mostrar. O filtro roda aqui, antes de
// enviar: o que está escondido nem sai do celular (a mesma ideia do activityPrefs.ts do desktop). Puro.

export interface PhoneItem {
  /** O nome do jogo. */
  name: string
  on: boolean
  /** Unix em ms da última vez que apareceu neste celular. */
  lastSeen: number
}

export interface PhoneActivityPrefs {
  games: boolean
  /** Há quanto tempo joga. */
  showTime: boolean
  /** O que for reconhecido pela primeira vez já aparece. */
  newItemsShown: boolean
  /** A pessoa respondeu ao convite desta conta. Antes disso nada é lido nem mostrado, mesmo com o acesso já liberado. */
  told: boolean
  items: PhoneItem[]
}

/** Como toda conta começa (decisão do dono, ADR 0164). As travas são o convite respondido e o acesso do Android. */
export const PHONE_ACTIVITY_DEFAULT: PhoneActivityPrefs = { games: true, showTime: true, newItemsShown: true, told: false, items: [] }

/** Sem ninguém na conta: nada. */
export const PHONE_ACTIVITY_OFF: PhoneActivityPrefs = { ...PHONE_ACTIVITY_DEFAULT, games: false }

/** Quantos itens guardar. Os escondidos nunca saem da lista: esquecer um seria voltar a mostrá-lo. */
export const MAX_ITEMS = 20

function trimmed(items: PhoneItem[]): PhoneItem[] {
  const shown = items.filter((i) => i.on)
  const room = Math.max(0, MAX_ITEMS - (items.length - shown.length))
  const kept = new Set(shown.slice(0, room))
  return items.filter((i) => !i.on || kept.has(i))
}

/** Registra que o item apareceu agora; o mais recente vem primeiro. */
export function noteItem(prefs: PhoneActivityPrefs, name: string, now: number): PhoneActivityPrefs {
  const known = prefs.items.find((i) => i.name === name)
  const item: PhoneItem = { name, on: known?.on ?? prefs.newItemsShown, lastSeen: now }
  return { ...prefs, items: trimmed([item, ...prefs.items.filter((i) => i !== known)]) }
}

export function switchItem(prefs: PhoneActivityPrefs, name: string, on: boolean): PhoneActivityPrefs {
  return { ...prefs, items: prefs.items.map((i) => (i.name === name ? { ...i, on } : i)) }
}

function itemShown(prefs: PhoneActivityPrefs, name: string): boolean {
  return prefs.items.find((i) => i.name === name)?.on ?? prefs.newItemsShown
}

/** activity:set do jogo, já filtrado; null = não mostrar nada. */
export function gamePayload(game: PhoneGame | null, prefs: PhoneActivityPrefs): Record<string, unknown> | null {
  if (!game || !prefs.games || !itemShown(prefs, game.name)) return null
  return { kind: 'game', name: game.name, started_at: game.startedAt, ...(prefs.showTime ? {} : { hide_time: true }) }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** As fichas do APK de teste marcavam o tipo e tinham também os players de música: esses saem. */
function savedItem(raw: unknown): PhoneItem[] {
  if (!isRecord(raw) || raw.kind === 'musica' || typeof raw.name !== 'string' || !raw.name) return []
  return [{ name: raw.name, on: raw.on === true, lastSeen: typeof raw.lastSeen === 'number' ? raw.lastSeen : 0 }]
}

/** O que a conta tinha guardado: o que ela desligou continua desligado; o resto segue o padrão. */
export function savedPhonePrefs(raw: unknown): PhoneActivityPrefs {
  if (!isRecord(raw)) return PHONE_ACTIVITY_DEFAULT
  return {
    games: raw.games !== false,
    showTime: raw.showTime !== false,
    newItemsShown: raw.newItemsShown !== false,
    told: raw.told === true,
    items: Array.isArray(raw.items) ? raw.items.flatMap(savedItem) : []
  }
}
