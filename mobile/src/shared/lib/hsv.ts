// Cópia do desktop (shared/lib/hsv.ts), sem as teclas: aqui a área e a barra são de toque, medidas de 0 a 1.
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

/** Ponto do dedo na área (0 a 1) → saturação (esquerda→direita) e brilho (baixo→cima). */
export const areaFromPoint = (x: number, y: number): { s: number; v: number } => ({ s: round2(clamp01(x)), v: round2(1 - clamp01(y)) })

/** Ponto do dedo na barra de matiz (0 a 1) → 0–359. */
export const hueFromPoint = (x: number): number => Math.round(clamp01(x) * 359)

/** "50%" para o leitor de tela. */
export const percent = (n: number): string => `${Math.round(n * 100)}%`
