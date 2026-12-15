import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/cs2', () => ({
  fetchCS2Account: vi.fn(),
  saveCS2Account: vi.fn(),
  deleteCS2Account: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import { deleteCS2Account, fetchCS2Account, saveCS2Account, type CS2AccountView } from '../api/cs2'
import { useCS2Store } from './cs2Store'

const view: CS2AccountView = { enabled: true, linked: false, nickname: '' }
const linked: CS2AccountView = { ...view, linked: true, nickname: 's1mple' }

const st = (): ReturnType<typeof useCS2Store.getState> => useCS2Store.getState()

beforeEach(() => {
  st().reset()
  vi.mocked(fetchCS2Account).mockReset().mockResolvedValue(view)
  vi.mocked(saveCS2Account).mockReset()
  vi.mocked(deleteCS2Account).mockReset()
})

describe('cs2Store', () => {
  it('carrega; sem rede fica com o que tinha', async () => {
    await st().load()
    expect(st().view).toEqual(view)
    vi.mocked(fetchCS2Account).mockRejectedValue(new Error('rede'))
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('salvar confere o formato antes e manda o nickname aparado', async () => {
    expect(await st().save('com espaço')).toBe(false)
    expect(st().error).toBe('Confira o nickname da FACEIT (letras, números, - ou _).')
    expect(saveCS2Account).not.toHaveBeenCalled()
    vi.mocked(saveCS2Account).mockResolvedValue(linked)
    expect(await st().save(' s1mple ')).toBe(true)
    expect(saveCS2Account).toHaveBeenCalledWith('s1mple')
    expect(st().view).toEqual(linked)
  })

  it('erro do servidor vira o texto do código', async () => {
    vi.mocked(saveCS2Account).mockRejectedValue(new ApiError(404, 'x', 'faceit_not_found'))
    expect(await st().save('ninguem')).toBe(false)
    expect(st().error).toBe('A FACEIT não achou esse nickname.')
  })

  it('desvincular e sair esquecem a conta', async () => {
    vi.mocked(deleteCS2Account).mockResolvedValue(view)
    useCS2Store.setState({ view: linked })
    expect(await st().unlink()).toBe(true)
    expect(st().view).toEqual(view)
    st().reset()
    expect(st().view).toBeNull()
  })
})
