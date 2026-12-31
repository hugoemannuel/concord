import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { nameCharsError } from '../../profile/lib/nameChars'
import { charCount, MAX_STATUS_TEXT } from '../../profile/lib/profileValidation'
import { MAX_CLIP_MS, MIN_CLIP_MS } from './clip/limits'

export { MAX_CLIP_MS, MIN_CLIP_MS }

// Música da nota (ADR 0165): o trecho de até 30 s que toca no balão do perfil.
// Os limites são os do backend (internal/user/note_music.go).

export interface NoteMusic {
  url: string
  title: string
  duration_ms: number
}

export const MAX_MUSIC_TITLE = 80
/** O arquivo escolhido só é lido aqui no aparelho; isto protege a memória dele. */
export const MAX_SONG_BYTES = 50 * 1024 * 1024
export const MAX_SONG_MS = 15 * 60_000

const CLIP_PATH = /^\/api\/note-music\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** Endereço do trecho; só o caminho que o backend grava (o app não toca áudio de outro lugar). */
export function noteMusicSrc(url: string | null | undefined, apiBase: string): string | null {
  if (!url || !CLIP_PATH.test(url)) return null
  return `${/^https?:\/\//.test(apiBase) ? new URL(apiBase).origin : ''}${url}`
}

const AUDIO_EXTENSION = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|webm)$/i

/** Música em OGG ou em contêiner MP4 e WebM que o sistema não chama de áudio. */
const AUDIO_CONTAINERS = ['application/ogg', 'video/mp4', 'video/webm']

function isAudioFile({ name, type }: { name: string; type: string }): boolean {
  if (!type) return AUDIO_EXTENSION.test(name)
  return type.startsWith('audio/') || AUDIO_CONTAINERS.includes(type)
}

/** Erro do arquivo escolhido (antes de abrir), ou null. */
export function songFileError(file: { name: string; type: string; size: number }): string | null {
  if (!isAudioFile(file)) return 'Use um arquivo de áudio (MP3, M4A, WAV, OGG ou FLAC).'
  return file.size > MAX_SONG_BYTES ? fileTooLarge(MAX_SONG_BYTES, 'essa música', file.size) : null
}

export const UNREADABLE_SONG = 'Não deu para abrir esse áudio. Tente outro arquivo.'

/** Erro da duração lida do arquivo, ou null. */
export function songDurationError(ms: number | null | undefined): string | null {
  if (!ms) return UNREADABLE_SONG
  if (ms < MIN_CLIP_MS) return 'A música precisa ter pelo menos 1 segundo.'
  return ms > MAX_SONG_MS ? 'Use uma música de até 15 minutos.' : null
}

/** Erro do nome da música, ou null. */
export function musicTitleError(raw: string): string | null {
  const title = raw.trim()
  if (!title) return 'Dê um nome à música.'
  if (Array.from(title).length > MAX_MUSIC_TITLE) return `Até ${MAX_MUSIC_TITLE} caracteres.`
  return nameCharsError(title) ? 'Sem caracteres invisíveis ou de controle.' : null
}

/** O que impede de salvar: o nome (só depois de escolher a música) e o tamanho da nota. */
export function draftErrors(hasSong: boolean, title: string, text: string): { title: string | null; text: string | null } {
  return {
    title: hasSong ? musicTitleError(title) : null,
    text: charCount(text.trim()) > MAX_STATUS_TEXT ? `Até ${MAX_STATUS_TEXT} caracteres.` : null
  }
}

/** Dá para salvar: há música, nada está errado e nada está em andamento. */
export function canSaveDraft(hasSong: boolean, errors: ReturnType<typeof draftErrors>, busy: boolean): boolean {
  return hasSong && !errors.title && !errors.text && !busy
}

/** O nome sugerido: o dos metadados ou o do arquivo, sem a extensão. */
export function suggestedTitle(tagged: string | null, fileName: string): string {
  const title = tagged?.trim() || fileName.replace(/\.[^.]+$/, '').replace(/_+/g, ' ')
  return Array.from(title.trim()).slice(0, MAX_MUSIC_TITLE).join('').trim()
}

export interface ClipRange {
  startMs: number
  lengthMs: number
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max))

/** Um trecho que cabe na música: de 1 a 30 s, sem passar do fim. */
export function fitRange(range: ClipRange, songMs: number): ClipRange {
  const lengthMs = Math.floor(clamp(range.lengthMs, MIN_CLIP_MS, Math.min(MAX_CLIP_MS, songMs)))
  return { lengthMs, startMs: Math.floor(clamp(range.startMs, 0, songMs - lengthMs)) }
}

/** "1:05" */
export function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

// O backend responde em inglês a parte disto: o app mostra a regra em português.
const SAVE_ERRORS: Record<number, string> = {
  413: 'O trecho ficou grande demais. Escolha um pedaço menor.',
  415: UNREADABLE_SONG,
  507: 'O servidor está sem espaço agora. Tente mais tarde.'
}

/** Mensagem para um erro ao salvar a música. */
export function noteMusicSaveError(err: unknown): string {
  const status = (err as { status?: unknown } | null)?.status
  return (typeof status === 'number' && SAVE_ERRORS[status]) || 'Não foi possível salvar a música.'
}
