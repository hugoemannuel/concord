import { mouseButtonFromHook, mouseButtonOf } from '../../renderer/src/features/settings/lib/keybinds'
import { parseHotkey, type Modifier } from '../../renderer/src/shared/lib/hotkeys/hotkey'
import { hookKeycodes } from './hookKeys'
import type { HookKeyEvent } from './hookMatcher'
import type { HookMouseEvent } from './inputHook'

// A tecla do apertar para falar pelo hook global (ADR 0110). Diferente dos
// atalhos (hookMatcher.ts): importa quando ela solta, e modificador a mais não
// atrapalha (no jogo se fala correndo com o Shift apertado). Cada função
// devolve true (apertou), false (soltou) ou null (nada a avisar). Soltar avisa
// sempre: ao trocar de chamada, a janela pode ter ficado com um apertar de antes.

type Change = boolean | null

export interface TalkMatcher {
  keydown: (e: HookKeyEvent) => Change
  keyup: (e: HookKeyEvent) => Change
  mousedown: (e: HookMouseEvent) => Change
  mouseup: (e: HookMouseEvent) => Change
  /** Solta à força (tela bloqueada, PC suspenso: o keyup não chega). */
  release: () => Change
}

type ModifierFlag = 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'

const FLAGS: Record<Modifier, ModifierFlag> = {
  Ctrl: 'ctrlKey',
  Alt: 'altKey',
  Shift: 'shiftKey',
  Super: 'metaKey'
}
/** VC_* de cada modificador, esquerdo e direito. */
const FLAG_KEYCODES: Record<ModifierFlag, number[]> = {
  ctrlKey: [0x1d, 0x0e1d],
  altKey: [0x38, 0x0e38],
  shiftKey: [0x2a, 0x36],
  metaKey: [0x0e5b, 0x0e5c]
}

/** Ctrl do atalho é o Cmd no Mac (CommandOrControl). */
function flagOf(modifier: Modifier, isMac: boolean): ModifierFlag {
  return modifier === 'Ctrl' && isMac ? 'metaKey' : FLAGS[modifier]
}

/** O que aperta e o que solta a tecla. */
interface Talk {
  presses: (e: HookKeyEvent) => boolean
  releases: (e: HookKeyEvent) => boolean
  button: number | null
}

function parseTalk(binding: string, isMac: boolean): Talk | null {
  const button = mouseButtonOf(binding)
  if (button !== null) return { presses: () => false, releases: () => false, button }
  const hotkey = parseHotkey(binding)
  const codes = hotkey ? hookKeycodes(hotkey.key) : []
  if (!hotkey || codes.length === 0) return null
  const flags = hotkey.mods.map((m) => flagOf(m, isMac))
  const releasing = new Set([...codes, ...flags.flatMap((f) => FLAG_KEYCODES[f])])
  return {
    presses: (e) => codes.includes(e.keycode) && flags.every((f) => e[f]),
    releases: (e) => releasing.has(e.keycode),
    button: null
  }
}

/** null = o hook não reconhece esta tecla. */
export function createTalkMatcher(binding: string, isMac: boolean): TalkMatcher | null {
  const talk = parseTalk(binding, isMac)
  if (!talk) return null
  let held = false
  const press = (): Change => {
    if (held) return null
    held = true
    return true
  }
  const letGo = (): Change => {
    held = false
    return false
  }
  const isButton = (e: HookMouseEvent): boolean =>
    talk.button !== null &&
    typeof e.button === 'number' &&
    mouseButtonFromHook(e.button) === talk.button
  return {
    keydown: (e) => (talk.presses(e) ? press() : null),
    keyup: (e) => (talk.releases(e) ? letGo() : null),
    mousedown: (e) => (isButton(e) ? press() : null),
    mouseup: (e) => (isButton(e) ? letGo() : null),
    release: () => (held ? letGo() : null)
  }
}
