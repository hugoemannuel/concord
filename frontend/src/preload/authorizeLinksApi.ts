import { ipcRenderer } from 'electron'

// window.api.authorizeLinks: o pedido de um programa que chegou por
// salinha://autorizar?… e a volta para ele (main/app/authorizeLink).
export const authorizeLinksApi = {
  /** Rota do pedido que chegou e ainda não foi aberto (busca uma vez só), ou null. */
  takePending(): Promise<string | null> {
    return ipcRenderer.invoke('authorize:take-pending')
  },
  /** Chegou um pedido (busque com takePending). Retorna unsubscribe. */
  onPending(cb: () => void): () => void {
    const listener = (): void => cb()
    ipcRenderer.on('authorize:open', listener)
    return () => ipcRenderer.removeListener('authorize:open', listener)
  },
  /** Abre o programa fora do app; false se o endereço não vale ou nada abriu. */
  returnToProgram(url: string): Promise<boolean> {
    return ipcRenderer.invoke('authorize:return', url)
  }
}
