// Fila serial coalescida para salvar o layout de servidores: nunca envia dois
// PUT em paralelo e, se chegarem vários arrastos enquanto um está em voo,
// descarta os intermediários e envia apenas o último.
import type { RailLayoutItem } from './serverRailLayout'

interface Waiter {
  resolve: (value: RailLayoutItem[] | null) => void
  reject: (err: unknown) => void
}

interface PendingBatch {
  items: RailLayoutItem[]
  waiters: Waiter[]
}

export interface RailLayoutQueue {
  enqueue: (items: RailLayoutItem[]) => Promise<RailLayoutItem[] | null>
  isBusy: () => boolean
  reset: () => void
}

function settleAll(waiters: Waiter[], outcome: { ok: true; value: RailLayoutItem[] | null } | { ok: false; err: unknown }): void {
  for (const w of waiters) {
    if (outcome.ok) w.resolve(outcome.value)
    else w.reject(outcome.err)
  }
}

export function createRailLayoutQueue(
  save: (items: RailLayoutItem[]) => Promise<RailLayoutItem[]>
): RailLayoutQueue {
  let version = 0
  let inFlight = false
  let pending: PendingBatch | null = null

  const runBatch = async (batch: PendingBatch, batchVersion: number): Promise<void> => {
    try {
      const saved = await save(batch.items)
      if (batchVersion !== version) {
        settleAll(batch.waiters, { ok: true, value: null })
        return
      }
      inFlight = false
      settleAll(batch.waiters, { ok: true, value: saved })
    } catch (err) {
      if (batchVersion !== version) {
        settleAll(batch.waiters, { ok: true, value: null })
        return
      }
      inFlight = false
      settleAll(batch.waiters, { ok: false, err })
    }
  }

  const pump = async (): Promise<void> => {
    if (inFlight || !pending) return
    const batch = pending
    pending = null
    inFlight = true
    const batchVersion = version
    await runBatch(batch, batchVersion)
    if (batchVersion !== version) return
    if (pending) void pump()
  }

  return {
    enqueue: (items) =>
      new Promise<RailLayoutItem[] | null>((resolve, reject) => {
        const waiter: Waiter = { resolve, reject }
        if (pending) {
          pending.items = items
          pending.waiters.push(waiter)
        } else {
          pending = { items, waiters: [waiter] }
        }
        void pump()
      }),
    isBusy: () => inFlight || pending !== null,
    reset: () => {
      version++
      inFlight = false
      const stale = pending
      pending = null
      if (stale) settleAll(stale.waiters, { ok: true, value: null })
    }
  }
}
