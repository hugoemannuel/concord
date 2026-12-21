import { appendLog } from '../app/appLog'
import type { HookKeyEvent } from './hookMatcher'

// O hook nativo de teclado e mouse (uiohook-napi), dividido entre quem precisa
// dele (atalhos globais, apertar para falar). Fica ligado só enquanto houver
// dono, e um dono que não conseguiu ligar não recebe nada depois.

export interface HookMouseEvent {
  /** 1 esquerdo, 2 direito, 3 meio, 4 e 5 laterais… */
  button: unknown
}

export interface HookHandlers {
  keydown?: (e: HookKeyEvent) => void
  keyup?: (e: HookKeyEvent) => void
  mousedown?: (e: HookMouseEvent) => void
  mouseup?: (e: HookMouseEvent) => void
}

type HookEvent = keyof HookHandlers
type Listener = (e: never) => void

interface NativeHook {
  on: (event: HookEvent, listener: Listener) => void
  off: (event: HookEvent, listener: Listener) => void
  start: () => void
  stop: () => void
}

const owners = new Map<string, HookHandlers>()
let hook: NativeHook | null = null
let running = false

const LISTENERS: [HookEvent, Listener][] = [
  ['keydown', (e: HookKeyEvent) => owners.forEach((o) => o.keydown?.(e))],
  ['keyup', (e: HookKeyEvent) => owners.forEach((o) => o.keyup?.(e))],
  ['mousedown', (e: HookMouseEvent) => owners.forEach((o) => o.mousedown?.(e))],
  ['mouseup', (e: HookMouseEvent) => owners.forEach((o) => o.mouseup?.(e))]
]

async function loadHook(): Promise<NativeHook> {
  const mod = (await import('uiohook-napi')) as unknown as { uIOhook: NativeHook }
  return mod.uIOhook
}

function start(native: NativeHook): void {
  if (running || owners.size === 0) return
  // Ouvintes só depois de ligar: um start que falha não deixa ouvinte para trás.
  native.start()
  for (const [event, listener] of LISTENERS) native.on(event, listener)
  running = true
}

function stop(): void {
  if (!hook || !running) return
  running = false
  try {
    for (const [event, listener] of LISTENERS) hook.off(event, listener)
    hook.stop()
  } catch {
    // Já parado.
  }
}

/** Entrega os eventos a `owner` (troca os de antes) e liga o hook; false = não ligou. */
export async function holdInputHook(owner: string, handlers: HookHandlers): Promise<boolean> {
  owners.set(owner, handlers)
  try {
    hook ??= await loadHook()
    start(hook)
    // Solto enquanto o módulo carregava: não vale mais.
    return running && owners.has(owner)
  } catch (err) {
    owners.delete(owner)
    appendLog('audio.log', `keybinds: hook global indisponível: ${String(err)}`)
    return false
  }
}

/** `owner` não precisa mais; sem ninguém, o hook desliga. */
export function releaseInputHook(owner: string): void {
  owners.delete(owner)
  if (owners.size === 0) stop()
}
