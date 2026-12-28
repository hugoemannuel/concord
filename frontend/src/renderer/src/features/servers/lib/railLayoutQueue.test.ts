import { describe, expect, it, vi } from 'vitest'
import type { RailLayoutItem } from './serverRailLayout'
import { createRailLayoutQueue } from './railLayoutQueue'

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (err: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const layout = (id: string): RailLayoutItem[] => [{ kind: 'server', server_id: id }]

describe('createRailLayoutQueue', () => {
  it('serializa envios e coalesce itens intermediários (envia o 1º e depois apenas o 3º)', async () => {
    const first = deferred<RailLayoutItem[]>()
    const third = deferred<RailLayoutItem[]>()
    const save = vi
      .fn<(items: RailLayoutItem[]) => Promise<RailLayoutItem[]>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(third.promise)

    const queue = createRailLayoutQueue(save)
    expect(queue.isBusy()).toBe(false)

    const p1 = queue.enqueue(layout('s1'))
    const p2 = queue.enqueue(layout('s2'))
    const p3 = queue.enqueue(layout('s3'))
    expect(queue.isBusy()).toBe(true)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenNthCalledWith(1, layout('s1'))

    first.resolve(layout('s1'))
    await expect(p1).resolves.toEqual(layout('s1'))
    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenNthCalledWith(2, layout('s3'))
    expect(queue.isBusy()).toBe(true)

    third.resolve(layout('s3'))
    await expect(Promise.all([p2, p3])).resolves.toEqual([layout('s3'), layout('s3')])
    expect(queue.isBusy()).toBe(false)
  })

  it('propaga erro para todas as promises coalescidas e libera a fila', async () => {
    const first = deferred<RailLayoutItem[]>()
    const second = deferred<RailLayoutItem[]>()
    const save = vi
      .fn<(items: RailLayoutItem[]) => Promise<RailLayoutItem[]>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)

    const queue = createRailLayoutQueue(save)
    const p1 = queue.enqueue(layout('s1'))
    const p2 = queue.enqueue(layout('s2'))
    const p3 = queue.enqueue(layout('s3'))

    first.resolve(layout('s1'))
    await expect(p1).resolves.toEqual(layout('s1'))
    second.reject(new Error('boom'))
    await expect(p2).rejects.toThrow('boom')
    await expect(p3).rejects.toThrow('boom')
    expect(queue.isBusy()).toBe(false)
  })

  it('reset invalida resposta atrasada e descarta pendente', async () => {
    const first = deferred<RailLayoutItem[]>()
    const save = vi
      .fn<(items: RailLayoutItem[]) => Promise<RailLayoutItem[]>>()
      .mockReturnValueOnce(first.promise)

    const queue = createRailLayoutQueue(save)
    const p1 = queue.enqueue(layout('s1'))
    const p2 = queue.enqueue(layout('s2'))
    queue.reset()
    expect(queue.isBusy()).toBe(false)

    first.resolve(layout('s1'))
    await expect(p1).resolves.toBeNull()
    await expect(p2).resolves.toBeNull()
    expect(save).toHaveBeenCalledTimes(1)
  })
})
