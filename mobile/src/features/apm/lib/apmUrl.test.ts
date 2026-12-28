import { itemQuery, rangeIn } from './apmUrl'

describe('pedidos da aba Desempenho', () => {
  it('a rota vai inteira, com espaço e barras protegidos', () => {
    expect(itemQuery('rotas', '24h', 'GET /api/x/:id')).toBe('range=24h&route=GET%20%2Fapi%2Fx%2F%3Aid')
    expect(itemQuery('consultas', '6h', 'ab')).toBe('range=6h&id=ab')
    expect(itemQuery('telas', '6h', 'Chat')).toBe('range=6h&screen=Chat')
  })

  it('período desconhecido no endereço cai no padrão', () => {
    expect(rangeIn('7d')).toBe('7d')
    expect(rangeIn('100d')).toBe('6h')
    expect(rangeIn(undefined)).toBe('6h')
  })
})
