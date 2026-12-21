// Ícones do app (docs/adr/0118): os ids valem no main, na preload e no
// renderer. Os desenhos vêm de scripts/generate-app-icons.

export const APP_ICON_IDS = [
  'padrao',
  'noite',
  'estrelado',
  'por-do-sol',
  'dourado',
  'gibi',
  'papel',
  'floresta',
  'oceano',
  'algodao-doce',
  'neon'
] as const

export type AppIconId = (typeof APP_ICON_IDS)[number]

export const DEFAULT_APP_ICON: AppIconId = 'padrao'

export function parseAppIconId(raw: unknown): AppIconId | null {
  return APP_ICON_IDS.find((id) => id === raw) ?? null
}
