// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/snowflakes.ts): mantenha os dois iguais.
// Flocos da neve do tema de Natal: posições e ritmos fixos (sempre os mesmos),
// para o desenho não mudar a cada render e o CSS só animar transform. Puro.

export interface Flake {
  /** Posição na faixa: em % da largura e da altura da janela. */
  left: number
  top: number
  /** Diâmetro em px. */
  size: number
  opacity: number
}

/**
 * Uma faixa de flocos que caem juntos. O navegador compõe uma camada por elemento animado a
 * cada quadro do app: com cada floco no seu elemento eram 36, e digitar pagava por todas.
 */
export interface SnowStrip {
  /** Segundos para atravessar a janela. */
  duration: number
  /** Segundos já decorridos ao montar (a neve começa no meio da queda). */
  delay: number
  /** Balanço lateral no meio da queda, em px (negativo = para a esquerda). */
  drift: number
  flakes: Flake[]
}

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function seeded(): () => number {
  let seed = 20261225
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
}

/**
 * `strips` faixas com `perStrip` flocos cada. Cada faixa cobre a janela toda, com os flocos
 * espalhados pela largura e pela altura, e cai no seu ritmo: misturadas, não se nota o grupo.
 */
export function snowStrips(strips: number, perStrip: number): SnowStrip[] {
  const rand = seeded()
  return Array.from({ length: Math.max(0, strips) }, () => {
    const duration = round(9 + rand() * 11, 1)
    return {
      duration,
      delay: round(rand() * duration, 1),
      drift: Math.round((rand() - 0.5) * 80),
      flakes: Array.from({ length: perStrip }, (_, i) => ({
        left: round(((i + rand()) / perStrip) * 100, 1),
        top: round(rand() * 100, 1),
        size: round(2 + rand() * 3, 1),
        opacity: round(0.35 + rand() * 0.45, 2)
      }))
    }
  })
}
