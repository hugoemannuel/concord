import { describe, expect, it } from 'vitest'
import type { ApoioSupporter } from '../../api/envios/apoio'
import { nextSort, supporterName, visibleSupporters, type ApoioSort } from './apoio'

const s = (id: string, over: Partial<ApoioSupporter>): ApoioSupporter => ({
  user_id: id,
  username: id,
  display_name: '',
  avatar_url: '',
  position: 1,
  total_cents: 0,
  donations: 1,
  first_at: '2026-12-01T10:00:00Z',
  last_at: '2026-12-01T10:00:00Z',
  hidden: false,
  ...over
})

const list = [
  s('ana', { display_name: 'Ana Júlia', position: 2, total_cents: 2500, last_at: '2026-12-03T10:00:00Z' }),
  s('caio', { position: 1, total_cents: 9000, last_at: '2026-12-01T10:00:00Z' }),
  s('bia', { display_name: 'Bia', position: 3, total_cents: 700, last_at: '2026-12-05T10:00:00Z', hidden: true })
]

const ids = (sort: ApoioSort, q = ''): string[] => visibleSupporters(list, q, sort).map((x) => x.user_id)

describe('visibleSupporters', () => {
  it('ordena por posição, valor, data ou nome, nos dois sentidos', () => {
    expect(ids({ key: 'position', desc: false })).toEqual(['caio', 'ana', 'bia'])
    expect(ids({ key: 'total', desc: true })).toEqual(['caio', 'ana', 'bia'])
    expect(ids({ key: 'total', desc: false })).toEqual(['bia', 'ana', 'caio'])
    expect(ids({ key: 'last', desc: true })).toEqual(['bia', 'ana', 'caio'])
    expect(ids({ key: 'name', desc: false })).toEqual(['ana', 'bia', 'caio'])
  })

  it('busca pelo nome ou pelo usuário, sem ligar para acento e caixa', () => {
    expect(ids({ key: 'position', desc: false }, 'julia')).toEqual(['ana'])
    expect(ids({ key: 'position', desc: false }, ' CAI ')).toEqual(['caio'])
    expect(ids({ key: 'position', desc: false }, 'zzz')).toEqual([])
  })
})

describe('nextSort', () => {
  it('clicar na mesma coluna inverte; outra coluna começa no sentido natural', () => {
    expect(nextSort({ key: 'position', desc: false }, 'position')).toEqual({ key: 'position', desc: true })
    expect(nextSort({ key: 'position', desc: false }, 'total')).toEqual({ key: 'total', desc: true })
    expect(nextSort({ key: 'total', desc: true }, 'name')).toEqual({ key: 'name', desc: false })
  })
})

describe('supporterName', () => {
  it('o nome de exibição, ou o usuário', () => {
    expect(supporterName(list[0])).toBe('Ana Júlia')
    expect(supporterName(list[1])).toBe('caio')
  })
})
