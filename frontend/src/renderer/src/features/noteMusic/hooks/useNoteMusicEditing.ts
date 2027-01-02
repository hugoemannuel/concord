import { useEffect, useState } from 'react'
import { canSaveDraft, draftErrors, fitRange, MAX_CLIP_MS, type ClipRange } from '../lib/noteMusic'
import { openSong, saveSong, type Song } from '../lib/songFile'
import type { NoteMusicTarget } from '../lib/target'
import { useNoteMusicPlayer } from '../store/noteMusicPlayerStore'

const PREVIEW = 'previa'

export type NoteMusicStep = 'opening' | 'cutting' | 'sending' | null

/** Tudo da janela "Música na nota": arquivo, trecho, nome, texto e salvar. */
export function useNoteMusicEditing(target: NoteMusicTarget, onSaved: () => void) {
  const [song, setSong] = useState<Song | null>(null)
  const [title, setTitle] = useState('')
  const [text, setText] = useState(target.text)
  const [range, setRange] = useState<ClipRange>({ startMs: 0, lengthMs: MAX_CLIP_MS })
  const [step, setStep] = useState<NoteMusicStep>(null)
  const [error, setError] = useState<string | null>(null)
  const previewing = useNoteMusicPlayer((s) => s.playing === PREVIEW)
  const stopPreview = (): void => useNoteMusicPlayer.getState().stop(PREVIEW)

  // Trocou o arquivo ou fechou a janela: a prévia para e o arquivo sai da memória.
  const url = song?.url
  useEffect(
    () => () => {
      stopPreview()
      if (url) URL.revokeObjectURL(url)
    },
    [url]
  )

  const pick = async (file: File): Promise<void> => {
    setStep('opening')
    setError(null)
    const opened = await openSong(file)
    setStep(null)
    if ('error' in opened) return setError(opened.error)
    setSong(opened.song)
    setTitle(opened.title)
    setRange(fitRange({ startMs: 0, lengthMs: MAX_CLIP_MS }, opened.song.durationMs))
  }

  const move = (change: Partial<ClipRange>): void => {
    if (!song) return
    stopPreview()
    setRange(fitRange({ ...range, ...change }, song.durationMs))
  }

  const preview = (): void => {
    if (song) useNoteMusicPlayer.getState().toggle(PREVIEW, { src: song.url, ...range })
  }

  const errors = draftErrors(song !== null, title, text)
  const canSave = canSaveDraft(song !== null, errors, step !== null)

  const save = async (): Promise<void> => {
    if (!song) return
    stopPreview()
    setError(null)
    setStep('cutting')
    const failure = await saveSong({ song, range, title, text }, target, () => setStep('sending'))
    setStep(null)
    if (failure) setError(failure)
    else onSaved()
  }

  return {
    song,
    title,
    setTitle,
    titleError: errors.title,
    text,
    setText,
    textError: errors.text,
    range,
    move,
    pick,
    preview,
    previewing,
    step,
    error,
    canSave,
    save
  }
}

export type NoteMusicEditing = ReturnType<typeof useNoteMusicEditing>
