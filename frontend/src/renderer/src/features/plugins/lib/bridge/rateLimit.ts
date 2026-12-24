/** No máximo `n` pedidos a cada `perMs`. */
export interface RateLimit {
  n: number
  perMs: number
}

/** Janela deslizante por chave; `allow` conta o pedido quando deixa passar. */
export function createRateLimiter(now: () => number = Date.now): (key: string, limit: RateLimit) => boolean {
  const hits = new Map<string, number[]>()
  return (key, { n, perMs }) => {
    const since = now() - perMs
    const recent = (hits.get(key) ?? []).filter((t) => t > since)
    const ok = recent.length < n
    if (ok) recent.push(now())
    hits.set(key, recent)
    return ok
  }
}
