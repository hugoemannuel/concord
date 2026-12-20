import { describe, expect, it } from 'vitest'
import { duelo, seat, vagas } from './fixtures.test-utils'
import { namesLine, showsInServer, teamColumn, teams, withOpenServer } from './team'

const NOW = new Date('2026-12-18T15:00:00')

describe('teamColumn', () => {
  it('marca quem criou, quem sou eu e as vagas abertas', () => {
    const col = teamColumn(vagas(), 'a', 'ana')
    expect(col.filled).toBe(2)
    expect(col.size).toBe(4)
    expect(col.slots.map((s) => s.name)).toEqual(['ANA', 'Já está na call', 'Vaga aberta', 'Vaga aberta'])
    expect(col.slots[0]).toMatchObject({ tag: 'CRIOU', me: true, canKick: false })
  })

  it('só quem lidera o lado tira alguém, e nunca o primeiro', () => {
    const match = duelo(true, { seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio'), seat('b', 0, 'bia'), seat('b', 1, 'lia')] })
    expect(teamColumn(match, 'a', 'ana').slots.map((s) => s.canKick)).toEqual([false, true])
    expect(teamColumn(match, 'b', 'ana').slots.map((s) => s.canKick)).toEqual([false, false])
    expect(teamColumn(match, 'b', 'bia').slots[0].tag).toBe('ACEITOU')
    expect(teamColumn(match, 'b', 'bia').slots[1].canKick).toBe(true)
  })

  it('o lado B sem rival não tem servidor', () => {
    expect(teamColumn(duelo(), 'b', null).server).toBeNull()
  })
})

describe('teams e namesLine', () => {
  it('vagas têm um time; desafio, dois', () => {
    expect(teams(vagas(), null)).toHaveLength(1)
    expect(teams(duelo(), null)).toHaveLength(2)
  })

  it('junta os nomes com "e"', () => {
    const match = duelo(true, { seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio'), seat('b', 0, 'bia'), seat('b', 1)] })
    expect(namesLine(teamColumn(match, 'a', null))).toBe('ANA e CAIO')
    expect(namesLine(teamColumn(match, 'b', null))).toBe('BIA')
    expect(namesLine(teamColumn(duelo(), 'b', null))).toBe('')
  })
})

describe('showsInServer', () => {
  it('mostra as do servidor, as aceitas por ele e as abertas dos outros', () => {
    expect(showsInServer(vagas(), 'toca', NOW)).toBe(true)
    expect(showsInServer(vagas(), 'cla', NOW)).toBe(true)
    expect(showsInServer(duelo(), 'cla', NOW)).toBe(true)
    expect(showsInServer(duelo(true), 'cla', NOW)).toBe(true)
    expect(showsInServer(duelo(true), 'outro', NOW)).toBe(false)
  })

  it('esconde as cheias de outros, as encerradas e as que já começaram', () => {
    const cheia = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')] })
    expect(showsInServer(cheia, 'cla', NOW)).toBe(false)
    expect(showsInServer(vagas({ status: 'cancelled' }), 'toca', NOW)).toBe(false)
    expect(showsInServer(vagas(), 'toca', new Date('2026-12-18T22:00:00'))).toBe(false)
  })
})

describe('withOpenServer', () => {
  it('soma o servidor aberto só para quem gerencia ele', () => {
    expect(withOpenServer(['toca'], 'cla', true)).toEqual(['toca', 'cla'])
    expect(withOpenServer(undefined, 'cla', true)).toEqual(['cla'])
    expect(withOpenServer(['toca'], 'cla', false)).toEqual(['toca'])
    expect(withOpenServer(['toca'], undefined, true)).toEqual(['toca'])
  })
})
