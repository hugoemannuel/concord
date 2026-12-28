import { agoLabel } from './agoLabel'

const NOW = Date.parse('2026-11-25T12:00:00Z')
const MIN = 60_000
const HOUR = 60 * MIN
const ago = (ms: number): string => new Date(NOW - ms).toISOString()

describe('agoLabel', () => {
  it.each([
    [ago(20_000), 'agora'],
    [ago(-5 * MIN), 'agora'],
    [ago(MIN), 'há 1 min'],
    [ago(59 * MIN), 'há 59 min'],
    [ago(3 * HOUR + 20 * MIN), 'há 3 h'],
    [ago(24 * HOUR), 'há 1 dia'],
    [ago(13 * 24 * HOUR), 'há 13 dias'],
    ['', '—']
  ])('%s → %s', (iso, label) => {
    expect(agoLabel(iso, NOW)).toBe(label)
  })
})
