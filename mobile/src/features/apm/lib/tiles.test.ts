import { totals } from './apmFixtures'
import { renderTiles, slowerNote, totalsTiles } from './tiles'

const tile = (tiles: ReturnType<typeof totalsTiles>, label: string) => tiles.find((t) => t.label === label)

describe('números do período', () => {
  it('compara com antes: tempo maior é pior, volume não é bom nem ruim', () => {
    const tiles = totalsTiles(totals, { ...totals, p95_ms: 90, requests_per_min: 10 })
    expect(tile(tiles, '95% em até')).toEqual({ label: '95% em até', value: '180 ms', hint: 'piorou, antes 90 ms', tone: 'warning' })
    expect(tile(tiles, 'Pedidos por minuto')).toMatchObject({ hint: 'subiu, antes 10 por min', tone: undefined })
  })

  it('sem período anterior, só o número', () => {
    expect(tile(totalsTiles(totals, null), '95% em até')).toEqual({ label: '95% em até', value: '180 ms' })
  })

  it('poucos pedidos: diz que não dá para medir, em vez de um número ao acaso', () => {
    const tiles = totalsTiles({ ...totals, requests: 10 }, totals)
    expect(tile(tiles, '99% em até')).toEqual({ label: '99% em até', value: '—', hint: 'poucos dados para medir' })
    expect(tile(tiles, 'Metade em até')?.value).toBe('20 ms')
    // O 99% de antes com poucos pedidos também não serve de comparação.
    expect(tile(totalsTiles(totals, { ...totals, requests: 50 }), '99% em até')?.hint).toBeUndefined()
  })

  it('desenhos das telas seguem a mesma regra', () => {
    const c = { renders: 10, slow_renders: 1, slow_pct: 10, p50_ms: 3, p95_ms: 20, max_ms: 40, avg_ms: 5 }
    expect(renderTiles(c, null).map((t) => t.value)).toEqual(['—', '3 ms', '—', '10'])
  })
})

it('slowerNote só fala quando mudou de verdade', () => {
  expect(slowerNote(180, 90)).toEqual({ text: 'piorou, antes 90 ms', tone: 'warning' })
  expect(slowerNote(60, 120)).toEqual({ text: 'melhorou, antes 120 ms', tone: 'good' })
  expect(slowerNote(100, 98)).toBeNull()
  expect(slowerNote(100, null)).toBeNull()
})
