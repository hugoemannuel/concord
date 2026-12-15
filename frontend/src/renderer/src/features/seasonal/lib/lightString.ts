// Pisca-pisca do tema de Natal: o fio faz "barrigas" iguais lado a lado no topo
// da janela (quantas couberem), cada uma com as mesmas lâmpadas. Aqui só a
// geometria de uma barriga, nas unidades do desenho (viewBox). Puro.

/** O desenho de uma barriga do fio. */
export const SWAG = { width: 104, height: 20, bulbs: 4 } as const

/** Quantas cores de lâmpada se revezam (as cores ficam no themeNatal.css). */
export const BULB_COLORS = 4

/** Altura do fio nas pontas e quanto ele desce no meio. */
const WIRE_TOP = 1.5
const WIRE_SAG = 5

export interface Bulb {
  /** Em qual barriga do fio a lâmpada está. */
  swag: number
  /** Onde ela se prende ao fio, nas unidades do desenho da barriga. */
  x: number
  y: number
  /** Índice da cor (0 a BULB_COLORS - 1). */
  color: number
  /** Atraso do pisca, em segundos: vizinhas não piscam juntas. */
  delay: number
}

/** Altura do fio (uma parábola) em `t`, de 0 (ponta esquerda) a 1 (direita). */
const wireY = (t: number): number => WIRE_TOP + 4 * WIRE_SAG * t * (1 - t)

/** O caminho SVG do fio de uma barriga. */
export function wirePath(): string {
  return `M0,${WIRE_TOP} Q${SWAG.width / 2},${WIRE_TOP + 2 * WIRE_SAG} ${SWAG.width},${WIRE_TOP}`
}

/** As lâmpadas de `swags` barrigas, da esquerda para a direita. */
export function lightBulbs(swags: number): Bulb[] {
  return Array.from({ length: Math.max(0, swags) * SWAG.bulbs }, (_, i) => {
    const t = ((i % SWAG.bulbs) + 0.5) / SWAG.bulbs
    return {
      swag: Math.floor(i / SWAG.bulbs),
      x: SWAG.width * t,
      y: wireY(t),
      color: i % BULB_COLORS,
      delay: Math.round(((i * 7) % 5) * 37) / 100
    }
  })
}
