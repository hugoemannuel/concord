import { nativeImage } from 'electron'
import { readFileSync } from 'fs'
import { badgeBitmap, badgeLabel } from './taskbarBadge'

/** Ícones pequenos da bandeja (PNG 32 px e 64 px para telas HiDPI). */
export interface TrayIcons {
  small: string
  large: string
}

/**
 * Ícone da bandeja. Com mensagens não lidas, o selo vermelho com o número vai
 * desenhado em cima: na bandeja não existe o overlay da barra de tarefas. Sem
 * elas, no Linux vão os PNGs prontos (o painel os recebe por D-Bus e
 * redimensiona; os 512 px do ícone do app ficariam serrilhados).
 */
export function trayImage(
  icons: TrayIcons & { window: string },
  unseen: number,
  platform: NodeJS.Platform
): Electron.NativeImage {
  const label = badgeLabel(unseen)
  if (!label && platform !== 'linux') return nativeImage.createFromPath(icons.window)
  try {
    const image = nativeImage.createEmpty()
    addScale(image, 1, icons.small, label)
    addScale(image, 2, icons.large, label)
    if (!image.isEmpty()) return image
  } catch {
    // PNG que não abre: vale o ícone inteiro, sem o selo (o número segue na dica).
  }
  return nativeImage.createFromPath(icons.window)
}

function addScale(image: Electron.NativeImage, scaleFactor: number, path: string, label: string | null): void {
  const png = readFileSync(path)
  if (!label) {
    image.addRepresentation({ scaleFactor, buffer: png })
    return
  }
  const icon = nativeImage.createFromBuffer(png)
  const { width } = icon.getSize()
  // Selo grande e fonte em pixels pares: o Windows a 100% reduz o ícone de 32
  // para 16 px, e o número precisa continuar legível.
  const badge = (width * 11) / 16
  const buffer = stampBadge(icon.toBitmap(), width, badgeBitmap(label, badge, width / 16), badge)
  image.addRepresentation({ scaleFactor, width, height: width, buffer })
}

/** O selo (BGRA) no canto de baixo à direita do ícone quadrado (BGRA), numa cópia. */
export function stampBadge(icon: Buffer, size: number, badge: Buffer, badgeSize: number): Buffer {
  const out = Buffer.from(icon)
  const offset = size - badgeSize
  for (let i = 0; i < badge.length; i += 4) {
    const alpha = badge[i + 3] / 255
    const x = (i / 4) % badgeSize
    const y = Math.floor(i / 4 / badgeSize)
    const at = ((y + offset) * size + x + offset) * 4
    for (let c = 0; c < 3; c++) out[at + c] = Math.round(badge[i + c] * alpha + out[at + c] * (1 - alpha))
    out[at + 3] = Math.round(255 * alpha + out[at + 3] * (1 - alpha))
  }
  return out
}
