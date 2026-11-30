import { describe, expect, it } from 'vitest'
import { heardSpeakers, isDeafened } from './callSpeaking'

describe('heardSpeakers', () => {
  it('ouvindo, mostra todo mundo que fala', () => {
    expect(heardSpeakers(['ana', 'eu'], 'eu', false)).toEqual(['ana', 'eu'])
  })

  it('ensurdecido, não mostra os outros (só a própria fala)', () => {
    expect(heardSpeakers(['ana', 'eu', 'bia'], 'eu', true)).toEqual(['eu'])
    expect(heardSpeakers(['ana'], 'eu', true)).toEqual([])
  })

  it('ensurdecido sem saber quem sou, não mostra ninguém', () => {
    expect(heardSpeakers(['ana'], null, true)).toEqual([])
  })
})

describe('isDeafened', () => {
  const call = (
    deafened: boolean,
    serverDeafened?: boolean
  ): { deafened: boolean; voiceStates: Record<string, { serverDeafened?: boolean }> } => ({
    deafened,
    voiceStates: serverDeafened === undefined ? {} : { eu: { serverDeafened } }
  })

  it('vale o fone mutado por mim', () => {
    expect(isDeafened(call(true), 'eu')).toBe(true)
  })

  it('vale o ensurdecer do servidor', () => {
    expect(isDeafened(call(false, true), 'eu')).toBe(true)
  })

  it('só com o microfone mutado (ou nada), ouve', () => {
    expect(isDeafened(call(false, false), 'eu')).toBe(false)
    expect(isDeafened(call(false), 'eu')).toBe(false)
    expect(isDeafened(call(false, true), null)).toBe(false)
  })
})
