import { clipboard, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { contextMenuItems, type ContextMenuItem } from './contextMenu'

// Liga o menu montado em contextMenu.ts ao Electron. Onde o app abre o
// próprio menu, o renderer cancela o contextmenu e este evento não vem.

type OpenLink = (url: string) => void

function clickFor(
  item: Extract<ContextMenuItem, { action: string }>,
  openLink: OpenLink
): () => void {
  const actions = { copyLink: (url: string) => clipboard.writeText(url), openLink }
  return () => actions[item.action](item.url)
}

function menuOption(item: ContextMenuItem, openLink: OpenLink): MenuItemConstructorOptions {
  if ('type' in item) return { type: 'separator' }
  if ('role' in item) return { label: item.label, role: item.role, enabled: item.enabled ?? true }
  return { label: item.label, click: clickFor(item, openLink) }
}

/** Botão direito: copiar seleção, copiar/abrir link e editar campos. */
export function attachContextMenu(window: BrowserWindow, openLink: OpenLink): void {
  window.webContents.on('context-menu', (_event, params) => {
    const template = contextMenuItems(params).map((item) => menuOption(item, openLink))
    if (template.length > 0) Menu.buildFromTemplate(template).popup({ window })
  })
}
