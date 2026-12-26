import { describe, expect, it } from 'vitest'
import type { UsageFeatureRow } from '../api/usageReport'
import { countLabel, featureFacts, shareLabel } from './usageFormat'

const row = (over: Partial<UsageFeatureRow>): UsageFeatureRow => ({
  key: 'gif',
  source: 'banco',
  limited: false,
  status: 'medio',
  people: 30,
  share: 20,
  times: 1200,
  returned: 40,
  trend: 'sobe',
  since: '2026-08-28',
  ...over
})

describe('countLabel', () => {
  it('nulo é grupo pequeno, não zero', () => {
    expect(countLabel(null, 5)).toBe('menos de 5')
    expect(countLabel(0, 5)).toBe('0')
    expect(countLabel(1234, 5)).toBe('1.234')
  })
})

describe('shareLabel', () => {
  it('parte, zero, menos de 1% e escondida', () => {
    expect(shareLabel(row({}))).toBe('20%')
    expect(shareLabel(row({ share: 0, people: 0 }))).toBe('0%')
    expect(shareLabel(row({ share: 0, people: 6 }))).toBe('menos de 1%')
    expect(shareLabel(row({ share: null, people: null }))).toBe('')
  })
})

describe('featureFacts', () => {
  it('pessoas, vezes, tendência e volta', () => {
    expect(featureFacts(row({}), 5)).toEqual(['30 pessoas', '1.200 vezes', 'Subindo', '40% usaram de novo em outra semana'])
  })

  it('grupo pequeno só diz que é pequeno', () => {
    expect(featureFacts(row({ people: null, share: null, times: null, returned: null, trend: undefined }), 5)).toEqual(['menos de 5 pessoas'])
  })

  it('ninguém usou: sem "0 vezes"', () => {
    expect(featureFacts(row({ people: 0, share: 0, times: 0, returned: null, trend: 'desce' }), 5)).toEqual(['0 pessoas', 'Caindo'])
  })

  it('o que ainda não cobre o período diz desde quando conta; o que ninguém mede, nada', () => {
    expect(featureFacts(row({ status: 'contando', people: null }), 5)).toEqual(['contada desde 28/08'])
    expect(featureFacts(row({ status: 'nao_medida', people: null, since: undefined }), 5)).toEqual([])
  })
})
