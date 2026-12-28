import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), request }))

import { ApiError } from './client'
import { IDS_PER_REQUEST, requestByIds } from './byIds'

type Options = { method?: string; body?: string } | undefined

const idsOf = (url: string, options: Options): string[] =>
  options?.body ? JSON.parse(options.body).ids : decodeURIComponent(url.split('ids=')[1]).split(',')
const online = async (url: string, options?: Options): Promise<Record<string, string>> =>
  Object.fromEntries(idsOf(url, options).map((id) => [id, 'online']))

beforeEach(() => {
  request.mockReset()
  request.mockImplementation(online)
})

const people = (count: number): string[] => Array.from({ length: count }, () => crypto.randomUUID())

describe('requestByIds', () => {
  it('um servidor de 700 pessoas é um pedido só, com os ids no corpo', async () => {
    const ids = people(700)
    const reply = await requestByIds<string>('/presence', ids)
    expect(Object.keys(reply).sort()).toEqual([...ids].sort())
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]).toEqual(['/presence', { method: 'POST', body: JSON.stringify({ ids }) }])
  })

  it('num servidor antigo, sem o POST, pede em pedaços que cabem na URL, e ninguém fica de fora', async () => {
    request.mockImplementation(async (url: string, options?: Options) => {
      if (options?.method === 'POST') throw new ApiError(404, 'not found')
      return online(url)
    })
    const ids = people(700)
    const reply = await requestByIds<string>('/presence', ids)
    expect(Object.keys(reply).sort()).toEqual([...ids].sort())
    const gets = request.mock.calls.filter(([, options]) => !options)
    expect(gets).toHaveLength(Math.ceil(700 / IDS_PER_REQUEST))
    for (const [url] of gets) expect(url.length).toBeLessThan(8000)
  })

  it('servidor fora do ar: não repete o pedido em pedaços', async () => {
    request.mockRejectedValue(new ApiError(503, 'tente de novo'))
    await expect(requestByIds('/presence', people(700))).rejects.toThrow('tente de novo')
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('sem ids, não pede nada; repetidos e vazios não contam', async () => {
    expect(await requestByIds('/presence', ['', ''])).toEqual({})
    expect(request).not.toHaveBeenCalled()
    await requestByIds('/presence', ['a', 'a', '', 'b'])
    expect(request).toHaveBeenCalledWith('/presence?ids=a%2Cb')
  })
})
