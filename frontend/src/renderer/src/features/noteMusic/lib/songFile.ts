import { readMediaMeta } from '../../chat/lib/readMediaMeta'
import { cutSong } from './clip/cutSong'
import { songTitle } from './clip/songTags'
import {
  noteMusicSaveError,
  songDurationError,
  songFileError,
  suggestedTitle,
  UNREADABLE_SONG,
  type ClipRange
} from './noteMusic'
import type { NoteMusicTarget } from './target'

/** A música aberta no aparelho: nada dela foi enviado ainda. */
export interface Song {
  bytes: ArrayBuffer
  /** Endereço local, para ouvir o trecho antes de salvar. */
  url: string
  name: string
  durationMs: number
}

export type OpenedSong = { song: Song; title: string } | { error: string }

/** Lê o arquivo escolhido: a duração, o nome da música e um endereço para ouvir. */
export async function openSong(file: File): Promise<OpenedSong> {
  const fileError = songFileError(file)
  if (fileError) return { error: fileError }
  const { duration_ms: durationMs = 0 } = await readMediaMeta(file, 'audio')
  const durationError = songDurationError(durationMs)
  if (durationError) return { error: durationError }
  try {
    const bytes = await file.arrayBuffer()
    const song = { bytes, url: URL.createObjectURL(file), name: file.name, durationMs }
    return { song, title: suggestedTitle(songTitle(bytes), file.name) }
  } catch {
    return { error: UNREADABLE_SONG }
  }
}

export interface MusicDraft {
  song: Song
  range: ClipRange
  title: string
  text: string
}

/** Corta e salva. Devolve o erro para mostrar, ou null; `onSending` avisa que o corte acabou. */
export async function saveSong(draft: MusicDraft, target: NoteMusicTarget, onSending: () => void): Promise<string | null> {
  const { song, range, title, text } = draft
  // decodeAudioData esvazia o buffer: a cópia deixa tentar de novo.
  const clip = await cutSong(song.bytes.slice(0), range, song.durationMs).catch(() => null)
  if (!clip) return UNREADABLE_SONG
  onSending()
  try {
    await target.save(clip, title.trim(), text.trim())
    return null
  } catch (err) {
    return noteMusicSaveError(err)
  }
}
