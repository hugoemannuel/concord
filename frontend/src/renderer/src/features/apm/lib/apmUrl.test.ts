import { describe, expect, it } from 'vitest'
import { itemQuery, openView, readApmUrl, windowQuery, withRange, writeApmUrl } from './apmUrl'

const read = (query: string): ReturnType<typeof readApmUrl> =>
  readApmUrl(new URLSearchParams(query))

describe('endereço da aba Desempenho', () => {
  it('sem nada, abre a visão geral das últimas 6 horas e a URL fica limpa', () => {
    const url = read('')
    expect(url).toMatchObject({ view: 'geral', range: '6h', zoom: null, item: '' })
    expect(writeApmUrl(url).toString()).toBe('')
  })

  it('o link leva tudo: visão, período, trecho, item e filtros', () => {
    const query =
      'ver=rotas&periodo=24h&de=2026-12-27T10%3A00%3A00Z&ate=2026-12-27T11%3A00%3A00Z&rota=GET+%2Fapi%2Fx&busca=msg&filtro=falhas&metodo=GET&ordem=p95.asc'
    const url = read(query)
    expect(url).toEqual({
      view: 'rotas',
      range: '24h',
      zoom: { from: '2026-12-27T10:00:00Z', to: '2026-12-27T11:00:00Z' },
      item: 'GET /api/x',
      search: 'msg',
      only: 'falhas',
      method: 'GET',
      sort: 'p95.asc'
    })
    expect(writeApmUrl(url).toString()).toBe(query)
  })

  it('valor estranho na URL cai no padrão em vez de quebrar', () => {
    expect(read('ver=x&periodo=99y&de=ontem&ate=hoje')).toMatchObject({
      view: 'geral',
      range: '6h',
      zoom: null
    })
    expect(read('de=2026-12-27T11:00:00Z&ate=2026-12-27T10:00:00Z').zoom).toBeNull()
    expect(read('de=2026-12-27T11:00:00Z').zoom).toBeNull()
  })

  it('trocar de visão mantém o trecho e solta os filtros', () => {
    const url = read(
      'ver=rotas&de=2026-12-27T10:00:00Z&ate=2026-12-27T11:00:00Z&rota=GET+/x&busca=a&ordem=p95.asc'
    )
    const next = openView(url, 'consultas', 'ab')
    expect(next).toMatchObject({
      view: 'consultas',
      item: 'ab',
      search: '',
      sort: '',
      zoom: url.zoom
    })
    expect(withRange(next, '7d')).toMatchObject({ range: '7d', zoom: null, item: 'ab' })
  })

  it('monta a busca da API', () => {
    expect(windowQuery(read('periodo=7d'))).toBe('range=7d')
    expect(itemQuery(read('ver=telas'))).toBeNull()
    expect(itemQuery(read('ver=geral&rota=x'))).toBeNull()
    expect(
      itemQuery(read('ver=rotas&rota=GET+/x&de=2026-12-27T10:00:00Z&ate=2026-12-27T11:00:00Z'))
    ).toBe('range=6h&from=2026-12-27T10%3A00%3A00Z&to=2026-12-27T11%3A00%3A00Z&route=GET+%2Fx')
  })
})
