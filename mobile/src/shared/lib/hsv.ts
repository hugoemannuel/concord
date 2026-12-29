// Cópia do desktop (shared/lib/hsv.ts): aqui não há teclado; no lugar dele, as ações do leitor de tela.
// As contas do seletor de cor (shared/ui/colorPicker): hex ↔ HSV, o que a pessoa
// cola no campo HEX, os passos da área de saturação e brilho e o dedo. Puro.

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

export type AreaAxis = 's' | 'v'
const AREA_STEP = 0.05
const HUE_STEP = 10

/** Um passo do leitor de tela na saturação ou no brilho. */
export function stepArea(hsv: Hsv, axis: AreaAxis, sign: 1 | -1): Hsv {
  return { ...hsv, [axis]: round2(clamp01(hsv[axis] + sign * AREA_STEP)) }
}

/** Um passo do leitor de tela na barra de matiz, dando a volta no círculo. */
export function stepHue(hue: number, sign: 1 | -1): number {
  return (Math.round(hue) + sign * HUE_STEP + 360) % 360
}

/** Onde o dedo está na área → saturação (esquerda→direita) e brilho (baixo→cima). */
export function areaFromPoint(x: number, y: number, size: { width: number; height: number }): { s: number; v: number } {
  const s = size.width > 0 ? clamp01(x / size.width) : 0
  const v = size.height > 0 ? 1 - clamp01(y / size.height) : 1
  return { s: round2(s), v: round2(v) }
}

/** Onde o dedo está na barra de matiz → 0–359. */
export function hueFromPoint(x: number, width: number): number {
  return width <= 0 ? 0 : Math.round(clamp01(x / width) * 359)
}

/** "50%" para o leitor de tela. */
export const percent = (n: number): `${number}%` => `${Math.round(n * 100)}%`
