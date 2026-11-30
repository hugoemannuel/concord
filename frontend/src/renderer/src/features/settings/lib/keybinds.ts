import { hotkeyFromKeyEvent, type KeyEventLike } from '../../../shared/lib/hotkeys/captureHotkey'
import { hotkeyLabels, normalizeHotkey, toAccelerator } from '../../../shared/lib/hotkeys/hotkey'

// Um atalho do app é uma string: teclado no modelo de shared/lib/hotkeys
// ("Ctrl+Shift+M", "PageDown", "Alt+num7") ou botão do mouse ("Mouse3"). Tem a
// sintaxe de accelerator do Electron, então o mesmo valor serve para a janela e
// para o global (o main usa este arquivo).

export type Binding = string
export type { KeyEventLike }

/** Um keydown → atalho (qualquer tecla, sozinha ou combinada). Esc e modificadores soltos: null. */
export function bindingFromKeyEvent(e: KeyEventLike, isMac: boolean): Binding | null {
  return hotkeyFromKeyEvent(e, isMac)
}

/** Valor salvo/recebido é um atalho na forma que os gravadores geram? */
export function isValidBinding(binding: unknown): binding is Binding {
  if (typeof binding !== 'string') return false
  if (/^Mouse\d+$/.test(binding)) return mouseButtonOf(binding) !== null
  return normalizeHotkey(binding) === binding
}

const MOUSE_PREFIX = 'Mouse'

/**
 * `MouseEvent.button` → atalho. Esquerdo (0) e direito (2) ficam de fora: o app
 * não funcionaria. 1 = meio, 3 e 4 = botões laterais.
 */
export function bindingFromMouseButton(button: number): Binding | null {
  if (!Number.isInteger(button) || button < 1 || button === 2) return null
  return `${MOUSE_PREFIX}${button}`
}

export function isMouseBinding(binding: Binding): boolean {
  return mouseButtonOf(binding) !== null
}

/** Número do botão (`MouseEvent.button`) de um atalho de mouse, senão null. */
export function mouseButtonOf(binding: Binding): number | null {
  const m = /^Mouse(\d+)$/.exec(binding)
  if (!m) return null
  return bindingFromMouseButton(Number(m[1])) ? Number(m[1]) : null
}

/**
 * Botão do hook global (1 esquerdo, 2 direito, 3 meio, 4 e 5 laterais…) →
 * `MouseEvent.button`. Esquerdo e direito não viram atalho.
 */
export function mouseButtonFromHook(hookButton: number): number | null {
  if (!Number.isInteger(hookButton) || hookButton < 3) return null
  return hookButton === 3 ? 1 : hookButton - 1
}

const MOUSE_LABELS: Record<number, string> = {
  1: 'Botão do meio',
  3: 'Botão lateral 1',
  4: 'Botão lateral 2'
}

/** Partes para mostrar na tela, ex.: ['Ctrl', 'Shift', 'M'] ou ['Botão lateral 1']. */
export function bindingLabels(binding: Binding, isMac: boolean): string[] {
  const button = mouseButtonOf(binding)
  if (button !== null) return [MOUSE_LABELS[button] ?? `Botão ${button + 1}`]
  return hotkeyLabels(binding, isMac)
}

/** Atalho de teclado → accelerator do Electron (Ctrl vira Cmd no macOS). Mouse ou tecla sem accelerator: null. */
export function toElectronAccelerator(binding: Binding): string | null {
  if (isMouseBinding(binding)) return null
  return toAccelerator(binding, true)
}
