import { describe, expect, it } from 'vitest'
import type { Overview } from '../api/admin'
import { overviewTiles, type Tile } from './overview'

const overview: Overview = {
  accounts: { total: 1520, new_24h: 3, new_7d: 41, unverified: 12, suspended: 1 },
  online_now: 87,
  in_call: { calls: 1, people: 4 },
  servers: { total: 310, new_24h: 0, new_7d: 6 },
  messages_24h: 15234,
  backend_version: '1.42.0',
  generated_at: '2026-12-14T13:05:00Z'
}

describe('overviewTiles', () => {
  const tiles = overviewTiles(overview)
  const tile = (label: string): Tile | undefined => tiles.find((t) => t.label === label)

  it('os números na ordem da visão geral', () => {
    expect(tiles.map((t) => t.label)).toEqual([
      'Contas',
      'E-mail por confirmar',
      'Suspensas',
      'Online agora',
      'Em chamada agora',
      'Servidores',
      'Mensagens nas últimas 24 h',
      'Versão do backend'
    ])
  })
  it('contas e servidores dizem quantos chegaram em 24 h e 7 dias', () => {
    expect(tile('Contas')).toEqual({
      label: 'Contas',
      value: '1.520',
      hint: '+3 em 24 h · +41 em 7 dias'
    })
    expect(tile('Servidores')?.hint).toBe('+0 em 24 h · +6 em 7 dias')
  })
  it('chamada conta pessoas, com quantas chamadas na dica', () => {
    expect(tile('Em chamada agora')).toEqual({
      label: 'Em chamada agora',
      value: '4',
      hint: 'em 1 chamada'
    })
    expect(overviewTiles({ ...overview, in_call: { calls: 3, people: 9 } })[4].hint).toBe(
      'em 3 chamadas'
    )
  })
  it('mensagens só em número; versão vazia vira "desconhecida"', () => {
    expect(tile('Mensagens nas últimas 24 h')?.value).toBe('15.234')
    expect(overviewTiles({ ...overview, backend_version: '' }).at(-1)?.value).toBe('desconhecida')
  })
})
