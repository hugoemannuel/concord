// Pontos para o `interpolate` do Animated. Puro.

export interface Stops {
  inputRange: number[]
  outputRange: number[]
}

/** Um ponto da volta: a hora (0 a 1) e o valor. */
export type Stop = readonly [at: number, value: number]

const toStops = (points: readonly Stop[]): Stops => ({ inputRange: points.map(([at]) => at), outputRange: points.map(([, value]) => value) })

/** O valor numa hora da volta, em linha reta entre os pontos vizinhos. */
export function valueAt(stops: readonly Stop[], t: number): number {
  const next = Math.max(1, stops.findIndex(([at]) => at >= t))
  const [fromAt, from] = stops[next - 1]
  const [toAt, to] = stops[next]
  return from + ((to - from) * (t - fromAt)) / (toAt - fromAt)
}

/**
 * A mesma volta adiantada em `phase` (0 a 1): vários enfeites piscam em turnos com um relógio só. Onde a volta recomeça
 * ficam dois pontos na mesma hora, o fim e o começo.
 */
export function phased(stops: readonly Stop[], phase: number): Stops {
  if (phase === 0) return toStops(stops)
  const edge = valueAt(stops, phase)
  const inner = [...stops]
    .reverse()
    .map(([at, value]): Stop => [(at - phase + 1) % 1, value])
    .sort((a, b) => a[0] - b[0])
  return toStops([[0, edge], ...inner, [1, edge]])
}

/** Uma curva em `count` pontos. */
export const sampled = (count: number, curve: (t: number) => number): Stops => toStops(Array.from({ length: count }, (_, i): Stop => [i / (count - 1), curve(i / (count - 1))]))
