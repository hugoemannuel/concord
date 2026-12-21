import { nativeImage } from 'electron'
import { readFileSync } from 'fs'

/** Ícones pequenos da bandeja do Linux (PNG 32 px e 64 px para telas HiDPI). */
export interface TrayIcons {
  small: string
  large: string
}

/**
 * Ícone da bandeja no Linux: o painel recebe o PNG pronto por D-Bus e o
 * redimensiona; mandar os 512 px do ícone do app ficaria serrilhado.
 */
export function linuxTrayImage(icons?: TrayIcons): Electron.NativeImage | null {
  if (!icons) return null
  try {
    const image = nativeImage.createEmpty()
    image.addRepresentation({ scaleFactor: 1, buffer: readFileSync(icons.small) })
    image.addRepresentation({ scaleFactor: 2, buffer: readFileSync(icons.large) })
    return image.isEmpty() ? null : image
  } catch {
    return null
  }
}
