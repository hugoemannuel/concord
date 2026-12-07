// Regras do arquivo dos sons do perfil (as mesmas do backend: user/profile_sound.go).
import type { ProfileSoundKind } from '../../call/lib/profileSound'

export const MAX_PROFILE_SOUND_BYTES = 2 * 1024 * 1024
export const MIN_PROFILE_SOUND_MS = 100
export const MAX_PROFILE_SOUND_MS = 5_000

/** Tipos do seletor de arquivo (os áudios que a mesa de áudio também aceita). */
export const PROFILE_SOUND_ACCEPT =
  'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/webm,.mp3,.wav,.ogg,.m4a,.webm'

/** O nome do som nas mensagens ("O som de entrada pode ter…"). */
const SOUND_NAME: Record<ProfileSoundKind, string> = {
  entrance: 'som de entrada',
  exit: 'som de saída',
  live: 'som da live'
}

const AUDIO_EXTENSION = /\.(mp3|wav|ogg|m4a|webm)$/i

const sizeError = (kind: ProfileSoundKind): string => `O ${SOUND_NAME[kind]} pode ter até 2 MB.`
const durationError = (kind: ProfileSoundKind): string =>
  `O ${SOUND_NAME[kind]} precisa ter entre 0,1 s e 5 s.`

/** Erro do arquivo escolhido (antes de ler a duração), ou null. */
export function profileSoundFileError(kind: ProfileSoundKind, file: File): string | null {
  const isAudio = file.type.startsWith('audio/') || (!file.type && AUDIO_EXTENSION.test(file.name))
  if (!isAudio) return FILE_TYPE_ERROR
  if (file.size > MAX_PROFILE_SOUND_BYTES) return sizeError(kind)
  return null
}

/** Erro da duração lida do arquivo, ou null. */
export function profileSoundDurationError(
  kind: ProfileSoundKind,
  ms: number | null | undefined
): string | null {
  const ok = typeof ms === 'number' && ms >= MIN_PROFILE_SOUND_MS && ms <= MAX_PROFILE_SOUND_MS
  return ok ? null : durationError(kind)
}

const FILE_TYPE_ERROR = 'Use um áudio MP3, WAV, OGG, M4A ou WebM.'

// O backend responde em inglês: o app mostra a regra em português.
const SERVER_ERRORS: Record<number, (kind: ProfileSoundKind) => string> = {
  400: durationError,
  413: sizeError,
  415: () => FILE_TYPE_ERROR,
  507: () => 'O servidor está sem espaço agora. Tente mais tarde.'
}

/** Mensagem para um erro ao salvar ou remover o som. */
export function profileSoundSaveError(
  kind: ProfileSoundKind,
  err: unknown,
  status?: number
): string {
  const known = status === undefined ? undefined : SERVER_ERRORS[status]
  if (known) return known(kind)
  return err instanceof Error && err.message
    ? err.message
    : `Não foi possível salvar o ${SOUND_NAME[kind]}.`
}

const BUSY_TEXT = { upload: 'Enviando…', remove: 'Removendo…' } as const

/** A linha de situação embaixo dos botões. */
export function profileSoundStatus(
  busy: keyof typeof BUSY_TEXT | null,
  url: string | null
): string {
  if (busy) return BUSY_TEXT[busy]
  return url ? 'Usando o seu som.' : 'Usando o som padrão.'
}
