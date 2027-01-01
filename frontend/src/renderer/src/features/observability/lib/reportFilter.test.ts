import { describe, expect, it } from 'vitest'
import type { LiveReport } from '../api/observability'
import { sizeLabel, versionChoices } from './reportFilter'

const apps = [
  { target: 'android', version: '0.1.4346', people: 9 },
  { target: 'desktop', version: '0.8.34', people: 109 },
  { target: 'desktop', version: '0.8.9', people: 1 },
  { target: 'desktop', version: '', people: 3 }
]

describe('versionChoices', () => {
  it('só as do app escolhido, na ordem do backend, com quantas pessoas', () => {
    expect(versionChoices(apps, 'desktop', '')).toEqual([
      { value: '0.8.34', label: '0.8.34 (109 pessoas)' },
      { value: '0.8.9', label: '0.8.9 (1 pessoa)' }
    ])
  })

  it('a escolhida continua na lista enquanto o relatório novo carrega', () => {
    expect(versionChoices([], 'desktop', '0.8.34')).toEqual([{ value: '0.8.34', label: '0.8.34' }])
  })
})

describe('sizeLabel', () => {
  it('quantas sessões e pessoas entraram na conta', () => {
    const size = (sessions: number, people: number): string | null =>
      sizeLabel({ sessions, people } as LiveReport)
    expect(size(13_624, 1099)).toBe('13.624 sessões de 1.099 pessoas')
    expect(size(1, 1)).toBe('1 sessão de 1 pessoa')
    expect(sizeLabel(null)).toBeNull()
    expect(sizeLabel({} as LiveReport)).toBeNull()
  })
})
