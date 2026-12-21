import { mouseButtonOf, type Binding } from '../../settings/lib/keybinds'
import { yieldsToTextField } from '../../settings/lib/shortcutGate'
import { hotkeyCandidates } from '../../../shared/lib/hotkeys/captureHotkey'
import { isEditableElement } from '../../../shared/lib/hotkeys/editableTarget'
import { parseHotkey, type Modifier } from '../../../shared/lib/hotkeys/hotkey'

// A tecla do apertar para falar com a janela em foco (ADR 0110). No navegador é
// o único caminho; no desktop soma com o hook global e segura a tecla (Espaço
// não rola a página, o botão lateral não volta).

export interface TalkKeyEvents {
  down: () => void
  /** Soltou de verdade. */
  up: () => void
  /** A janela perdeu o foco com a tecla apertada: o keyup não chega mais aqui. */
  blur: () => void
}

/** Campos `<input>` onde não se escreve: neles a tecla de falar vale. */
const NO_TEXT_INPUTS = new Set(['range', 'radio', 'checkbox', 'button', 'submit', 'color', 'file'])

/**
 * A tecla que escreve, com o foco num campo de texto, só escreve. O foco fica no
 * controle de volume depois de arrastar, e ali ela tem que abrir o microfone.
 */
export function onlyTypes(binding: Binding, target: EventTarget | null): boolean {
  if (!yieldsToTextField(binding, isEditableElement(target))) return false
  const { tagName, type } = target as HTMLInputElement
  return !(tagName === 'INPUT' && NO_TEXT_INPUTS.has(type))
}

type KeyMatch = 'exact' | 'extra' | null

/** `extra`: a tecla do atalho com modificador a mais (falar correndo com o Shift apertado). */
function matchKey(binding: Binding, e: KeyboardEvent, isMac: boolean): KeyMatch {
  const candidates = hotkeyCandidates(e, isMac)
  if (candidates.includes(binding)) return 'exact'
  const wanted = parseHotkey(binding)
  const covers = (candidate: string): boolean => {
    const pressed = parseHotkey(candidate)
    return pressed?.key === wanted?.key && !!wanted?.mods.every((m) => pressed?.mods.includes(m))
  }
  return wanted && candidates.some(covers) ? 'extra' : null
}

/** `KeyboardEvent.key` de cada modificador do atalho. */
function modifierKeys(modifier: Modifier, isMac: boolean): string[] {
  if (modifier === 'Ctrl') return isMac ? ['Control', 'Meta'] : ['Control']
  if (modifier === 'Super') return ['Meta']
  return modifier === 'Alt' ? ['Alt', 'AltGraph'] : ['Shift']
}

function listenKeyboard(
  binding: Binding,
  isMac: boolean,
  events: TalkKeyEvents
): Record<string, (e: never) => void> {
  const releasing = new Set(parseHotkey(binding)?.mods.flatMap((m) => modifierKeys(m, isMac)))
  // No Mac o navegador não entrega o keyup de uma tecla solta com o Cmd apertado.
  if (isMac) releasing.add('Meta')
  /** `code` da tecla que está apertada, ou null. */
  let held: string | null = null
  const release = (notify: () => void): void => {
    if (held === null) return
    held = null
    notify()
  }
  return {
    keydown: (e: KeyboardEvent) => {
      if (held === e.code) return e.preventDefault()
      const match = matchKey(binding, e, isMac)
      if (!match || onlyTypes(binding, e.target)) return
      if (match === 'exact') e.preventDefault()
      if (held === null) events.down()
      held = e.code
    },
    keyup: (e: KeyboardEvent) => {
      if (e.code === held || releasing.has(e.key)) release(events.up)
    },
    blur: () => release(events.blur)
  }
}

function listenMouse(button: number, events: TalkKeyEvents): Record<string, (e: never) => void> {
  let held = false
  const release = (notify: () => void): void => {
    if (!held) return
    held = false
    notify()
  }
  /** Os botões laterais navegam por padrão: segura o clique inteiro. */
  const own = (e: MouseEvent, run?: () => void): void => {
    if (e.button !== button) return
    e.preventDefault()
    run?.()
  }
  return {
    mousedown: (e: MouseEvent) =>
      own(e, () => {
        if (!held) events.down()
        held = true
      }),
    mouseup: (e: MouseEvent) => own(e, () => release(events.up)),
    auxclick: (e: MouseEvent) => own(e),
    blur: () => release(events.blur)
  }
}

/** Escuta a tecla (ou o botão do mouse) na janela; devolve o "parar". */
export function listenTalkKey(
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  binding: Binding,
  isMac: boolean,
  events: TalkKeyEvents
): () => void {
  const button = mouseButtonOf(binding)
  const listeners =
    button === null ? listenKeyboard(binding, isMac, events) : listenMouse(button, events)
  const entries = Object.entries(listeners) as [string, EventListener][]
  // Na captura: antes dos atalhos do app, que ignoram a tecla já segurada.
  for (const [type, listener] of entries) target.addEventListener(type, listener, true)
  return () => {
    for (const [type, listener] of entries) target.removeEventListener(type, listener, true)
  }
}
