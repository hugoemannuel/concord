import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/palpites', async (orig) => ({
  ...(await orig<typeof import('../api/palpites')>()),
  fetchPalpites: vi.fn()
}))

import { fetchPalpites } from '../api/palpites'
import { followCall } from './palpitesCall'
import { usePalpitesStore } from './palpitesStore'

beforeEach(() => {
  usePalpitesStore.getState().reset()
  vi.mocked(fetchPalpites).mockReset().mockResolvedValue({
    enabled: true,
    palpites: [],
    lol_sharers: [],
    tft_sharers: [],
    dota_sharers: [],
    cs2_sharers: [],
    can_moderate: false
  })
})

describe('followCall', () => {
  it('quem vê os palpites carrega a call e esquece ao sair', async () => {
    const forget = followCall('c1', true)
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    await new Promise((r) => setTimeout(r, 0))
    expect(usePalpitesStore.getState().byCall.c1).toEqual([])
    forget?.()
    expect(usePalpitesStore.getState().byCall.c1).toBeUndefined()
  })

  it('fora da prévia do time (ou deslogado), ou sem call, não busca nada', () => {
    expect(followCall('c1', false)).toBeUndefined()
    expect(followCall(null, true)).toBeUndefined()
    expect(fetchPalpites).not.toHaveBeenCalled()
  })
})
