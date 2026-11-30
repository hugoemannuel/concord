import { describe, expect, it } from 'vitest'
import type { NameOption, NameVoteView } from '../api/nameVote'
import {
  countLabel,
  dismissKey,
  errorMessage,
  formatDeadlineLong,
  formatDeadlineShort,
  optionMeta,
  sortOptions,
  suggestMessage
} from './nameVote'

const opt = (id: string, votes: number, created_at: string, name = id): NameOption => ({
  id,
  name,
  author_username: 'marina',
  votes,
  created_at
})

const options = [
  opt('roda', 4, '2026-12-03T10:00:00Z'),
  opt('quintal', 21, '2026-12-02T10:00:00Z'),
  opt('resenha', 21, '2026-12-01T10:00:00Z')
]

describe('sortOptions', () => {
  it('mais votados: empate fica com a mais antiga na frente', () => {
    const got = sortOptions(options, 46, 'top')
    expect(got.map((o) => o.id)).toEqual(['resenha', 'quintal', 'roda'])
    expect(got.map((o) => o.rank)).toEqual([1, 2, 3])
    expect(got.map((o) => o.pct)).toEqual([46, 46, 9])
  })

  it('mais novos: pela data, mantendo a posição no ranking', () => {
    const got = sortOptions(options, 46, 'new')
    expect(got.map((o) => o.id)).toEqual(['roda', 'quintal', 'resenha'])
    expect(got[0].rank).toBe(3)
  })

  it('sem votos o percentual é 0', () => {
    expect(sortOptions([opt('a', 0, '2026-12-01T10:00:00Z')], 0, 'top')[0].pct).toBe(0)
  })
})

describe('textos', () => {
  it('prazo em pt-BR no fuso de Brasília', () => {
    expect(formatDeadlineLong('2026-12-16T02:59:00Z')).toBe('15 de dezembro')
    expect(formatDeadlineShort('2026-12-16T02:59:00Z')).toBe('15/12')
  })

  it('linha de cada nome', () => {
    expect(optionMeta(opt('a', 33, 'x'), 28)).toBe('por @marina · 33 votos · 28%')
    expect(optionMeta(opt('a', 1, 'x'), 3)).toBe('por @marina · 1 voto · 3%')
  })

  it('contagem da lista', () => {
    const view = { options, total: 46 } as NameVoteView
    expect(countLabel(view)).toBe('3 nomes · 46 votos')
    expect(countLabel({ options: [options[0]], total: 1 } as NameVoteView)).toBe('1 nome · 1 voto')
  })

  it('retorno de sugerir e erros', () => {
    expect(suggestMessage('added', 'Toca')).toBe('“Toca” entrou na lista. Agora é com a galera!')
    expect(suggestMessage('voted_existing', 'Toca')).toBe('“Toca” já estava na lista: seu voto foi para ele.')
    expect(errorMessage('limit')).toBe('Você já sugeriu 2 nomes.')
    expect(errorMessage('invalid_name')).toBe('Use de 2 a 24 letras, números, espaço, hífen ou apóstrofo.')
    expect(errorMessage('closed')).toBe('A votação já terminou.')
    expect(errorMessage(undefined)).toBe('Não deu para enviar agora. Tente de novo.')
  })

  it('chave do "já vi" por votação', () => {
    expect(dismissKey('2026-12-16T02:59:00Z')).toBe('salinha:votacao-nome:visto:2026-12-16T02:59:00Z')
  })
})
