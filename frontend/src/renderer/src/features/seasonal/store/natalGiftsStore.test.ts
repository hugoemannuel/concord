import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'

const api = vi.hoisted(() => ({ fetchGiftStatus: vi.fn(), requestGiftWave: vi.fn(), catchGift: vi.fn() }))
vi.mock('../api/natalGifts', () => api)

import { catchServerGift, requestWavePlan, useNatalGiftsStore } from './natalGiftsStore'

const status = (total: number, earned = false) => ({ total, open: true, boost: { percent: 100, earned, active: false } })

beforeEach(() => {
  vi.clearAllMocks()
  useNatalGiftsStore.setState({ status: null })
})

describe('presentes de Natal contados pelo servidor', () => {
  it('carrega o total e o bônus; servidor antigo ou conta sem direito fica sem nada, sem erro', async () => {
    api.fetchGiftStatus.mockResolvedValueOnce(status(57))
    await useNatalGiftsStore.getState().load()
    expect(useNatalGiftsStore.getState().status?.total).toBe(57)

    api.fetchGiftStatus.mockRejectedValueOnce(new ApiError(404, 'x'))
    await expect(useNatalGiftsStore.getState().load()).resolves.toBeUndefined()
    expect(useNatalGiftsStore.getState().status?.total).toBe(57)
  })

  it('a leva pedida vira o plano do show (a do servidor, a de enfeite ou nada)', async () => {
    api.requestGiftWave.mockResolvedValueOnce({ gifts: [{ id: 'a', kind: 'raro' }], santa: false })
    expect(await requestWavePlan()).toEqual({ kind: 'server', gifts: [{ id: 'a', kind: 'raro' }], santa: false })
    api.requestGiftWave.mockRejectedValueOnce(new ApiError(429, 'x', 'too_soon'))
    expect(await requestWavePlan()).toEqual({ kind: 'none' })
    api.requestGiftWave.mockRejectedValueOnce(new Error('sem rede'))
    expect(await requestWavePlan()).toEqual({ kind: 'local' })
  })

  it('pegar um presente devolve quanto valeu, atualiza o total e confere se o bônus chegou', async () => {
    useNatalGiftsStore.setState({ status: status(57) })
    api.catchGift.mockResolvedValueOnce({ gained: 3, total: 60 })
    api.fetchGiftStatus.mockResolvedValueOnce(status(60))
    expect(await catchServerGift('a')).toBe(3)
    expect(api.catchGift).toHaveBeenCalledWith('a')
    expect(useNatalGiftsStore.getState().status?.total).toBe(60)
    expect(api.fetchGiftStatus).toHaveBeenCalledTimes(1)
  })

  it('quem já tem o bônus não consulta de novo a cada presente', async () => {
    useNatalGiftsStore.setState({ status: status(1200, true) })
    api.catchGift.mockResolvedValueOnce({ gained: 1, total: 1201 })
    expect(await catchServerGift('a')).toBe(1)
    expect(api.fetchGiftStatus).not.toHaveBeenCalled()
  })

  it('presente que o servidor não aceitou (vencido, já pego) não vale nada', async () => {
    api.catchGift.mockRejectedValueOnce(new ApiError(404, 'x', 'not_found'))
    expect(await catchServerGift('velho')).toBeNull()
  })
})
