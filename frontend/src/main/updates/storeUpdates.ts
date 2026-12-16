// Atualização do app instalado pela Microsoft Store (docs/adr/0106): quem
// baixa e instala a versão nova é a loja; o electron-updater fica desligado e o
// "Atualizar" (também o do modal de versão obrigatória) abre a página do app lá.
import { shell } from 'electron'
import { isWindowsStore, storePageUrl } from '../app/windowsStore'
import { logUpdate } from './updateLog'

/** O app veio da Microsoft Store: a atualização é dela. */
export function storeManagesUpdates(): boolean {
  return isWindowsStore()
}

/** Abre a página do app na Microsoft Store (ID do produto embutido no build). */
export function openStorePage(): void {
  shell
    .openExternal(storePageUrl(__SALINHA_STORE_PRODUCT_ID__))
    .catch((error) => logUpdate('não abriu a Microsoft Store', error))
}
