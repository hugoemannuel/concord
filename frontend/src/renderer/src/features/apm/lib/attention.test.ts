import { describe, expect, it } from 'vitest'
import type { AttentionItem, AttentionKind } from '../api/apmTypes'
import { attentionSubject, attentionText } from './attention'

const item = (kind: AttentionKind, change: Partial<AttentionItem> = {}): AttentionItem => ({
  kind,
  severity: 'media',
  count: 12,
  total: 1340,
  pct: 3.46,
  ms: 900,
  ...change
})

describe('o que arrumar primeiro', () => {
  it('explica cada aviso com os números dele', () => {
    const reason = (i: AttentionItem): string => attentionText(i).reason
    expect(reason(item('falhas'))).toBe('12 de 1.340 pedidos falharam no servidor (3,5%).')
    expect(reason(item('piorou', { previous_ms: 200 }))).toBe(
      'Os pedidos mais lentos foram de 200 ms para 900 ms: 4,5 vezes o tempo do período anterior.'
    )
    expect(reason(item('piorou', { previous_ms: 0 }))).not.toContain('vezes')
    expect(reason(item('repeticao', { pct: 95 }))).toContain('Em 95% dos pedidos')
    expect(reason(item('consulta', { pct: 40 }))).toBe(
      'Toma 40% do tempo de banco: rodou 12 vezes, 900 ms em média.'
    )
    expect(reason(item('consumo', { pct: 60 }))).toContain(
      'toma 60% do tempo de todas as rotas, em 1.340 pedidos'
    )
    expect(reason(item('tela', { pct: 50 }))).toContain('50% dos desenhos passaram de 16 ms')
  })

  it('leva ao detalhe certo', () => {
    expect(attentionText(item('falhas', { route: 'GET /x' }))).toMatchObject({
      view: 'rotas',
      item: 'GET /x'
    })
    expect(attentionText(item('consulta', { query_id: 'ab', route: 'GET /x' }))).toMatchObject({
      view: 'consultas',
      item: 'ab'
    })
    expect(attentionText(item('tela', { screen: 'Chat' }))).toMatchObject({
      view: 'telas',
      item: 'Chat'
    })
    expect(attentionText(item('falhas'))).toMatchObject({ item: '' })
  })

  it('diz de quem é o aviso', () => {
    expect(attentionSubject(item('tela', { screen: 'CallOverlay' }))).toBe('Chamada')
    expect(attentionSubject(item('consulta', { query_name: 'SELECT FROM messages' }))).toBe(
      'SELECT FROM messages'
    )
    expect(attentionSubject(item('piorou', { route: 'GET /x' }))).toBe('GET /x')
  })
})
