// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/lightString.ts): mantenha os dois iguais.
// Pisca-pisca do tema de Natal: o fio faz "barrigas" iguais lado a lado no topo
// da janela, cada uma com uma lâmpada de cada cor. Aqui só a geometria de uma
// barriga, nas unidades do desenho; quem repete pela largura é o componente.
// Puro.

/** O desenho de uma barriga do fio (a altura inclui a lâmpada e o brilho dela). */
export const SWAG = { width: 104, height: 24 } as const

/** Quantas cores de lâmpada, uma de cada por barriga (as cores ficam no themeNatal.css). */
export const BULB_COLORS = 4

/** Altura do fio nas pontas e quanto ele desce no meio. */
const WIRE_TOP = 1.5
const WIRE_SAG = 5

export interface Bulb {
  /** Onde ela se prende ao fio, nas unidades do desenho da barriga. */
  x: number
  y: number
  /** Índice da cor (0 a BULB_COLORS - 1). */
  color: number
}

/** Altura do fio (uma parábola) em `t`, de 0 (ponta esquerda) a 1 (direita). */
const wireY = (t: number): number => WIRE_TOP + 4 * WIRE_SAG * t * (1 - t)

/** O caminho SVG do fio de uma barriga. */
export function wirePath(): string {
  return `M0,${WIRE_TOP} Q${SWAG.width / 2},${WIRE_TOP + 2 * WIRE_SAG} ${SWAG.width},${WIRE_TOP}`
}

/** As lâmpadas de uma barriga, da esquerda para a direita, uma de cada cor. */
export function swagBulbs(): Bulb[] {
  return Array.from({ length: BULB_COLORS }, (_, color) => {
    const t = (color + 0.5) / BULB_COLORS
    return { x: SWAG.width * t, y: wireY(t), color }
  })
}
