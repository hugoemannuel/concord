// Onde um menu flutuante abre e o teclado dele (menus "…" do app). Puro, sem DOM.
import { nextMenuIndex } from './menuNav'

export interface Rect {
  top: number
  bottom: number
  left: number
  right: number
}

export interface Size {
  width: number
  height: number
}

const GAP = 4

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max))

/**
 * Onde o menu abre: embaixo do botão e alinhado pela direita dele; sem espaço
 * embaixo, em cima. Nunca sai da janela (margem de 8px em volta).
 */
export function menuPosition(
  anchor: Rect,
  menu: Size,
  viewport: Size,
  margin = 8
): { left: number; top: number } {
  const left = clamp(anchor.right - menu.width, margin, viewport.width - menu.width - margin)
  const below = anchor.bottom + GAP
  const fitsBelow = below + menu.height <= viewport.height - margin
  const top = fitsBelow ? below : anchor.top - GAP - menu.height
  return { left, top: clamp(top, margin, viewport.height - menu.height - margin) }
}

/**
 * Tecla no menu aberto: Esc e Tab fecham ('close'); setas, Home e End dizem
 * qual item focar; o resto não é com o menu (null).
 */
export function menuKeyAction(
  key: string,
  current: number,
  count: number
): 'close' | number | null {
  if (key === 'Escape' || key === 'Tab') return 'close'
  return nextMenuIndex(current, count, key)
}
