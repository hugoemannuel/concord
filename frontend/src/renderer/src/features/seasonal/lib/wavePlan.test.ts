import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { planFromError, planFromResponse } from './wavePlan'

describe('o que fazer com a resposta do servidor ao pedir a leva', () => {
  it('a leva do servidor entra com a raridade de cada presente', () => {
    expect(planFromResponse({ gifts: [{ id: 'a', kind: 'comum' }, { id: 'b', kind: 'raro' }], santa: false })).toEqual({
      kind: 'server',
      gifts: [{ id: 'a', kind: 'comum' }, { id: 'b', kind: 'raro' }],
      santa: false
    })
  })

  it('a leva do Papai Noel dourado é um presente dourado só', () => {
    expect(planFromResponse({ gifts: [{ id: 'ouro', kind: 'dourado' }], santa: true })).toEqual({
      kind: 'server',
      gifts: [{ id: 'ouro', kind: 'dourado' }],
      santa: true
    })
    // "santa" sem o presente dourado não vale como dourado.
    expect(planFromResponse({ gifts: [{ id: 'a', kind: 'comum' }], santa: true })).toMatchObject({ santa: false })
  })

  it('resposta vazia ou torta não põe nada em cena', () => {
    expect(planFromResponse({ gifts: [], santa: false })).toEqual({ kind: 'none' })
    expect(planFromResponse(null)).toEqual({ kind: 'none' })
    expect(planFromResponse({ gifts: [{ id: 'a', kind: 'lendario' }, { kind: 'raro' }] })).toEqual({ kind: 'none' })
  })

  it('cedo demais (429) ou fora da temporada (409): não cai nada', () => {
    expect(planFromError(new ApiError(429, 'x', 'too_soon'))).toEqual({ kind: 'none' })
    expect(planFromError(new ApiError(409, 'x', 'closed'))).toEqual({ kind: 'none' })
  })

  it('sem rede, servidor antigo (404) ou conta sem direito (403): cai a leva de enfeite, sem contar', () => {
    expect(planFromError(new Error('sem rede'))).toEqual({ kind: 'local' })
    expect(planFromError(new ApiError(404, 'x'))).toEqual({ kind: 'local' })
    expect(planFromError(new ApiError(403, 'x', 'not_eligible'))).toEqual({ kind: 'local' })
  })
})
