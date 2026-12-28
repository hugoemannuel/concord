// As curvas dos efeitos de nome (os keyframes de assets/nameStyle.css), como tabelas para o Animated: `t` vai de
// 0 a 1 em cada volta do relógio do efeito. Puro.

export interface Curve {
  inputRange: number[]
  outputRange: number[]
}

/** Amostra uma função do tempo em passos iguais. */
export function sampled(f: (t: number) => number, steps = 16): Curve {
  const inputRange = Array.from({ length: steps + 1 }, (_, i) => i / steps)
  return { inputRange, outputRange: inputRange.map((t) => Math.round(f(t) * 1e4) / 1e4) }
}

/** Vai e volta suave: 0 no começo, 1 no meio, 0 no fim. */
export const breath = (t: number): number => (1 - Math.cos(2 * Math.PI * t)) / 2

/** Valor que pula de um para o outro (steps): cada par é "a partir de t, vale v". */
export function jumps(first: number, at: readonly (readonly [number, number])[]): Curve {
  const inputRange = [0]
  const outputRange = [first]
  for (const [t, value] of at) {
    inputRange.push(t, t + 1e-4)
    outputRange.push(outputRange[outputRange.length - 1], value)
  }
  return { inputRange: [...inputRange, 1.001], outputRange: [...outputRange, outputRange[outputRange.length - 1]] }
}

export const PULSE_MS = 1600
export const pulseOpacity = sampled((t) => 1 - 0.45 * breath(t))

export const GLOW_MS = 2400
/** O neon que falha: sobe, pisca no meio e desce. */
export const glowOpacity: Curve = { inputRange: [0, 0.5, 0.52, 0.54, 1], outputRange: [0.35, 1, 0.5, 1, 0.35] }

export const GLITCH_MS = 2800
/** As cópias só aparecem no fim do ciclo, em três posições. */
export const glitchOpacity = jumps(0, [[0.88, 0.9]])
export const glitchX = (side: 1 | -1): Curve =>
  jumps(0, [
    [0.88, -2 * side],
    [0.92, 2 * side],
    [0.96, -side]
  ])

export const WAVE_MS = 1600
const WAVE_DELAY_MS = 90
const hop = (t: number): number => (t < 0.6 ? breath(t / 0.6) : 0)
/** Quanto cada letra sobe (em relação ao tamanho dela), uma depois da outra. */
export const waveLift = (letter: number, size: number): Curve =>
  sampled((t) => -0.18 * size * hop((((t - (letter * WAVE_DELAY_MS) / WAVE_MS) % 1) + 1) % 1), 20)

export const SPARKLE_MS = 1800
const later = (t: number, delay: number): number => (t + 1 - delay) % 1
export const twinkleOpacity = (delay: number): Curve => sampled((t) => 0.15 + 0.85 * breath(later(t, delay)))
export const twinkleScale = (delay: number): Curve => sampled((t) => 0.6 + 0.5 * breath(later(t, delay)))

export const TYPING_MS = 4500
/** A janela do Digitando: descobre uma letra por passo em 60% do ciclo e espera. */
export function typingShift(letters: number, width: number): Curve {
  const steps = Math.max(1, letters)
  return jumps(
    -width,
    Array.from({ length: steps }, (_, i) => [((i + 1) / steps) * 0.6, -width * (1 - (i + 1) / steps)] as const)
  )
}
export const opposite = ({ inputRange, outputRange }: Curve): Curve => ({ inputRange, outputRange: outputRange.map((v) => -v || 0) })
