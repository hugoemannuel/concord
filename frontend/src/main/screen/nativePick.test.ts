import { describe, expect, it } from 'vitest'
import { NativePick } from './nativePick'

describe('NativePick', () => {
  it('entrega a escolha uma vez e deixa de esperar', async () => {
    const pick = new NativePick()
    expect(pick.pending()).toBe(false)
    const choice = pick.open()
    expect(pick.pending()).toBe(true)
    pick.settle('window:42:0')
    pick.settle('screen:0:0')
    expect(await choice).toBe('window:42:0')
    expect(pick.pending()).toBe(false)
  })

  it('um pedido novo cancela o que ficou sem resposta', async () => {
    const pick = new NativePick()
    const first = pick.open()
    const second = pick.open()
    expect(await first).toBeNull()
    pick.settle(null)
    expect(await second).toBeNull()
  })
})
