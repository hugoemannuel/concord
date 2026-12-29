/** Entrega valores no ritmo `ms`: o primeiro na hora, depois só o mais novo de cada intervalo. */
export interface Throttle<T> {
  push: (value: T) => void
  /** Entrega já o que estiver esperando (o dedo saiu da tela). */
  flush: () => void
  /** Esquece o que estiver esperando (a tela fechou). */
  cancel: () => void
}

export function createThrottle<T>(deliver: (value: T) => void, ms: number): Throttle<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let waiting: { value: T } | null = null
  const send = (): void => {
    const next = waiting
    waiting = null
    timer = null
    if (!next) return
    timer = setTimeout(send, ms)
    deliver(next.value)
  }
  const stop = (): void => {
    if (timer) clearTimeout(timer)
    timer = null
  }
  return {
    push: (value) => {
      waiting = { value }
      if (!timer) send()
    },
    flush: () => {
      stop()
      const next = waiting
      waiting = null
      if (next) deliver(next.value)
    },
    cancel: () => {
      stop()
      waiting = null
    }
  }
}
