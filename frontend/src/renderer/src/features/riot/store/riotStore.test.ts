import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/riot', () => ({
  fetchRiotAccount: vi.fn(),
  saveRiotAccount: vi.fn(),
  deleteRiotAccount: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import {
  deleteRiotAccount,
  fetchRiotAccount,
  saveRiotAccount,
  type RiotAccountView
} from '../api/riot'
import { useRiotStore } from './riotStore'

const view: RiotAccountView = {
  enabled: true,
  linked: false,
  riot_id: '',
  platform: 'br1',
  platforms: ['br1', 'na1']
}
const linked: RiotAccountView = { ...view, linked: true, riot_id: 'Mugis#BR1' }

const st = (): ReturnType<typeof useRiotStore.getState> => useRiotStore.getState()

beforeEach(() => {
  st().reset()
  vi.mocked(fetchRiotAccount).mockReset().mockResolvedValue(view)
  vi.mocked(saveRiotAccount).mockReset()
  vi.mocked(deleteRiotAccount).mockReset()
})

describe('riotStore', () => {
  it('a conta é de quem entrou: fora da prévia do time vem desligada; sair esquece', async () => {
    vi.mocked(fetchRiotAccount).mockResolvedValue({
      ...linked,
      enabled: false,
      linked: false,
      riot_id: ''
    })
    await st().load()
    expect(st().view?.enabled).toBe(false)
    st().reset()
    expect(st().view).toBeNull()
    vi.mocked(fetchRiotAccount).mockResolvedValue(view)
    await st().load()
    expect(st().view?.enabled).toBe(true)
  })

  it('load guarda a conta; sem rede fica com o que tinha', async () => {
    await st().load()
    expect(st().view).toEqual(view)
    vi.mocked(fetchRiotAccount).mockRejectedValue(new Error('offline'))
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('save confere o formato antes de mandar', async () => {
    expect(await st().save('Mugis', 'br1')).toBe(false)
    expect(saveRiotAccount).not.toHaveBeenCalled()
    expect(st().error).toBe('Use o formato nome#tag, como Mugis#BR1.')
  })

  it('save manda nome#tag limpo e a região', async () => {
    vi.mocked(saveRiotAccount).mockResolvedValue(linked)
    expect(await st().save(' Mugis # BR1 ', 'br1')).toBe(true)
    expect(saveRiotAccount).toHaveBeenCalledWith('Mugis#BR1', 'br1')
    expect(st().view).toEqual(linked)
    expect(st().error).toBeNull()
    expect(st().busy).toBe(false)
  })

  it('erro do servidor vira texto', async () => {
    vi.mocked(saveRiotAccount).mockRejectedValue(new ApiError(404, 'x', 'riot_not_found'))
    expect(await st().save('Mugis#BR1', 'br1')).toBe(false)
    expect(st().error).toBe('Não achamos esse Riot ID nessa região.')
  })

  it('unlink desvincula', async () => {
    vi.mocked(deleteRiotAccount).mockResolvedValue(view)
    expect(await st().unlink()).toBe(true)
    expect(st().view).toEqual(view)
  })

  it('unlink com erro mostra o texto', async () => {
    vi.mocked(deleteRiotAccount).mockRejectedValue(new Error('offline'))
    expect(await st().unlink()).toBe(false)
    expect(st().error).toBe('Não deu para salvar agora. Tente de novo em instantes.')
  })
})
