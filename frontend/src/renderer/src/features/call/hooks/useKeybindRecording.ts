import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { captureHotkey, type KeyEventLike } from '../../../shared/lib/hotkeys/captureHotkey'
import { isMacPlatform } from '../../settings/lib/shortcuts'
import { useShortcutRecording } from '../../settings/hooks/useShortcutRecording'

/** O que fazer com a tecla apertada enquanto se grava o atalho de um som. */
export type KeybindAction =
  | { kind: 'cancel' }
  | { kind: 'pending' }
  | { kind: 'set'; shortcut: string }
  | { kind: 'invalid' }

/** Qualquer tecla vira o atalho (inclusive Backspace e Delete); tirar o atalho é o botão do som. */
export function keybindAction(e: KeyEventLike & { repeat?: boolean }): KeybindAction {
  // Tecla segurada (ex.: o Enter que abriu a gravação) não grava.
  if (e.repeat) return { kind: 'pending' }
  const capture = captureHotkey(e, isMacPlatform())
  if (capture.kind === 'ok') return { kind: 'set', shortcut: capture.binding }
  return capture.kind === 'invalid' ? { kind: 'invalid' } : capture
}

/**
 * A tecla apertada durante a gravação: não chega ao resto do app; vira o
 * atalho (ou cancela) e encerra a gravação. Só modificador espera; tecla que
 * não vale só avisa.
 */
export function keybindKeyHandler(
  soundId: string,
  setKeybind: (soundId: string, keybind: string | null) => void,
  stop: () => void
): (e: KeyboardEvent) => void {
  return (e) => {
    e.preventDefault()
    e.stopPropagation()
    const action = keybindAction(e)
    if (action.kind === 'pending') return
    if (action.kind === 'invalid') {
      showToast.info('Essa tecla não pode ser usada em atalho.')
      return
    }
    if (action.kind === 'set') setKeybind(soundId, action.shortcut)
    stop()
  }
}

/**
 * Gravação do atalho de teclado de um som da mesa: a próxima tecla vira o
 * atalho (Esc cancela).
 */
export function useKeybindRecording(): {
  recordingSoundId: string | null
  toggleRecording: (soundId: string) => void
} {
  const setKeybind = useSoundboardStore((s) => s.setKeybind)
  const [recordingSoundId, setRecordingSoundId] = useState<string | null>(null)
  useShortcutRecording(recordingSoundId !== null)

  useEffect(() => {
    if (!recordingSoundId) return
    const onKey = keybindKeyHandler(recordingSoundId, setKeybind, () => setRecordingSoundId(null))
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [recordingSoundId, setKeybind])

  return {
    recordingSoundId,
    toggleRecording: (soundId) => setRecordingSoundId((cur) => (cur === soundId ? null : soundId))
  }
}
