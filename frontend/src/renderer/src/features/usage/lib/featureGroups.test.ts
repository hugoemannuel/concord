import { describe, expect, it } from 'vitest'
import type { UsageFeatureRow, UsageStatus } from '../api/usageReport'
import { groupFeatures } from './featureGroups'

const row = (key: string, status: UsageStatus, share: number | null, people: number | null = share): UsageFeatureRow => ({
  key,
  source: 'banco',
  limited: false,
  status,
  people,
  share,
  times: null,
  returned: null
})

describe('groupFeatures', () => {
  it('do mais usado ao menos usado, e o que não dá para julgar no fim', () => {
    const groups = groupFeatures([
      row('nova', 'nova', 3),
      row('ninguem', 'ninguem', 0),
      row('meio', 'medio', 20),
      row('quase', 'quase_nada', null),
      row('topo', 'muito', 70),
      row('topo2', 'muito', 90)
    ])
    expect(groups.map((g) => [g.status, g.rows.map((r) => r.key)])).toEqual([
      ['muito', ['topo2', 'topo']],
      ['medio', ['meio']],
      ['quase_nada', ['quase']],
      ['ninguem', ['ninguem']],
      ['nova', ['nova']]
    ])
  })

  it('no mesmo grupo, a escondida (menos de 5) fica entre a contada e a zerada', () => {
    const [group] = groupFeatures([row('zero', 'restrita', 0), row('escondida', 'restrita', null), row('contada', 'restrita', 6)])
    expect(group.rows.map((r) => r.key)).toEqual(['contada', 'escondida', 'zero'])
  })
})
