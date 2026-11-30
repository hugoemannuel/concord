import type { HotkeyCapture } from '../../../shared/lib/hotkeys/captureHotkey'
import type { Binding } from './keybinds'

/** O que a gravação faz com a tecla: esperar mais, ou terminar (com atalho, aviso ou nada). */
export type RecordingStep = { wait: true } | { wait: false; binding?: Binding; error?: string }

const MSG_INVALID = 'Essa tecla não pode ser usada em atalho.'

/** `repeat`: tecla segurada (ex.: o Enter que abriu a gravação) não grava. */
export function recordingStep(capture: HotkeyCapture, repeat = false): RecordingStep {
  if (repeat || capture.kind === 'pending') return { wait: true }
  if (capture.kind === 'ok') return { wait: false, binding: capture.binding }
  if (capture.kind === 'invalid') return { wait: false, error: MSG_INVALID }
  return { wait: false }
}
