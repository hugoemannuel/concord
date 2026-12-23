// O laço de uma cena: conta o tempo só enquanto a pessoa está olhando (a
// história não anda com a janela em segundo plano) e avisa a fase nova. A
// contagem da virada é a exceção: segue o relógio de verdade.

import type { Fase, Roteiro } from './roteiro'
import type { CenaCtx } from './types'

/** Maior passo, em segundos: a volta de uma pausa não dá salto. */
const MAX_DT = 0.05

export interface LacoOptions {
  roteiro: Roteiro
  /** Entrega o contexto limpo do quadro. */
  render: (draw: (ctx: CenaCtx) => void) => void
  /** Segundos que faltam para a festa ao começar (0 = começa já). */
  countdown: number
  onFase: (fase: Fase) => void
  /** O tempo de cada quadro, para o que não é canvas (o trenó, a luz da vila). */
  onFrame?: (t: number) => void
  now: () => number
  raf: (cb: () => void) => number
  caf: (id: number) => void
}

export interface Laco {
  play(): void
  pause(): void
  time(): number
}

export function createLaco(o: LacoOptions): Laco {
  const start = o.now()
  let t = -o.countdown
  let last: number | null = null
  let id: number | null = null
  let fase: Fase | null = null

  const advance = (): void => {
    const at = o.now()
    const real = last === null ? 0 : (at - last) / 1000
    last = at
    const dt = Math.min(MAX_DT, real)
    // Na contagem vale o relógio; ela nunca passa do zero de uma vez só.
    t = t < 0 ? Math.min(0, (at - start) / 1000 - o.countdown) : t + dt
    o.roteiro.step(t, dt)
    o.render((ctx) => o.roteiro.draw(ctx))
    o.onFrame?.(t)
    const next = o.roteiro.faseAt(t)
    if (next !== fase) o.onFase((fase = next))
  }

  const tick = (): void => {
    id = o.raf(tick)
    advance()
  }

  return {
    play() {
      if (id !== null) return
      last = null
      id = o.raf(tick)
    },
    pause() {
      if (id === null) return
      o.caf(id)
      id = null
    },
    time: () => t
  }
}
