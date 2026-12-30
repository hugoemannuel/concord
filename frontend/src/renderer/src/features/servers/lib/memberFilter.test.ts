import { describe, expect, it } from 'vitest'
import { filterMembers, memberMatchesQuery } from './memberFilter'

interface Member {
  user_id: string
  username?: string
  display_name?: string
  nickname?: string | null
}

const members: Member[] = [
  { user_id: '1', username: 'jaz_dev', display_name: 'Jazmin', nickname: null },
  { user_id: '2', username: 'tulio', display_name: 'Túlio Trindade', nickname: 'TTRINDADE' },
  { user_id: '3', username: 'ana_silva', display_name: 'Ana Clara', nickname: 'Aninha' }
]

describe('memberMatchesQuery', () => {
  it('aceita qualquer membro quando o filtro está vazio ou só tem espaços', () => {
    expect(memberMatchesQuery(members[0], '')).toBe(true)
    expect(memberMatchesQuery(members[0], '   ')).toBe(true)
    expect(memberMatchesQuery(members[0], '@')).toBe(true)
  })

  it('encontra por apelido, nome de exibição e username sem diferenciar caixa', () => {
    expect(memberMatchesQuery(members[1], 'ttrindade')).toBe(true)
    expect(memberMatchesQuery(members[1], 'Trindade')).toBe(true)
    expect(memberMatchesQuery(members[0], 'JAZ_DEV')).toBe(true)
    expect(memberMatchesQuery(members[2], 'aninha')).toBe(true)
  })

  it('ignora @ inicial e acentos', () => {
    expect(memberMatchesQuery(members[0], '@jaz')).toBe(true)
    expect(memberMatchesQuery(members[1], 'tulio')).toBe(true)
    expect(memberMatchesQuery(members[1], '@tulio')).toBe(true)
    expect(memberMatchesQuery(members[1], 'túlio')).toBe(true)
  })

  it('não casa quando nenhum campo contém o termo', () => {
    expect(memberMatchesQuery(members[0], 'bia')).toBe(false)
    expect(memberMatchesQuery({}, 'jaz')).toBe(false)
  })
})

describe('filterMembers', () => {
  it('devolve a mesma referência quando o filtro está vazio', () => {
    expect(filterMembers(members, '')).toBe(members)
    expect(filterMembers(members, '   ')).toBe(members)
  })

  it('filtra mantendo a ordem original', () => {
    expect(filterMembers(members, 'a').map((m) => m.user_id)).toEqual(['1', '2', '3'])
    expect(filterMembers(members, 'jaz').map((m) => m.user_id)).toEqual(['1'])
    expect(filterMembers(members, '@ana').map((m) => m.user_id)).toEqual(['3'])
    expect(filterMembers(members, 'ninguem')).toEqual([])
  })
})
