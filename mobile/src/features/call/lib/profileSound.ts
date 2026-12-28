// Sons do perfil: quando alguém entra, sai ou abre live na chamada de canal ou de grupo, toca o som que a pessoa
// escolheu no perfil; sem ele (ou se não der para tocar), o padrão. Puro, com as regras do desktop (profileSound.ts).

export type ProfileSoundKind = 'entrance' | 'exit' | 'live'

/** Quem entrou, saiu ou abriu live, como vem no evento da chamada (o UserInfo do backend). */
export interface CallSoundUser {
  id: string
  entrance_sound_url?: string | null
  exit_sound_url?: string | null
  live_sound_url?: string | null
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

const KINDS: Record<ProfileSoundKind, { field: 'entrance_sound_url' | 'exit_sound_url' | 'live_sound_url'; path: RegExp }> = {
  entrance: { field: 'entrance_sound_url', path: new RegExp(`^/api/entrance-sounds/${UUID}$`) },
  exit: { field: 'exit_sound_url', path: new RegExp(`^/api/exit-sounds/${UUID}$`) },
  live: { field: 'live_sound_url', path: new RegExp(`^/api/live-sounds/${UUID}$`) }
}

export interface SoundListener {
  deafened: boolean
  /** Eu silenciei essa pessoa. */
  locallyMuted: boolean
  /** Volume da mesa de sons (0 a 1): o som do perfil é um clipe como os dela. */
  volume: number
  /** "https://servidor/api". */
  apiBase: string
}

/** O som da pessoa para esse momento, ou null para tocar o padrão. */
export function profileClip(kind: ProfileSoundKind, user: CallSoundUser, { deafened, locallyMuted, volume, apiBase }: SoundListener): { src: string; volume: number } | null {
  const { field, path } = KINDS[kind]
  const url = user[field]
  if (deafened || locallyMuted || volume <= 0) return null
  // Só o caminho que o servidor grava: o app nunca toca áudio de outro lugar.
  if (!url || !path.test(url)) return null
  return { src: `${apiBase.replace(/\/api\/?$/, '')}${url}`, volume: Math.min(1, volume) }
}
