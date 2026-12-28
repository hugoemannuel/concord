import { filterPeople, matchesPerson } from './personFilter'

const ana = { id: 'a', username: 'ana99', display_name: 'Ana Souza' }
const bia = { id: 'b', username: 'bia' }

describe('matchesPerson', () => {
  it('busca vazia deixa todo mundo', () => {
    expect(matchesPerson(ana, '')).toBe(true)
    expect(matchesPerson(ana, '   ')).toBe(true)
  })

  it('acha pelo usuário e pelo nome de exibição, sem maiúsculas nem acentos', () => {
    expect(matchesPerson(ana, 'ANA9')).toBe(true)
    expect(matchesPerson(ana, 'souza')).toBe(true)
    expect(matchesPerson({ username: 'x', display_name: 'José' }, 'jose')).toBe(true)
  })

  it('não acha quem não bate; sem nome de exibição não quebra', () => {
    expect(matchesPerson(bia, 'souza')).toBe(false)
    expect(matchesPerson(bia, 'bi')).toBe(true)
  })
})

describe('filterPeople', () => {
  it('acha pelo apelido e continua achando pelo nome de verdade', () => {
    expect(filterPeople([ana, bia], 'prima', { a: 'Minha Prima' })).toEqual([ana])
    expect(filterPeople([ana, bia], 'souza', { a: 'Minha Prima' })).toEqual([ana])
    expect(filterPeople([ana, bia], 'prima')).toEqual([])
  })
})
