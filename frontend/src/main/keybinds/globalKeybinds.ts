import { app, globalShortcut, ipcMain, type BrowserWindow } from 'electron'
import {
  isValidBinding,
  mouseButtonFromHook
} from '../../renderer/src/features/settings/lib/keybinds'
import { appendLog } from '../app/appLog'
import { planGlobal, type Wanted } from './globalPlan'
import { createHookMatcher, type HookKeyEvent, type HookMatcher } from './hookMatcher'

// Atalhos de voz que valem com o app em segundo plano (ADR 0076). Combinação
// com Ctrl/Alt/Super: globalShortcut do Electron. Tecla sozinha ou só com Shift
// (e tecla que o accelerator não representa): hook de teclado do uiohook-napi,
// que não tira a tecla dos outros programas. Botão do mouse: o mesmo hook. O
// hook só fica ligado enquanto houver algo para ele. O renderer manda a lista e
// escuta 'keybinds:fire'; a resposta diz, por ação, 'ok' | 'taken' | 'unsupported'.

/** Ações que podem ser globais (ids de lib/shortcuts com canBeGlobal). */
const GLOBAL_IDS = new Set(['toggleMute', 'toggleDeafen'])

type GlobalStatus = 'ok' | 'taken' | 'unsupported'
type Listener = (e: never) => void

interface InputHook {
  on: (event: 'mousedown' | 'keydown' | 'keyup', listener: Listener) => void
  off: (event: 'mousedown' | 'keydown' | 'keyup', listener: Listener) => void
  start: () => void
  stop: () => void
}

let getMain: () => BrowserWindow | null = () => null
let wanted: Wanted[] = []
let suspended = false
let quitting = false
let registered: string[] = []
/** MouseEvent.button → ação. */
let mouseActions = new Map<number, string>()
let keys: HookMatcher = createHookMatcher([], false)
let hook: InputHook | null = null
let hookRunning = false

function parseWanted(raw: unknown): Wanted[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, GLOBAL_IDS.size).filter((item): item is Wanted => {
    const { id, binding } = (item ?? {}) as { id?: unknown; binding?: unknown }
    return typeof id === 'string' && GLOBAL_IDS.has(id) && isValidBinding(binding)
  })
}

function fire(id: string | null | undefined): void {
  if (quitting || !id) return
  getMain()?.webContents.send('keybinds:fire', id)
}

const onMouseDown = (e: { button: unknown }): void => {
  const button = typeof e.button === 'number' ? mouseButtonFromHook(e.button) : null
  fire(button === null ? null : mouseActions.get(button))
}
const onKeyDown = (e: HookKeyEvent): void => fire(keys.keydown(e))
const onKeyUp = (e: HookKeyEvent): void => keys.keyup(e)

const LISTENERS: ['mousedown' | 'keydown' | 'keyup', Listener][] = [
  ['mousedown', onMouseDown],
  ['keydown', onKeyDown],
  ['keyup', onKeyUp]
]

async function loadHook(): Promise<InputHook> {
  const mod = (await import('uiohook-napi')) as unknown as { uIOhook: InputHook }
  return mod.uIOhook
}

async function startHook(): Promise<boolean> {
  if (hookRunning) return true
  try {
    hook ??= await loadHook()
    if (quitting) return false
    // Ouvintes só depois de ligar: um start que falha não deixa ouvinte para trás.
    hook.start()
    for (const [event, listener] of LISTENERS) hook.on(event, listener)
    hookRunning = true
    return true
  } catch (err) {
    appendLog('audio.log', `keybinds: hook global indisponível: ${String(err)}`)
    return false
  }
}

function stopHook(): void {
  keys.reset()
  if (!hook || !hookRunning) return
  hookRunning = false
  try {
    for (const [event, listener] of LISTENERS) hook.off(event, listener)
    hook.stop()
  } catch {
    // Já parado.
  }
}

function releaseKeyboard(): void {
  for (const accelerator of registered) {
    try {
      globalShortcut.unregister(accelerator)
    } catch {
      // Não estava registrado.
    }
  }
  registered = []
}

function tryRegister(accelerator: string, id: string): boolean {
  try {
    return globalShortcut.register(accelerator, () => fire(id))
  } catch {
    return false
  }
}

/** Registra no sistema as combinações e diz, por ação, se ficou valendo. */
function registerAccelerators(list: { id: string; accelerator: string }[]): Record<string, GlobalStatus> {
  const result: Record<string, GlobalStatus> = {}
  for (const { id, accelerator } of list) {
    const ok = tryRegister(accelerator, id)
    if (ok) registered.push(accelerator)
    result[id] = ok ? 'ok' : 'taken'
  }
  return result
}

/** Liga (ou desliga) o hook para as teclas e os botões que precisam dele. */
async function applyHook(result: Record<string, GlobalStatus>): Promise<void> {
  for (const id of keys.unsupported) result[id] = 'unsupported'
  const ids = [...keys.ids, ...mouseActions.values()]
  if (ids.length === 0) return stopHook()
  const status: GlobalStatus = (await startHook()) ? 'ok' : 'unsupported'
  for (const id of ids) result[id] = status
}

/** Aplica a lista pedida e diz, por ação, se ficou valendo. Ver applyInOrder. */
async function apply(): Promise<Record<string, GlobalStatus>> {
  releaseKeyboard()
  const active = suspended || quitting ? [] : wanted
  const plan = planGlobal(active)
  mouseActions = plan.mouse
  keys = createHookMatcher(plan.keys, process.platform === 'darwin')
  const result = registerAccelerators(plan.accelerators)
  await applyHook(result)
  return result
}

let pending: Promise<unknown> = Promise.resolve()

/**
 * Um apply por vez, na ordem dos pedidos: o primeiro carrega o hook (await), e um
 * pedido novo no meio não pode ligar ouvintes em dobro nem ser desfeito pelo velho.
 */
function applyInOrder(): Promise<Record<string, GlobalStatus>> {
  const next = pending.catch(() => undefined).then(apply)
  pending = next
  return next
}

export function setupGlobalKeybinds(getMainWindow: () => BrowserWindow | null): void {
  getMain = getMainWindow
  ipcMain.handle('keybinds:set-global', async (event, raw: unknown) => {
    if (quitting || event.sender !== getMainWindow()?.webContents) return {}
    wanted = parseWanted(raw)
    return applyInOrder()
  })
  // Gravando um atalho nas configurações: soltar tudo para a tecla chegar na página.
  ipcMain.on('keybinds:suspend', (event, on: unknown) => {
    if (quitting || event.sender !== getMainWindow()?.webContents) return
    suspended = on === true
    void applyInOrder().then((result) => {
      if (!suspended) getMainWindow()?.webContents.send('keybinds:status', result)
    })
  })
  app.on('before-quit', () => {
    quitting = true
    releaseKeyboard()
    stopHook()
  })
}
