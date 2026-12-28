/** Perto da ponta do trilho, a lista rola sozinha para dar para soltar num servidor que não está na tela. */
const EDGE = 56
const STEP = 8
const EVERY_MS = 16

/** Quanto rolar por passo com o dedo nesta altura da área visível: para cima, para baixo ou nada. */
export function edgeStep(y: number, height: number): number {
  if (height <= 0) return 0
  if (y < EDGE) return -STEP
  return y > height - EDGE ? STEP : 0
}

export interface RailViewport {
  /** Quanto a lista está rolada e até onde ela vai. */
  offset: number
  max: number
  height: number
}

interface AutoScrollDeps {
  viewport: () => RailViewport
  scrollTo: (offset: number) => void
  /** A lista andou embaixo do dedo parado: ele agora está em cima de outro item. */
  onScrolled: (delta: number) => void
}

export function createRailAutoScroll({ viewport, scrollTo, onScrolled }: AutoScrollDeps) {
  let timer: ReturnType<typeof setInterval> | null = null
  let step = 0

  function tick(): void {
    const { offset, max } = viewport()
    const next = Math.min(Math.max(offset + step, 0), max)
    if (next === offset) return
    scrollTo(next)
    onScrolled(next - offset)
  }

  function stop(): void {
    if (timer) clearInterval(timer)
    timer = null
  }

  return {
    /** `y`: a altura do dedo na área visível. */
    follow(y: number): void {
      step = edgeStep(y, viewport().height)
      if (step === 0) return stop()
      timer ??= setInterval(tick, EVERY_MS)
    },
    stop
  }
}
