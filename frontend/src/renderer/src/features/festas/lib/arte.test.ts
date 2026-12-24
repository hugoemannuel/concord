import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ART_TIMEOUT_MS, arteOf, loadArte } from './arte'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('as ilustrações da festa', () => {
  it('cada festa e cada formato de janela tem as suas', () => {
    expect(arteOf('natal', false).fundo).toContain('vila-apagada.')
    expect(arteOf('natal', true).acesa).toContain('vila-acesa-pe')
    expect(arteOf('ano_novo', false)).toEqual({
      fundo: expect.stringContaining('praia.'),
      letreiro: expect.stringContaining('feliz-ano-novo')
    })
  })

  it('espera todas; uma que falha não segura, e a rede lenta tem limite', async () => {
    const arte = arteOf('natal', false)
    const done = vi.fn()
    void loadArte(arte, (src) =>
      src === arte.treno
        ? Promise.reject(new Error('404'))
        : new Promise((ok) => setTimeout(ok, 1000))
    ).then(done)
    await vi.advanceTimersByTimeAsync(999)
    expect(done).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(done).toHaveBeenCalledTimes(1)

    const slow = vi.fn()
    void loadArte(arte, () => new Promise(() => {})).then(slow)
    await vi.advanceTimersByTimeAsync(ART_TIMEOUT_MS)
    expect(slow).toHaveBeenCalledTimes(1)
  })
})
