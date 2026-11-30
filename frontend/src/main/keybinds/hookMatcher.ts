import { parseHotkey, type Hotkey } from '../../renderer/src/shared/lib/hotkeys/hotkey'
import { hookKeycodes } from './hookKeys'

// Atalhos de teclado pelo hook global (uiohook-napi): ele vê as teclas de todo
// o sistema sem tirá-las dos outros programas. O hook repete o keydown com a
// tecla segurada: só a primeira vale, até soltar. Os modificadores têm que ser
// exatamente os do atalho ("Delete" não dispara com Ctrl+Delete).

export interface HookKeyEvent {
  keycode: number
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

interface WantedMods {
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

interface Entry {
  id: string
  mods: WantedMods
}

export interface HookMatcher {
  /** A ação desta tecla apertada agora, ou null. */
  keydown: (e: HookKeyEvent) => string | null
  keyup: (e: HookKeyEvent) => void
  /** Esquece as teclas seguradas (hook parado ou reiniciado). */
  reset: () => void
  /** Ações que o hook cuida. */
  ids: string[]
  /** Ações que o hook não consegue (tecla sem keycode ou atalho inválido). */
  unsupported: string[]
}

/** Ctrl do atalho é o Cmd no Mac (CommandOrControl); Super é Win/Cmd. */
function wantedMods(hotkey: Hotkey, isMac: boolean): WantedMods {
  const mods = new Set(hotkey.mods)
  const ctrl = mods.has('Ctrl')
  return {
    ctrlKey: ctrl && !isMac,
    altKey: mods.has('Alt'),
    shiftKey: mods.has('Shift'),
    metaKey: mods.has('Super') || (ctrl && isMac)
  }
}

function sameMods(e: HookKeyEvent, mods: WantedMods): boolean {
  return (
    e.ctrlKey === mods.ctrlKey &&
    e.altKey === mods.altKey &&
    e.shiftKey === mods.shiftKey &&
    e.metaKey === mods.metaKey
  )
}

export function createHookMatcher(
  wanted: { id: string; binding: string }[],
  isMac: boolean
): HookMatcher {
  const byKeycode = new Map<number, Entry[]>()
  const ids: string[] = []
  const unsupported: string[] = []
  for (const { id, binding } of wanted) {
    const hotkey = parseHotkey(binding)
    const codes = hotkey ? hookKeycodes(hotkey.key) : []
    if (!hotkey || codes.length === 0) {
      unsupported.push(id)
      continue
    }
    ids.push(id)
    const entry = { id, mods: wantedMods(hotkey, isMac) }
    for (const code of codes) byKeycode.set(code, [...(byKeycode.get(code) ?? []), entry])
  }

  const pressed = new Set<number>()
  return {
    keydown: (e) => {
      if (pressed.has(e.keycode)) return null
      pressed.add(e.keycode)
      return byKeycode.get(e.keycode)?.find((entry) => sameMods(e, entry.mods))?.id ?? null
    },
    keyup: (e) => void pressed.delete(e.keycode),
    reset: () => pressed.clear(),
    ids,
    unsupported
  }
}
