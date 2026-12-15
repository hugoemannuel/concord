import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import {
  acceptCancel,
  cancelPalpite,
  fetchPalpites,
  fetchPoints,
  lockPalpite,
  openPalpite,
  refuseCancel,
  resolvePalpite,
  setPalpiteExcess,
  stakePalpite
} from './palpites'

beforeEach(() => vi.mocked(request).mockReset().mockResolvedValue({}))

describe('api dos palpites', () => {
  it('pontos', async () => {
    await fetchPoints()
    expect(request).toHaveBeenCalledWith('/palpites/pontos')
  })

  it('lista da call: vazia quando o servidor manda null', async () => {
    vi.mocked(request).mockResolvedValue({ palpites: null, lol_sharers: null })
    expect(await fetchPalpites('c/1')).toEqual({
      enabled: false,
      palpites: [],
      lol_sharers: [],
      tft_sharers: [],
      dota_sharers: [],
      cs2_sharers: [],
      can_moderate: false
    })
    expect(request).toHaveBeenCalledWith('/calls/c%2F1/palpites')
  })

  it('lista da call: lives com LoL e se eu modero a call', async () => {
    vi.mocked(request).mockResolvedValue({
      enabled: true,
      palpites: [],
      lol_sharers: ['mugis'],
      tft_sharers: ['mugis'],
      dota_sharers: ['bia'],
      cs2_sharers: ['bia'],
      can_moderate: true
    })
    expect(await fetchPalpites('c1')).toEqual({
      enabled: true,
      palpites: [],
      lol_sharers: ['mugis'],
      tft_sharers: ['mugis'],
      dota_sharers: ['bia'],
      cs2_sharers: ['bia'],
      can_moderate: true
    })
  })

  it('abrir manda o corpo do contrato', async () => {
    const input = {
      sharer_id: 'u1',
      question: 'Q?',
      option_a: 'Ganha',
      option_b: 'Perde',
      mode: 'manual' as const,
      window_seconds: 180
    }
    await openPalpite('c1', input)
    expect(request).toHaveBeenCalledWith('/calls/c1/palpites', {
      method: 'POST',
      body: JSON.stringify(input)
    })
  })

  it('palpitar, travar, resolver e cancelar', async () => {
    await stakePalpite('p1', 'a', 50)
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/apostas', {
      method: 'POST',
      body: JSON.stringify({ option: 'a', points: 50 })
    })
    await setPalpiteExcess('p1', 'withdraw')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/excedente', {
      method: 'POST',
      body: JSON.stringify({ excess: 'withdraw' })
    })
    await lockPalpite('p1')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/travar', { method: 'POST' })
    await resolvePalpite('p1', 'b')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/resolver', {
      method: 'POST',
      body: JSON.stringify({ winner: 'b' })
    })
    await cancelPalpite('p1')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/cancelar', { method: 'POST' })
    await acceptCancel('p1')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/cancelar/aceitar', { method: 'POST' })
    await refuseCancel('p1')
    expect(request).toHaveBeenLastCalledWith('/palpites/p1/cancelar/recusar', { method: 'POST' })
  })
})
