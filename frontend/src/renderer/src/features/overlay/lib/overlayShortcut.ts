import { captureHotkey, type KeyEventLike } from '../../../shared/lib/hotkeys/captureHotkey'
import { hotkeyLabel, isAcceleratorHotkey, normalizeHotkey } from '../../../shared/lib/hotkeys/hotkey'

// Atalho global para o modo de edição do overlay (mover/redimensionar no jogo).
// Qualquer tecla ou combinação do modelo de shared/lib/hotkeys, desde que o
// accelerator do Electron represente (o main usa globalShortcut, só com o jogo
// na frente). Esc é reservado: sai da edição. O main também usa este arquivo.

export const OVERLAY_SHORTCUT_DEFAULT = 'Shift+Tab'

export type ParsedShortcut = { ok: true; accelerator: string } | { ok: false; message: string }

const MSG_ESC = 'Esc é reservado para sair do modo de edição.'
const MSG_KEY = 'Essa tecla não pode ser usada em atalho.'

/** O texto tem Esc como tecla ("Esc", "Shift+Escape")? */
function mentionsEscape(raw: unknown): boolean {
  return typeof raw === 'string' && /(^|\+)\s*esc(ape)?\s*$/i.test(raw)
}

/** Accelerator (do usuário ou salvo) → canônico, ou o motivo de não valer. */
export function parseAccelerator(raw: string): ParsedShortcut {
  const binding = normalizeHotkey(raw)
  if (binding && isAcceleratorHotkey(binding)) return { ok: true, accelerator: binding }
  return { ok: false, message: mentionsEscape(raw) ? MSG_ESC : MSG_KEY }
}

/** Dica do modo de edição no jogo (página do overlay e janela nativa). */
export function overlayEditHint(shortcut: string): string {
  return `Arraste para mover · canto para redimensionar · ${hotkeyLabel(shortcut)} ou Esc para sair`
}

/** Valor salvo/recebido → atalho válido (o que não valer volta ao padrão). */
export function normalizeOverlayShortcut(raw: unknown): string {
  const parsed = parseAccelerator(raw as string)
  return parsed.ok ? parsed.accelerator : OVERLAY_SHORTCUT_DEFAULT
}

/** O que a gravação de atalho precisa de um keydown. */
export type ShortcutKey = KeyEventLike

export type CapturedShortcut =
  | { kind: 'ok'; accelerator: string }
  | { kind: 'cancel' }
  | { kind: 'pending' }
  | { kind: 'invalid'; message: string }

/** Um keydown durante a gravação → atalho, cancelar (Esc), esperar ou inválido. */
export function acceleratorFromKey(e: ShortcutKey): CapturedShortcut {
  const capture = captureHotkey(e, false)
  if (capture.kind === 'invalid') {
    return { kind: 'invalid', message: capture.reason === 'escape' ? MSG_ESC : MSG_KEY }
  }
  if (capture.kind !== 'ok') return capture
  const parsed = parseAccelerator(capture.binding)
  return parsed.ok
    ? { kind: 'ok', accelerator: parsed.accelerator }
    : { kind: 'invalid', message: parsed.message }
}
