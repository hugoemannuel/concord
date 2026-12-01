import type { VoidStage } from './voidStage'

/**
 * Geometria do tubo do marco 80 (o buraco de minhoca e a explosão do buraco
 * branco): profundidade em escala log, raio na tela e a torção em espiral.
 * Funções puras, sem canvas.
 */

export const DEPTH = 9
const Z0 = 0.22
const LOG_SPAN = Math.log(DEPTH / Z0)

export const frac = (v: number): number => v - Math.floor(v)

/** Raio na tela de um ponto da parede a profundidade `z`. */
export const wallR = (st: VoidStage, z: number): number => (st.reach * 0.3) / z

/** Torção do tubo: espiral logarítmica que gira com o tempo. */
export const twist = (z: number, spin: number): number => 1.15 * Math.log(z) + spin

/**
 * Profundidade de quem está na fase `phase` (0–1) depois de andar `move`: o
 * caminho é em escala log (acelera chegando perto, como numa viagem de
 * verdade) e as peças ficam espalhadas pela tela toda. out = [z, força], a
 * força some nas duas pontas.
 */
export function depth(phase: number, move: number, out: Float32Array): void {
  const f = frac(phase + move)
  out[0] = Z0 * Math.exp(LOG_SPAN * (1 - f))
  out[1] = Math.min(1, f / 0.15) * Math.min(1, (1 - f) / 0.08)
}

/** Aleatório puro de um número (para relâmpagos que mudam a cada fatia de tempo). */
export const hash = (n: number): number => frac(Math.sin(n * 12.9898 + 4.1414) * 43758.5453)
