import { clipboard, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { contextMenuItems, type ContextMenuItem } from './contextMenu'

// Liga o menu montado em contextMenu.ts ao Electron. Onde o app abre o
// próprio menu, o renderer cancela o contextmenu e este evento não vem.

type OpenLink = (url: string) => void

function clickFor(
  item: Extract<ContextMenuItem, { action: string }>,
  window: BrowserWindow,
  openLink: OpenLink
): () => void {
  const contents = window.webContents
  const actions = {
    copyLink: (value: string) => clipboard.writeText(value),
    openLink,
    replace: (value: string) => contents.replaceMisspelling(value),
    addWord: (value: string) => void contents.session.addWordToSpellCheckerDictionary(value)
  }
  const value = 'url' in item ? item.url : item.word
  return () => actions[item.action](value)
}

function menuOption(
  item: ContextMenuItem,
  window: BrowserWindow,
  openLink: OpenLink
): MenuItemConstructorOptions {
  if ('type' in item) return { type: 'separator' }
  if ('role' in item) return { label: item.label, role: item.role, enabled: item.enabled ?? true }
  if ('action' in item) return { label: item.label, click: clickFor(item, window, openLink) }
  return { label: item.label, enabled: item.enabled }
}

/** Botão direito: corretor, copiar seleção, copiar/abrir link e editar campos. */
export function attachContextMenu(window: BrowserWindow, openLink: OpenLink): void {
  window.webContents.on('context-menu', (_event, params) => {
    const template = contextMenuItems(params).map((item) => menuOption(item, window, openLink))
    if (template.length > 0) Menu.buildFromTemplate(template).popup({ window })
  })
}
