// As contas do seletor de cor (shared/ui/colorPicker): hex ↔ HSV, o que a pessoa
// cola no campo HEX, o teclado na área de saturação e brilho e o ponteiro. Puro.

/** Matiz 0–360, saturação e brilho 0–1. */
export interface Hsv {
  h: number
  s: number
  v: number
}

const SHORT_HEX = /^[0-9a-f]{3}$/i
const LONG_HEX = /^[0-9a-f]{6}$/i

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))
const round2 = (n: number): number => Math.round(n * 100) / 100

/** O que a pessoa digitou ou colou (`abc`, `#AABBCC`, com espaços) → `#rrggbb`; outra coisa → null. */
export function parseHexInput(text: string): string | null {
  const digits = text.trim().replace(/^#/, '')
  if (SHORT_HEX.test(digits)) return `#${[...digits].map((d) => d + d).join('')}`.toLowerCase()
  return LONG_HEX.test(digits) ? `#${digits}`.toLowerCase() : null
}

function hueOf(r: number, g: number, b: number, max: number, d: number): number {
  if (d === 0) return 0
  if (max === r) return (((g - b) / d) % 6) * 60
  if (max === g) return ((b - r) / d + 2) * 60
  return ((r - g) / d + 4) * 60
}

/** `#rrggbb` já validada → HSV. */
export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  const h = (hueOf(r, g, b, max, d) + 360) % 360
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (k: number): number => {
    const x = (k + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(x, 4 - x, 1))
  }
  return `#${[f(5), f(3), f(1)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`
}

const SMALL = 0.01
const BIG = 0.1

/** Quanto cada tecla mexe: [eixo, sinal, passo fixo (Page) ou null (Shift decide)]. */
const AREA_KEYS: Record<string, ['s' | 'v', number, number | null]> = {
  ArrowRight: ['s', 1, null],
  ArrowLeft: ['s', -1, null],
  ArrowUp: ['v', 1, null],
  ArrowDown: ['v', -1, null],
  PageUp: ['v', 1, BIG],
  PageDown: ['v', -1, BIG],
  Home: ['s', -1, 1],
  End: ['s', 1, 1]
}

/** A tecla na área (setas, Page, Home/End; Shift = passo de 10%); null se não é dela. */
export function stepArea(hsv: Hsv, key: string, big: boolean): Hsv | null {
  const move = AREA_KEYS[key]
  if (!move) return null
  const [axis, sign, fixed] = move
  const step = fixed ?? (big ? BIG : SMALL)
  return { ...hsv, [axis]: round2(clamp01(hsv[axis] + sign * step)) }
}

const HUE_KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }

/** A tecla na barra de matiz, dando a volta no círculo; null se não é dela. */
export function stepHue(hue: number, key: string, big: boolean): number | null {
  const sign = HUE_KEYS[key]
  if (!sign) return null
  return (Math.round(hue) + sign * (big ? 10 : 1) + 360) % 360
}

/** Ponto do ponteiro → saturação (esquerda→direita) e brilho (baixo→cima). */
export function areaFromPoint(
  x: number,
  y: number,
  rect: { left: number; top: number; width: number; height: number }
): { s: number; v: number } {
  const s = rect.width > 0 ? clamp01((x - rect.left) / rect.width) : 0
  const v = rect.height > 0 ? 1 - clamp01((y - rect.top) / rect.height) : 1
  return { s: round2(s), v: round2(v) }
}

/** Ponto do ponteiro na barra de matiz → 0–359. */
export function hueFromPoint(x: number, rect: { left: number; width: number }): number {
  if (rect.width <= 0) return 0
  return Math.round(clamp01((x - rect.left) / rect.width) * 359)
}

/** "50%" para o leitor de tela. */
export const percent = (n: number): string => `${Math.round(n * 100)}%`
