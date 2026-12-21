// Sons do perfil: quando alguém entra, sai ou abre live na call de canal ou
// de grupo em que estou, toca o som que a pessoa escolheu no perfil; sem som (ou se não der
// para tocar), o som padrão do app.

import { isRoomCall } from './callKind'

/** O tipo de som do perfil (o backend chama de SoundKind). */
export type ProfileSoundKind = 'entrance' | 'exit' | 'live'

/** Quem entrou, saiu ou abriu live, como vem no evento da call (o UserInfo do backend). */
export interface CallSoundUser {
  id: string
  entrance_sound_url?: string | null
  exit_sound_url?: string | null
  live_sound_url?: string | null
}

/** O pedaço do estado da call que decide se o som é comigo. */
export interface CallView {
  callId: string | null
  type: string | null
  status: string
}

export type CallSound = { kind: 'custom'; src: string; volume: number } | { kind: 'default' }

export interface CallSoundOptions {
  deafened: boolean
  /** Eu silenciei essa pessoa (volume por usuário). */
  locallyMuted: boolean
  /** Volume da mesa de áudio (0 a 1): o som do perfil é um clipe como os dela. */
  volume: number
  /** API_BASE_URL: "http://host/api" no desktop, "/api" no navegador. */
  apiBase: string
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/**
 * Por tipo: o campo do usuário, o caminho que o backend grava e o evento da
 * call que o ouvinte do perfil trata (null: o som da live é do screenSounds).
 */
const KINDS: Record<
  ProfileSoundKind,
  { field: keyof CallSoundUser & `${string}_url`; path: RegExp; event: string | null }
> = {
  entrance: {
    field: 'entrance_sound_url',
    path: new RegExp(`^/api/entrance-sounds/${UUID}$`),
    event: 'call:joined'
  },
  exit: {
    field: 'exit_sound_url',
    path: new RegExp(`^/api/exit-sounds/${UUID}$`),
    event: 'call:left'
  },
  live: {
    field: 'live_sound_url',
    path: new RegExp(`^/api/live-sounds/${UUID}$`),
    event: null
  }
}

/** O tipo de som que um evento da call pede (null se nenhum). */
export function soundKindOfEvent(type: string): ProfileSoundKind | null {
  const kinds = Object.keys(KINDS) as ProfileSoundKind[]
  return kinds.find((kind) => KINDS[kind].event === type) ?? null
}

/** A URL salva do som desse tipo. */
export function profileSoundUrl(kind: ProfileSoundKind, user: CallSoundUser): string | null {
  return user[KINDS[kind].field] ?? null
}

/** Alguém sem id com o som desse tipo (a prévia das configurações). */
export function withSound(kind: ProfileSoundKind, url: string | null | undefined): CallSoundUser {
  return { id: '', [KINDS[kind].field]: url }
}

/** Endereço do <audio> para a URL salva, ou null se ela não é um som desse tipo. */
export function profileSoundSrc(
  kind: ProfileSoundKind,
  url: string | null | undefined,
  apiBase: string
): string | null {
  // Só o caminho que o backend grava: o app nunca carrega áudio de outro lugar.
  if (!url || !KINDS[kind].path.test(url)) return null
  const origin = /^https?:\/\//.test(apiBase) ? new URL(apiBase).origin : ''
  return `${origin}${url}`
}

/**
 * A outra pessoa (não eu) de um evento `type` da minha call ativa de canal ou grupo, ou
 * null quando o evento não pede som. DM tem os próprios sons no callStore.
 */
export function otherUserOf(
  event: { type: string; payload: unknown },
  type: string,
  call: CallView,
  meId: string | undefined
): CallSoundUser | null {
  if (event.type !== type || !isRoomCall(call.type) || call.status !== 'active') return null
  const p = event.payload as { call_id?: string; user?: CallSoundUser } | null
  const user = p?.user
  if (p?.call_id !== call.callId || !user?.id || !meId || user.id === meId) return null
  return user
}

/** Som personalizado só quando dá para ouvir; senão, o padrão (que já tocava antes). */
export function chooseCallSound(
  kind: ProfileSoundKind,
  user: CallSoundUser,
  opts: CallSoundOptions
): CallSound {
  const src = profileSoundSrc(kind, profileSoundUrl(kind, user), opts.apiBase)
  if (!src || opts.deafened || opts.locallyMuted || opts.volume <= 0) return { kind: 'default' }
  return { kind: 'custom', src, volume: Math.min(1, opts.volume) }
}
