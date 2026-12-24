import { describe, expect, it } from 'vitest'
import { MUITO, ONTEM, POUCO } from './fakeStories'
import { screensFor } from './screens'

describe('screensFor', () => {
  it('quem usou muito vê dez telas, da abertura ao cartão', () => {
    const list = screensFor(MUITO)
    expect(list).toHaveLength(10)
    expect(list[0]).toBe('abertura')
    expect(list.slice(-2)).toEqual(['titulo', 'cartao'])
  })

  it('com dez cheias sai o horário, menos para quem ganhou o título pelo horário', () => {
    expect(screensFor(MUITO)).not.toContain('horario')
    const coruja = screensFor({ ...MUITO, title: { ...MUITO.title, key: 'coruja' } })
    expect(coruja).toContain('horario')
    expect(coruja).not.toContain('lives')
    expect(coruja).toHaveLength(10)
  })

  it('número que não existe não vira tela', () => {
    expect(screensFor(POUCO)).toEqual([
      'abertura', 'dias', 'mensagens', 'call', 'gente', 'reacoes', 'conquistas', 'titulo', 'cartao'
    ])
  })

  it('quem entrou ontem ainda vê uma história de seis telas', () => {
    expect(screensFor(ONTEM)).toEqual(['abertura', 'dias', 'conquistas', 'comeco', 'titulo', 'cartao'])
  })

  it('amizade sem call também rende a tela de gente', () => {
    expect(screensFor({ ...ONTEM, friends: 2 })).toContain('gente')
  })
})
