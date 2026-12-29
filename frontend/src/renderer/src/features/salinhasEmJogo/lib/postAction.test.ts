import { describe, expect, it } from 'vitest'
import { duelo, seat, vagas } from './fixtures.test-utils'
import { postAction } from './postAction'

const name = (id: string): string => (id === 'cla' ? 'Clã do Pão' : id)

describe('postAction', () => {
  it('quem é do servidor confirma com "Tô dentro"; quem é de fora pega a vaga', () => {
    expect(postAction(vagas(), { userId: 'caio', serverIds: ['toca'] }, name)).toMatchObject({
      kind: 'join',
      label: 'Tô dentro'
    })
    expect(postAction(vagas(), { userId: 'teco', serverIds: ['cla'] }, name)).toMatchObject({
      kind: 'join',
      label: 'Pegar a vaga'
    })
    expect(postAction(duelo(true), { userId: 'lia', serverIds: ['cla'] }, name)).toEqual({
      kind: 'join',
      side: 'b',
      label: 'Tô dentro'
    })
  })

  it('vagas internas só aparecem acionáveis para membros do servidor', () => {
    const internal = vagas({ audience: 'server' })
    expect(postAction(internal, { userId: 'caio', serverIds: ['toca'] }, name)).toMatchObject({
      kind: 'join',
      label: 'Entrar no time'
    })
    expect(postAction(internal, { userId: 'teco', serverIds: ['cla'] }, name)).toEqual({
      kind: 'none'
    })
  })

  it('quem gerencia o rival aceita em nome do servidor; os outros esperam', () => {
    expect(
      postAction(duelo(), { userId: 'bia', serverIds: ['cla'], manages: ['cla'] }, name)
    ).toEqual({
      kind: 'accept',
      serverId: 'cla',
      label: 'Aceitar desafio pelo Clã do Pão'
    })
    expect(postAction(duelo(), { userId: 'lia', serverIds: ['cla'] }, name)).toEqual({
      kind: 'needsManager'
    })
  })

  it('quem já está no time, o time cheio e a partida fechada', () => {
    expect(postAction(vagas(), { userId: 'ana', serverIds: ['toca'] }, name)).toEqual({
      kind: 'mine'
    })
    const cheia = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')] })
    expect(postAction(cheia, { userId: 'caio', serverIds: ['toca'] }, name)).toEqual({
      kind: 'full'
    })
    expect(
      postAction(vagas({ status: 'cancelled' }), { userId: 'ana', serverIds: ['toca'] }, name)
    ).toEqual({
      kind: 'closed',
      label: 'Partida cancelada'
    })
    expect(
      postAction(vagas({ status: 'ended' }), { userId: 'ana', serverIds: [] }, name)
    ).toMatchObject({ label: 'Partida encerrada' })
  })
})
