import { hasCommandModifier, hotkeyLabel, parseHotkey } from '../../../shared/lib/hotkeys/hotkey'
import { OVERLAY_SHORTCUT_DEFAULT, type CapturedShortcut } from './overlayShortcut'

// Textos e passos do campo "Atalho para mover o overlay" (OverlayShortcutField).

/** O que a gravação faz com a tecla: esperar mais, ou terminar (com atalho, erro ou nada). */
export type OverlayRecordingStep = { wait: true } | { wait: false; shortcut?: string; error?: string }

/** `repeat`: tecla segurada (ex.: o Enter que abriu a gravação) não grava. */
export function overlayRecordingStep(result: CapturedShortcut, repeat = false): OverlayRecordingStep {
  if (repeat || result.kind === 'pending') return { wait: true }
  if (result.kind === 'ok') return { wait: false, shortcut: result.accelerator }
  if (result.kind === 'invalid') return { wait: false, error: result.message }
  return { wait: false }
}

/** Linha de ajuda embaixo do campo. */
export function overlayShortcutHelp(shortcut: string, recording: boolean): string {
  if (recording) return 'Aperte a tecla ou a combinação. Esc cancela.'
  const label = hotkeyLabel(shortcut)
  return `Durante o jogo, ${label} liga o modo de mover e redimensionar o overlay (${label} ou Esc para sair).`
}

/** Tecla sem Ctrl/Alt/Win: com o overlay à vista o atalho fica com ela e o jogo não a recebe. */
function isBareKey(shortcut: string): boolean {
  const hotkey = parseHotkey(shortcut)
  return hotkey !== null && !hasCommandModifier(hotkey)
}

/**
 * Avisos do atalho escolhido: outro programa tem, ou é tecla sem Ctrl/Alt/Win (o
 * padrão Shift+Tab já tem a nota da Steam embaixo).
 */
export function overlayShortcutWarnings(shortcut: string, taken: boolean): string[] {
  const warnings: string[] = []
  if (taken) warnings.push('Atalho em uso por outro programa — escolha outro')
  if (shortcut !== OVERLAY_SHORTCUT_DEFAULT && isBareKey(shortcut)) {
    warnings.push('Enquanto o overlay aparece, essa tecla não chega ao jogo.')
  }
  return warnings
}
