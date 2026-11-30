import { normalizeHotkey } from './hotkey'

// A mesa de áudio gravava o atalho pelo `KeyboardEvent.key` ("Alt+ArrowUp",
// "Ctrl+Shift+!"). Aqui o valor antigo vira o canônico de hotkey.ts, com o
// mesmo significado, para comparar com a tecla apertada.

/** Shift+número no US e no ABNT2 (os dois concordam, menos o 6). */
const SHIFTED_DIGITS: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '¨': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0'
}

/** "Ctrl+Shift++" → ["Ctrl", "Shift"] e a tecla "Plus". */
function splitLegacy(raw: string): { mods: string[]; key: string } {
  if (raw.endsWith('++')) return { mods: raw.slice(0, -2).split('+'), key: 'Plus' }
  const parts = raw.split('+')
  return { mods: parts.slice(0, -1), key: parts[parts.length - 1] ?? '' }
}

/**
 * O Option do Mac trocava a letra ("Alt+Å"): a captura nova lê a posição, então
 * não bate mais. O Ç fica (Alt+ç no ABNT2 é a tecla Ç de verdade).
 */
function isMacOptionChar(mods: string[], key: string): boolean {
  const alt = mods.some((m) => m.toLowerCase() === 'alt')
  return alt && /[^\x00-\x7f]/.test(key) && key.toUpperCase() !== 'Ç'
}

/** Atalho salvo pela mesa antiga (ou já canônico) → canônico, ou null. */
export function normalizeLegacyHotkey(raw: string): string | null {
  const { mods, key } = splitLegacy(raw)
  if (isMacOptionChar(mods, key)) return null
  const shifted = mods.some((m) => m.toLowerCase() === 'shift')
  const digit = shifted ? SHIFTED_DIGITS[key] : undefined
  return normalizeHotkey([...mods, digit ?? key].join('+'))
}
