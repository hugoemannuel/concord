import { ipcRenderer } from 'electron'
import type { TalkHookStatus } from '../shared/pushToTalk'

// window.api.pushToTalk: a tecla de falar com o app em segundo plano
// (main/keybinds/pushToTalkHook, docs/adr/0110).
export const pushToTalkApi = {
  /** Liga a tecla no hook global (null desliga) e diz se ela vale fora da janela. */
  set(binding: string | null): Promise<TalkHookStatus> {
    return ipcRenderer.invoke('push-to-talk:set', binding)
  },
  /** A tecla foi apertada (true) ou solta (false). Retorna unsubscribe. */
  onKey(cb: (down: boolean) => void): () => void {
    const listener = (_e: unknown, down: unknown): void => cb(down === true)
    ipcRenderer.on('push-to-talk:key', listener)
    return () => ipcRenderer.removeListener('push-to-talk:key', listener)
  }
}
