/**
 * Rajada de avisos do mesmo tipo: o primeiro vale na hora; os que chegam em seguida
 * esperam e valem juntos a cada `waitMs`. Num deploy todo mundo cai e volta em segundos:
 * num servidor grande eram centenas de avisos, cada um refazendo a lista de membros.
 */
export function createBurst<T>(apply: (news: Record<string, T>) => void, waitMs: number): (id: string, value: T) => void {
  let waiting: Record<string, T> | null = null

  const open = (): void => {
    waiting = {}
    setTimeout(() => {
      const news = waiting ?? {}
      waiting = null
      if (Object.keys(news).length === 0) return
      apply(news)
      open()
    }, waitMs)
  }

  return (id, value) => {
    if (waiting) {
      waiting[id] = value
      return
    }
    apply({ [id]: value })
    open()
  }
}
