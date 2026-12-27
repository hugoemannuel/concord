import { listeningLabel, type ListeningActivity } from './listeningActivity'

// "Em atividade" (rich presence): o jogo ou app desktop que a pessoa está
// usando agora (a música fica em listeningActivity.ts). Não confundir com
// lib/activityState.ts (jogos web abertos numa chamada). Puro.

export type PrimaryActivityKind = 'game' | 'app'

export interface PresenceActivity {
  name: string
  kind: PrimaryActivityKind
  /** Unix em ms de quando começou. */
  started_at: number
  /** appid e ícone (sha1) na Steam; ausentes em jogos fora da Steam e em apps. */
  app_id?: number
  icon_hash?: string
  /** A pessoa escolheu não mostrar há quanto tempo joga ou usa. */
  hide_time?: true
}

const ICON_HASH = /^[0-9a-f]{40}$/

function isIconHash(value: unknown): value is string {
  return typeof value === 'string' && ICON_HASH.test(value)
}

/** appid e ícone da Steam, só os dois juntos e válidos. */
function steamFields(
  app_id: unknown,
  icon_hash: unknown
): Pick<PresenceActivity, 'app_id' | 'icon_hash'> {
  const validId = typeof app_id === 'number' && Number.isInteger(app_id) && app_id > 0
  return validId && isIconHash(icon_hash) ? { app_id, icon_hash } : {}
}

/** Valida o que veio do servidor; qualquer coisa fora do formato vira null. */
export function sanitizeActivity(raw: unknown): PresenceActivity | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { name, kind, started_at, app_id, icon_hash, hide_time } = raw as Record<string, unknown>
  if (typeof name !== 'string' || !name.trim() || (kind !== 'game' && kind !== 'app')) return null
  if (typeof started_at !== 'number' || !Number.isFinite(started_at)) return null
  return {
    name: name.trim(),
    kind,
    started_at,
    ...(kind === 'game' ? steamFields(app_id, icon_hash) : {}),
    ...(hide_time === true ? { hide_time: true } : {})
  }
}

/** "há 5 min", "há 2 h", "há 1 d": desde quando a pessoa joga ou usa. */
export function activityElapsed(startedAt: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - startedAt) / 60_000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  return `há ${Math.floor(hours / 24)} d`
}

export type ActivityLineKind = 'game' | 'app' | 'listening' | 'voice' | 'note' | 'status'

export interface ActivityLine {
  kind: ActivityLineKind
  text: string
}

/**
 * Linha embaixo do nome, na ordem do Discord: jogo/app, música, "Em voz", nota
 * personalizada e, por fim, o status.
 */
export function activityLine(user: {
  activity: PresenceActivity | null | undefined
  listening?: ListeningActivity | null
  inVoice: boolean
  note: string | null | undefined
  statusLabel: string
}): ActivityLine {
  if (user.activity) return { kind: user.activity.kind, text: user.activity.name }
  if (user.listening) return { kind: 'listening', text: listeningLabel(user.listening) }
  if (user.inVoice) return { kind: 'voice', text: 'Em voz' }
  const note = user.note?.trim()
  if (note) return { kind: 'note', text: note }
  return { kind: 'status', text: user.statusLabel }
}

/** Amigos jogando agora, do que começou há menos tempo para o mais antigo. */
export function playingFriends<T extends { id: string }>(
  friends: readonly T[],
  byUser: Readonly<Record<string, PresenceActivity>>
): { friend: T; activity: PresenceActivity }[] {
  const list: { friend: T; activity: PresenceActivity }[] = []
  for (const friend of friends) {
    const activity = byUser[friend.id]
    if (activity) list.push({ friend, activity })
  }
  return list.sort((a, b) => b.activity.started_at - a.activity.started_at)
}
