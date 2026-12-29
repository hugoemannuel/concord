import { ApiError } from '../../../shared/api/client'
import { API_BASE_URL } from '../../../shared/lib/config'

// Os sons do perfil: o que os outros ouvem quando entro, saio ou abro uma live na call. Regras do arquivo (as
// mesmas do backend: user/profile_sound.go) e o endereço de cada um, adaptados do desktop
// (frontend/.../features/profile/lib/profileSoundFile.ts e call/lib/profileSound.ts). Puro.

export type ProfileSoundKind = 'entrance' | 'exit' | 'live'

export interface ProfileSoundUrls {
  entrance_sound_url?: string | null
  exit_sound_url?: string | null
  live_sound_url?: string | null
}

const MAX_BYTES = 2 * 1024 * 1024
const MIN_MS = 100
export const MAX_PROFILE_SOUND_MS = 5_000

/** O nome do som nas mensagens ("O som de entrada pode ter…"). */
const SOUND_NAME: Record<ProfileSoundKind, string> = { entrance: 'som de entrada', exit: 'som de saída', live: 'som da live' }

const AUDIO_EXTENSION = /\.(mp3|wav|ogg|m4a|webm)$/i
const FILE_TYPE_ERROR = 'Use um áudio MP3, WAV, OGG, M4A ou WebM.'
const sizeError = (kind: ProfileSoundKind): string => `O ${SOUND_NAME[kind]} pode ter até 2 MB.`
const durationError = (kind: ProfileSoundKind): string => `O ${SOUND_NAME[kind]} precisa ter entre 0,1 s e 5 s.`

export const profileSoundUrl = (kind: ProfileSoundKind, user: ProfileSoundUrls): string | null => user[`${kind}_sound_url`] ?? null

/** Endereço para tocar o som salvo; só o caminho que o backend grava (o app nunca carrega áudio de outro lugar). */
export function profileSoundSrc(kind: ProfileSoundKind, url: string | null, apiBase = API_BASE_URL): string | null {
  const saved = new RegExp(`^/api/${kind}-sounds/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
  return url && saved.test(url) ? `${apiBase.replace(/\/api\/?$/, '')}${url}` : null
}

/** Erro do arquivo escolhido (antes de ler a duração), ou null. */
export function profileSoundFileError(kind: ProfileSoundKind, file: { name: string; mimeType: string; size: number }): string | null {
  const isAudio = file.mimeType.startsWith('audio/') || (!file.mimeType && AUDIO_EXTENSION.test(file.name))
  if (!isAudio) return FILE_TYPE_ERROR
  return file.size > MAX_BYTES ? sizeError(kind) : null
}

/** Erro da duração lida do arquivo, ou null. */
export function profileSoundDurationError(kind: ProfileSoundKind, ms: number | null | undefined): string | null {
  return typeof ms === 'number' && ms >= MIN_MS && ms <= MAX_PROFILE_SOUND_MS ? null : durationError(kind)
}

// O backend responde em inglês: o app mostra a regra em português.
const SERVER_ERRORS: Record<number, (kind: ProfileSoundKind) => string> = {
  400: durationError,
  413: sizeError,
  415: () => FILE_TYPE_ERROR,
  507: () => 'O servidor está sem espaço agora. Tente mais tarde.'
}

/** Mensagem para um erro ao salvar ou remover o som. */
export function profileSoundSaveError(kind: ProfileSoundKind, err: unknown): string {
  const known = err instanceof ApiError ? SERVER_ERRORS[err.status] : undefined
  return known?.(kind) ?? `Não foi possível salvar o ${SOUND_NAME[kind]}.`
}

/** O resumo no bloco de Configurações → Perfis. */
export const soundSummary = (url: string | null): string => (url ? 'Som personalizado' : 'Som padrão')
