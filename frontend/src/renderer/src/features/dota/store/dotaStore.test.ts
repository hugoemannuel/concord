import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/dota', () => ({
  fetchDotaAccount: vi.fn(),
  saveDotaAccount: vi.fn(),
  deleteDotaAccount: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import {
  deleteDotaAccount,
  fetchDotaAccount,
  saveDotaAccount,
  type DotaAccountView
} from '../api/dota'
import { useDotaStore } from './dotaStore'

const view: DotaAccountView = { enabled: true, linked: false, account_id: 0, name: '' }
const linked: DotaAccountView = { ...view, linked: true, account_id: 86745912, name: 'Tenacious' }

const st = (): ReturnType<typeof useDotaStore.getState> => useDotaStore.getState()

beforeEach(() => {
  st().reset()
  vi.mocked(fetchDotaAccount).mockReset().mockResolvedValue(view)
  vi.mocked(saveDotaAccount).mockReset()
  vi.mocked(deleteDotaAccount).mockReset()
})

describe('dotaStore', () => {
  it('carrega; sem rede fica com o que tinha', async () => {
    await st().load()
    expect(st().view).toEqual(view)
    vi.mocked(fetchDotaAccount).mockRejectedValue(new Error('rede'))
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('salvar confere o formato antes e manda o id limpo', async () => {
    expect(await st().save('nome')).toBe(false)
    expect(st().error).toBe('Use o Friend ID do Dota (só números) ou o SteamID64.')
    expect(saveDotaAccount).not.toHaveBeenCalled()
    vi.mocked(saveDotaAccount).mockResolvedValue(linked)
    expect(await st().save(' 86745912 ')).toBe(true)
    expect(saveDotaAccount).toHaveBeenCalledWith('86745912')
    expect(st().view).toEqual(linked)
    expect(st().error).toBeNull()
  })

  it('erro do servidor vira o texto do código', async () => {
    vi.mocked(saveDotaAccount).mockRejectedValue(new ApiError(404, 'x', 'dota_not_found'))
    expect(await st().save('123')).toBe(false)
    expect(st().error).toBe('A OpenDota não achou essa conta.')
    expect(st().busy).toBe(false)
  })

  it('desvincular e sair esquecem a conta', async () => {
    vi.mocked(deleteDotaAccount).mockResolvedValue(view)
    useDotaStore.setState({ view: linked })
    expect(await st().unlink()).toBe(true)
    expect(st().view).toEqual(view)
    st().reset()
    expect(st().view).toBeNull()
  })
})
