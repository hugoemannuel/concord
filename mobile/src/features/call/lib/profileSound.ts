import { profileSoundSrc, profileSoundUrl, type ProfileSoundKind, type ProfileSoundUrls } from '../../profile/lib/profileSound'

// Sons do perfil: quando alguém entra, sai ou abre live na chamada de canal ou de grupo, toca o som que a pessoa
// escolheu em Configurações > Perfis; sem ele (ou se não der para tocar), o padrão. Puro, com as regras do desktop
// (profileSound.ts); o endereço de cada som é o do perfil (profile/lib/profileSound.ts).

export type { ProfileSoundKind }

/** Quem entrou, saiu ou abriu live, como vem no evento da chamada (o UserInfo do backend). */
export interface CallSoundUser extends ProfileSoundUrls {
  id: string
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
  if (deafened || locallyMuted || volume <= 0) return null
  const src = profileSoundSrc(kind, profileSoundUrl(kind, user), apiBase)
  return src ? { src, volume: Math.min(1, volume) } : null
}
