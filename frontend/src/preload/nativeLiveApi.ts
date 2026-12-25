import { ipcRenderer } from 'electron'
import type {
  NativeLiveAvailability,
  NativeLiveEvent,
  NativeLivePick,
  NativeLiveQuality,
  NativeLiveStart
} from '../shared/nativeLive'

// window.api.nativeLive: a live pelo helper concord-live (main/nativeLive, docs/adr/0031 e 0135).
export const nativeLiveApi = {
  availability(): Promise<NativeLiveAvailability> {
    return ipcRenderer.invoke('native-live:availability')
  },
  /**
   * Windows: abre o seletor de tela; a fonte escolhida fica no main para o próximo
   * start(). Exige um clique recente, como o getDisplayMedia: o seletor aberto libera as
   * miniaturas da área de trabalho. O navigator daqui (mundo isolado) a página não troca.
   */
  async pick(): Promise<NativeLivePick> {
    if (!navigator.userActivation.isActive) throw new Error('o seletor de tela exige um clique')
    return ipcRenderer.invoke('native-live:pick')
  },
  start(start: NativeLiveStart): Promise<boolean> {
    return ipcRenderer.invoke('native-live:start', start)
  },
  setQuality(quality: NativeLiveQuality): void {
    ipcRenderer.send('native-live:quality', quality)
  },
  /** Liga e desliga as imagens pequenas da própria live. */
  setPreview(on: boolean): void {
    ipcRenderer.send('native-live:preview', on)
  },
  /**
   * A fonte escolhida passa para o Chromium (o motor falhou ou foi desligado): o
   * próximo getDisplayMedia a usa sem abrir o seletor. null = não há fonte.
   */
  handOver(): Promise<string | null> {
    return ipcRenderer.invoke('native-live:hand-over')
  },
  stop(): void {
    ipcRenderer.send('native-live:stop')
  },
  onEvent(cb: (event: NativeLiveEvent) => void): () => void {
    const listener = (_e: unknown, event: NativeLiveEvent): void => cb(event)
    ipcRenderer.on('native-live:event', listener)
    return () => ipcRenderer.removeListener('native-live:event', listener)
  }
}

export type NativeLiveApi = typeof nativeLiveApi
