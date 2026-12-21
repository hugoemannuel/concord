import { app, ipcMain, powerMonitor, type BrowserWindow } from 'electron'
import { isValidBinding } from '../../renderer/src/features/settings/lib/keybinds'
import type { TalkHookStatus } from '../../shared/pushToTalk'
import { holdInputHook, releaseInputHook } from './inputHook'
import { createTalkMatcher, type TalkMatcher } from './talkMatcher'

// Apertar para falar com o app em segundo plano (ADR 0110): a janela diz a
// tecla (só em chamada, ou testando nas configurações), o hook a vê sem tirá-la
// do jogo e a janela recebe "apertou" e "soltou" em 'push-to-talk:key'.

const HOOK_OWNER = 'push-to-talk'

let talk: TalkMatcher | null = null
/** Mac sem a permissão: cada tentativa abriria o pedido do sistema de novo. */
let denied = false

/**
 * `hookAllowed` false (Wayland): o hook do X11 só vê as janelas do XWayland. A
 * tecla apertada numa e solta fora dela deixaria o microfone aberto.
 */
export function setupPushToTalk(
  getMainWindow: () => BrowserWindow | null,
  hookAllowed: boolean
): void {
  const send = (change: boolean | null | undefined): void => {
    if (typeof change === 'boolean') getMainWindow()?.webContents.send('push-to-talk:key', change)
  }

  const arm = async (binding: string): Promise<TalkHookStatus> => {
    const isMac = process.platform === 'darwin'
    const allowed = hookAllowed && !denied
    talk = allowed ? createTalkMatcher(binding, isMac) : null
    if (!talk) {
      releaseInputHook(HOOK_OWNER)
      return allowed ? 'key' : 'system'
    }
    const matcher = talk
    const held = await holdInputHook(HOOK_OWNER, {
      keydown: (e) => send(matcher.keydown(e)),
      keyup: (e) => send(matcher.keyup(e)),
      mousedown: (e) => send(matcher.mousedown(e)),
      mouseup: (e) => send(matcher.mouseup(e))
    })
    // Tecla trocada enquanto ligava também volta false, e não é falta de permissão.
    if (!held && isMac && talk === matcher) denied = true
    return held ? 'ok' : 'system'
  }

  const disarm = (): TalkHookStatus => {
    talk = null
    releaseInputHook(HOOK_OWNER)
    return 'off'
  }

  ipcMain.handle('push-to-talk:set', (event, binding: unknown) => {
    if (event.sender !== getMainWindow()?.webContents) return 'off'
    return isValidBinding(binding) ? arm(binding) : disarm()
  })

  // Com a tela bloqueada ou o PC suspenso o keyup não chega: solta por conta própria.
  const release = (): void => send(talk?.release())
  powerMonitor.on('lock-screen', release)
  powerMonitor.on('suspend', release)
  app.on('before-quit', () => void disarm())
}
