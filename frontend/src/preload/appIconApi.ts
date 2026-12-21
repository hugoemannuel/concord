import { ipcRenderer } from 'electron'
import type { AppIconId } from '../shared/appIcons'

// window.api.appIcon: o ícone do app neste computador (main/appIcon).
export const appIconApi = {
  get(): Promise<AppIconId> {
    return ipcRenderer.invoke('app-icon:get')
  },
  /** O id que ficou valendo; null se o main recusou. */
  set(id: AppIconId): Promise<AppIconId | null> {
    return ipcRenderer.invoke('app-icon:set', id)
  }
}
