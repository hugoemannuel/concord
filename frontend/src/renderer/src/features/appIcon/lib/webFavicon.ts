import { DEFAULT_APP_ICON, parseAppIconId, type AppIconId } from '../../../../../shared/appIcons'
import { APP_ICONS } from './appIconCatalog'

// Ícone da aba no navegador: a escolha fica neste navegador (localStorage) e
// troca os <link rel="icon"> que o build web põe na página (vite.web.config.ts).

const STORAGE_KEY = 'salinha-app-icon'

export function readWebIcon(): AppIconId {
  try {
    return parseAppIconId(localStorage.getItem(STORAGE_KEY)) ?? DEFAULT_APP_ICON
  } catch {
    return DEFAULT_APP_ICON
  }
}

export function saveWebIcon(id: AppIconId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Sem armazenamento: vale só até fechar a aba.
  }
}

export function applyFavicon(id: AppIconId): void {
  const icon = APP_ICONS.find((i) => i.id === id)
  if (!icon) return
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((link) => {
    link.href = link.type === 'image/svg+xml' ? icon.svg : icon.png
  })
}

/** Ao abrir: aplica a escolha salva e acompanha a troca feita em outra aba. */
export function startWebAppIcon(): void {
  const saved = readWebIcon()
  if (saved !== DEFAULT_APP_ICON) applyFavicon(saved)
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) applyFavicon(parseAppIconId(e.newValue) ?? DEFAULT_APP_ICON)
  })
}
