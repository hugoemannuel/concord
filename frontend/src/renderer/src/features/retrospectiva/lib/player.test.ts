import { describe, expect, it } from 'vitest'
import { INITIAL_PLAYER, keyAction, playerReducer, tapAction, type PlayerAction, type PlayerState } from './player'

const run = (...actions: PlayerAction[]): PlayerState =>
  actions.reduce((s, a) => playerReducer(s, a), INITIAL_PLAYER(3))

describe('a história', () => {
  it('avança e volta sem passar das pontas', () => {
    expect(run('next').index).toBe(1)
    expect(run('next', 'next', 'next', 'next').index).toBe(2)
    expect(run('back').index).toBe(0)
    expect(run('next', 'back')).toMatchObject({ index: 0, from: 1 })
  })

  it('na ponta não refaz a transição', () => {
    const end = run('next', 'next')
    expect(playerReducer(end, 'next')).toBe(end)
  })

  it('quando a nova termina de entrar, a de baixo sai', () => {
    expect(run('next', 'settle')).toMatchObject({ index: 1, from: null })
  })

  it('recomeça do início', () => {
    expect(run('next', 'next', 'restart').index).toBe(0)
  })

  it('segurar e pausar são coisas separadas: soltar não tira a pausa do botão', () => {
    const s = run('toggle', 'hold', 'release')
    expect(s).toMatchObject({ paused: true, held: false })
  })

  it('andar tira a pausa', () => {
    expect(run('toggle', 'next').paused).toBe(false)
  })
})

describe('teclado', () => {
  it.each([
    ['ArrowRight', 'next'],
    [' ', 'next'],
    ['ArrowLeft', 'back'],
    ['p', 'toggle'],
    ['a', null]
  ])('%j → %s', (key, action) => expect(keyAction(key, false)).toBe(action))

  it('espaço num botão é o clique dele', () => {
    expect(keyAction(' ', true)).toBeNull()
    expect(keyAction('ArrowRight', true)).toBe('next')
  })
})

describe('toque', () => {
  it('o terço da esquerda volta, o resto avança', () => {
    expect(tapAction(100, 0, 390)).toBe('back')
    expect(tapAction(200, 0, 390)).toBe('next')
    expect(tapAction(420, 400, 390)).toBe('back')
  })
})
