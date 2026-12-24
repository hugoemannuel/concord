// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { askHost, closeEmbed } from './embedHost'

const post = vi.fn()

beforeEach(() => vi.stubGlobal('window', { ReactNativeWebView: { postMessage: post } }))
afterEach(() => {
  vi.unstubAllGlobals()
  post.mockClear()
})

const last = (): { id: number } => JSON.parse(post.mock.calls.at(-1)![0] as string)

describe('embedHost', () => {
  it('avisa o app que fechou', () => {
    closeEmbed()
    expect(last()).toEqual({ type: 'close' })
  })

  it('manda a imagem e espera a resposta do pedido certo', async () => {
    const first = askHost('share', 'AAA')
    const firstId = last().id
    const second = askHost('save', 'BBB')
    expect(last()).toMatchObject({ type: 'save', png: 'BBB' })
    window.__retroReply!(last().id, false)
    window.__retroReply!(firstId, true)
    await expect(first).resolves.toBeUndefined()
    await expect(second).rejects.toThrow()
  })
})
