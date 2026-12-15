// Flocos da neve do tema de Natal: posições e ritmos fixos (sempre os mesmos),
// para o desenho não mudar a cada render e o CSS só animar transform. Puro.

export interface Flake {
  /** Posição horizontal, em % da largura da janela. */
  left: number
  /** Diâmetro em px. */
  size: number
  opacity: number
  /** Segundos para atravessar a janela. */
  duration: number
  /** Segundos já decorridos ao montar (a neve começa no meio da queda). */
  delay: number
  /** Balanço lateral no meio da queda, em px (negativo = para a esquerda). */
  drift: number
}

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/** `count` flocos espalhados pela largura; zero ou negativo, nenhum. */
export function snowflakes(count: number): Flake[] {
  if (count <= 0) return []
  let seed = 20261225
  const rand = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  return Array.from({ length: count }, (_, i) => {
    const duration = round(9 + rand() * 11, 1)
    return {
      left: round(((i + rand()) / count) * 100, 1),
      size: round(2 + rand() * 3, 1),
      opacity: round(0.35 + rand() * 0.45, 2),
      duration,
      delay: round(rand() * duration, 1),
      drift: Math.round((rand() - 0.5) * 80)
    }
  })
}
