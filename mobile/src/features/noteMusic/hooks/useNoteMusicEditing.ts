// Cópia adaptada do desktop (frontend/src/renderer/src/features/noteMusic/hooks/useNoteMusicEditing.ts): o corte roda na ClipPage.
import * as DocumentPicker from 'expo-document-picker'
import { useEffect, useRef, useState } from 'react'
import { charCount, MAX_STATUS_TEXT } from '../../profile/lib/profileValidation'
import type { ClipBridge } from '../lib/clipBridge'
import { fitRange, MAX_CLIP_MS, musicTitleError, SONG_TYPES, type ClipRange } from '../lib/noteMusic'
import { openSong, saveSong, type Song } from '../lib/songFile'
import type { NoteMusicTarget } from '../lib/target'
import { useNoteMusicPlayer } from '../store/noteMusicPlayerStore'

const PREVIEW = 'previa'

async function pickAudio(): Promise<DocumentPicker.DocumentPickerAsset | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: SONG_TYPES, copyToCacheDirectory: true }).catch(() => null)
  return result?.canceled === false ? (result.assets[0] ?? null) : null
}

export type NoteMusicStep = 'opening' | 'cutting' | 'sending' | null

/** Tudo da folha "Música na nota": arquivo, trecho, nome, texto e salvar. */
export function useNoteMusicEditing(target: NoteMusicTarget, onSaved: () => void) {
  const bridge = useRef<ClipBridge | null>(null)
  const [song, setSong] = useState<Song | null>(null)
  const [title, setTitle] = useState('')
  const [text, setText] = useState(target.text)
  const [range, setRange] = useState<ClipRange>({ startMs: 0, lengthMs: MAX_CLIP_MS })
  const [step, setStep] = useState<NoteMusicStep>(null)
  const [error, setError] = useState<string | null>(null)
  const previewing = useNoteMusicPlayer((s) => s.playing === PREVIEW)
  const stopPreview = (): void => useNoteMusicPlayer.getState().stop(PREVIEW)

  // Trocou o arquivo ou fechou a folha: a prévia para.
  useEffect(() => () => useNoteMusicPlayer.getState().stop(PREVIEW), [song])

  const pick = async (): Promise<void> => {
    const asset = await pickAudio()
    const page = bridge.current
    if (!asset || !page) return
    setStep('opening')
    setError(null)
    const opened = await openSong(asset, page)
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
    if (song) useNoteMusicPlayer.getState().toggle(PREVIEW, { src: song.uri, ...range })
  }

  const titleError = song ? musicTitleError(title) : null
  const textError = charCount(text.trim()) > MAX_STATUS_TEXT ? `Até ${MAX_STATUS_TEXT} caracteres.` : null
  const canSave = Boolean(song) && !titleError && !textError && !step

  const save = async (): Promise<void> => {
    const page = bridge.current
    if (!song || !page) return
    stopPreview()
    setError(null)
    setStep('cutting')
    const failure = await saveSong({ song, range, title, text }, page, target, () => setStep('sending'))
    setStep(null)
    if (failure) setError(failure)
    else onSaved()
  }

  return { bridge, song, title, setTitle, titleError, text, setText, textError, range, move, pick, preview, previewing, step, error, canSave, save }
}

export type NoteMusicEditing = ReturnType<typeof useNoteMusicEditing>
