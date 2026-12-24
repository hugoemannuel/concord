export interface PanelSize {
  width: number
  height: number
}

/** O painel de sempre (22.5rem × 30rem). */
export const DEFAULT_PANEL_SIZE: PanelSize = { width: 360, height: 480 }

const MIN: PanelSize = { width: 280, height: 200 }
const MAX: PanelSize = { width: 720, height: 760 }

const clamp = (value: number, min: number, max: number): number => Math.round(Math.min(Math.max(value, min), max))

/** O tamanho que o plugin pediu, dentro do que cabe; campo ausente fica como está. */
export function resizePanel(current: PanelSize, asked: { largura?: number; altura?: number }): PanelSize {
  return {
    width: clamp(asked.largura ?? current.width, MIN.width, MAX.width),
    height: clamp(asked.altura ?? current.height, MIN.height, MAX.height)
  }
}
