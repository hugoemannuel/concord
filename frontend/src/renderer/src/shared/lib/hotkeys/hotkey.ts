import { keyInfo, keyToken } from './hotkeyKeys'

// Um atalho de teclado é `[modificadores]+tecla`: zero ou mais de Ctrl, Alt,
// Shift e Super (Win) e exatamente uma tecla. Salvo como string no estilo do
// accelerator do Electron ("Ctrl+Shift+M", "PageDown", "Alt+num7"), sempre na
// forma canônica: modificadores nesta ordem e o token da tecla (hotkeyKeys.ts).
// Esc não é tecla de atalho: cancela a gravação e sai da edição do overlay.
// Sem DOM: o main também usa.

export type Modifier = 'Ctrl' | 'Alt' | 'Shift' | 'Super'
export const MODIFIER_ORDER: readonly Modifier[] = ['Ctrl', 'Alt', 'Shift', 'Super']

export interface Hotkey {
  mods: Modifier[]
  key: string
}

const MODIFIER_ALIASES: Record<string, Modifier> = {
  ctrl: 'Ctrl',
  control: 'Ctrl',
  cmdorctrl: 'Ctrl',
  commandorcontrol: 'Ctrl',
  alt: 'Alt',
  option: 'Alt',
  shift: 'Shift',
  super: 'Super',
  meta: 'Super',
  cmd: 'Super',
  command: 'Super'
}

interface ParseState {
  mods: Set<Modifier>
  key: string | null
}

/** Uma parte do texto: modificador novo ou a (única) tecla. false = não vale. */
function addPart(state: ParseState, part: string): boolean {
  const mod = MODIFIER_ALIASES[part.toLowerCase()]
  if (mod) {
    if (state.mods.has(mod)) return false
    state.mods.add(mod)
    return true
  }
  const token = keyToken(part)
  if (!token || state.key) return false
  state.key = token
  return true
}

/** Texto (salvo, recebido ou digitado; aceita os apelidos do Electron) → atalho, ou null. */
export function parseHotkey(raw: unknown): Hotkey | null {
  if (typeof raw !== 'string') return null
  const state: ParseState = { mods: new Set(), key: null }
  for (const part of raw.split('+')) {
    if (!addPart(state, part.trim())) return null
  }
  if (!state.key) return null
  return { mods: MODIFIER_ORDER.filter((m) => state.mods.has(m)), key: state.key }
}

export function formatHotkey(hotkey: Hotkey): string {
  return [...MODIFIER_ORDER.filter((m) => hotkey.mods.includes(m)), hotkey.key].join('+')
}

/** Forma canônica do atalho, ou null se não for atalho. */
export function normalizeHotkey(raw: unknown): string | null {
  const hotkey = parseHotkey(raw)
  return hotkey ? formatHotkey(hotkey) : null
}

const MODIFIER_LABELS: Record<Modifier, [string, string]> = {
  // [Windows/Linux, macOS]
  // design-allow: notação de tecla (símbolos do Mac)
  Ctrl: ['Ctrl', '⌘'],
  // design-allow: notação de tecla (símbolos do Mac)
  Alt: ['Alt', '⌥'],
  // design-allow: notação de tecla (símbolos do Mac)
  Shift: ['Shift', '⇧'],
  // design-allow: notação de tecla (símbolos do Mac)
  Super: ['Win', '⌘']
}

/** Partes para mostrar na tela, ex.: ['Ctrl', 'Shift', 'M'] ou ['Page Down']. */
export function hotkeyLabels(binding: string, isMac: boolean): string[] {
  const hotkey = parseHotkey(binding)
  if (!hotkey) return [binding]
  const mods = hotkey.mods.map((m) => MODIFIER_LABELS[m][isMac ? 1 : 0])
  return [...mods, keyInfo(hotkey.key)?.label ?? hotkey.key]
}

/** O atalho numa linha, para dica e leitor de tela ("Ctrl+Page Down"). */
export function hotkeyLabel(binding: string, isMac = false): string {
  return hotkeyLabels(binding, isMac).join('+')
}

/** Tem Ctrl, Alt ou Super (o que não se aperta sem querer ao digitar). */
export function hasCommandModifier(hotkey: Hotkey): boolean {
  return hotkey.mods.some((m) => m !== 'Shift')
}

/**
 * Atalho "de digitar": sem Ctrl/Alt/Super, numa tecla que escreve ou edita
 * texto. Num campo editável ele não dispara: a tecla faz o trabalho dela.
 */
export function isTypingHotkey(binding: string): boolean {
  const hotkey = parseHotkey(binding)
  if (!hotkey || hasCommandModifier(hotkey)) return false
  return keyInfo(hotkey.key)?.text ?? false
}

/** O accelerator do Electron representa a tecla (dá para usar no globalShortcut)? */
export function isAcceleratorHotkey(binding: string): boolean {
  const hotkey = parseHotkey(binding)
  return Boolean(hotkey && keyInfo(hotkey.key)?.electron)
}

/**
 * Atalho → accelerator do Electron, ou null se ele não representa a tecla.
 * `commandOrControl`: Ctrl vira Cmd no macOS (atalhos do app).
 */
export function toAccelerator(binding: string, commandOrControl: boolean): string | null {
  const hotkey = parseHotkey(binding)
  if (!hotkey || !keyInfo(hotkey.key)?.electron) return null
  const ctrl = commandOrControl ? 'CommandOrControl' : 'Ctrl'
  return [...hotkey.mods.map((m) => (m === 'Ctrl' ? ctrl : m)), hotkey.key].join('+')
}
