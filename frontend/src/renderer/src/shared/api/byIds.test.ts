import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())
vi.mock('./client', () => ({ request }))

import { IDS_PER_REQUEST, requestByIds } from './byIds'

const idsOf = (url: string): string[] => decodeURIComponent(url.split('ids=')[1]).split(',')

beforeEach(() => {
  request.mockReset()
  request.mockImplementation(async (url: string) => Object.fromEntries(idsOf(url).map((id) => [id, 'online'])))
})

describe('requestByIds', () => {
  it('um servidor de 700 pessoas não estoura o tamanho da URL, e ninguém fica de fora', async () => {
    const ids = Array.from({ length: 700 }, () => crypto.randomUUID())
    const reply = await requestByIds<string>('/presence', ids)
    expect(Object.keys(reply).sort()).toEqual([...ids].sort())
    expect(request).toHaveBeenCalledTimes(Math.ceil(700 / IDS_PER_REQUEST))
    for (const [url] of request.mock.calls) expect(url.length).toBeLessThan(8000)
  })

  it('sem ids, não pede nada; repetidos e vazios não contam', async () => {
    expect(await requestByIds('/presence', ['', ''])).toEqual({})
    expect(request).not.toHaveBeenCalled()
    await requestByIds('/presence', ['a', 'a', '', 'b'])
    expect(request).toHaveBeenCalledWith('/presence?ids=a%2Cb')
  })
})
